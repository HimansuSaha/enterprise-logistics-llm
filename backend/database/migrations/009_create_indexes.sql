-- ============================================================================
-- Migration: 009_create_indexes
-- Description: Additional performance indexes and optimizations
-- ============================================================================

-- ============================================
-- Composite indexes for complex queries
-- ============================================

-- Order analytics queries
CREATE INDEX idx_orders_customer_date_status 
    ON orders(customer_id, order_date DESC, status)
    WHERE status NOT IN ('cancelled');

-- Shipment tracking queries
CREATE INDEX idx_shipments_carrier_date_status
    ON shipments(carrier_name, shipment_date DESC, status);

-- Invoice reports
CREATE INDEX idx_invoices_customer_date_status_amount
    ON invoices(customer_id, invoice_date DESC, status, total_amount);

-- LLM cost analysis
CREATE INDEX idx_llm_interactions_feature_model_date
    ON llm_interactions(feature_name, model_used, DATE(created_at));

-- ============================================
-- Partial indexes for specific scenarios
-- ============================================

-- Active orders only
CREATE INDEX idx_orders_active
    ON orders(order_date DESC, priority)
    WHERE status IN ('pending', 'confirmed', 'processing', 'ready_to_ship', 'in_transit');

-- In-transit shipments
CREATE INDEX idx_shipments_in_transit
    ON shipments(shipment_date DESC, estimated_delivery_date)
    WHERE status IN ('in_transit', 'out_for_delivery');

-- Overdue invoices
CREATE INDEX idx_invoices_overdue
    ON invoices(due_date, customer_id, amount_due)
    WHERE status IN ('sent', 'viewed', 'partial_paid', 'overdue') 
      AND amount_due > 0;

-- Cached LLM responses
CREATE INDEX idx_llm_cache_active
    ON llm_cache(feature_name, hit_count DESC, last_hit_at DESC)
    WHERE is_active = TRUE AND expires_at > CURRENT_TIMESTAMP;

-- High-cost LLM interactions
CREATE INDEX idx_llm_interactions_high_cost
    ON llm_interactions(created_at DESC, feature_name, total_cost_usd)
    WHERE total_cost_usd > 0.10;

-- ============================================
-- Covering indexes (include columns)
-- ============================================

-- Order list with customer info
CREATE INDEX idx_orders_list_covering
    ON orders(order_date DESC)
    INCLUDE (order_number, customer_id, status, total_amount);

-- Shipment list with tracking
CREATE INDEX idx_shipments_list_covering
    ON shipments(shipment_date DESC)
    INCLUDE (shipment_number, tracking_number, carrier_name, status);

-- Invoice list with amounts
CREATE INDEX idx_invoices_list_covering
    ON invoices(invoice_date DESC)
    INCLUDE (invoice_number, customer_id, status, total_amount, amount_due);

-- ============================================
-- Indexes for JSON fields
-- ============================================

-- Search within LLM analysis results
CREATE INDEX idx_orders_llm_analysis_gin
    ON orders USING gin(llm_analysis jsonb_path_ops);

-- Search shipment delay predictions
CREATE INDEX idx_shipments_delay_prediction_gin
    ON shipments USING gin(delay_prediction jsonb_path_ops);

-- Search cost breakdown by model
CREATE INDEX idx_llm_cost_tracking_model_gin
    ON llm_cost_tracking USING gin(cost_by_model jsonb_path_ops);

-- ============================================
-- Expression indexes
-- ============================================

-- Search orders by month
CREATE INDEX idx_orders_month
    ON orders(DATE_TRUNC('month', order_date), status);

-- Search invoices by month
CREATE INDEX idx_invoices_month
    ON invoices(DATE_TRUNC('month', invoice_date), status);

-- Search shipments by week
CREATE INDEX idx_shipments_week
    ON shipments(DATE_TRUNC('week', shipment_date), status);

-- Lowercase email search
CREATE INDEX idx_customers_email_lower
    ON customers(LOWER(email));

-- ============================================
-- Optimize text search
-- ============================================

-- Multi-column text search for orders
CREATE INDEX idx_orders_full_text_search
    ON orders USING gin(
        to_tsvector('english',
            COALESCE(order_number, '') || ' ' ||
            COALESCE(customer_notes, '') || ' ' ||
            COALESCE(internal_notes, '') || ' ' ||
            COALESCE(shipping_city, '') || ' ' ||
            COALESCE(shipping_state, '')
        )
    );

-- Text search for customers
CREATE INDEX idx_customers_full_text_search
    ON customers USING gin(
        to_tsvector('english',
            COALESCE(customer_code, '') || ' ' ||
            COALESCE(company_name, '') || ' ' ||
            COALESCE(contact_person, '') || ' ' ||
            COALESCE(email, '') || ' ' ||
            COALESCE(city, '')
        )
    );

-- ============================================
-- Statistics and maintenance
-- ============================================

-- Update table statistics for better query planning
ANALYZE customers;
ANALYZE orders;
ANALYZE order_items;
ANALYZE shipments;
ANALYZE shipment_tracking_events;
ANALYZE invoices;
ANALYZE invoice_items;
ANALYZE logistics_partners;
ANALYZE shipping_rates;
ANALYZE llm_interactions;
ANALYZE llm_cache;
ANALYZE audit_logs;

-- ============================================
-- Custom PostgreSQL settings for performance
-- ============================================

-- Create extension for better text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Create extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create extension for advanced crypto
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create extension for PostGIS (if geographic queries needed)
-- CREATE EXTENSION IF NOT EXISTS postgis;

-- Create extension for vector similarity (for LLM embeddings)
-- CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================
-- Helper functions for index maintenance
-- ============================================

-- Function to find missing indexes (analyze query performance)
CREATE OR REPLACE FUNCTION find_missing_indexes()
RETURNS TABLE (
    table_name TEXT,
    index_suggestion TEXT,
    estimated_benefit NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        schemaname || '.' || relname AS table_name,
        'CREATE INDEX idx_' || relname || '_missing ON ' || 
        schemaname || '.' || relname || ' (' || 
        string_agg(attname, ', ' ORDER BY attnum) || ')' AS index_suggestion,
        seq_scan::NUMERIC / NULLIF(idx_scan, 0) AS estimated_benefit
    FROM pg_stat_user_tables
    CROSS JOIN LATERAL (
        SELECT attname, attnum
        FROM pg_attribute
        WHERE attrelid = pg_stat_user_tables.relid
          AND attnum > 0
          AND NOT attisdropped
    ) attrs
    WHERE seq_scan > 1000
      AND idx_scan < seq_scan / 10
    GROUP BY schemaname, relname, seq_scan, idx_scan
    ORDER BY estimated_benefit DESC NULLS LAST
    LIMIT 20;
END;
$$ LANGUAGE plpgsql;

-- Function to analyze table bloat
CREATE OR REPLACE FUNCTION analyze_table_bloat()
RETURNS TABLE (
    table_name TEXT,
    table_size TEXT,
    bloat_size TEXT,
    bloat_ratio NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        schemaname || '.' || tablename AS table_name,
        pg_size_pretty(pg_total_relation_size(schemaname || '.' || tablename)) AS table_size,
        pg_size_pretty(pg_total_relation_size(schemaname || '.' || tablename) - 
            pg_total_relation_size(schemaname || '.' || tablename)) AS bloat_size,
        0::NUMERIC AS bloat_ratio
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY pg_total_relation_size(schemaname || '.' || tablename) DESC
    LIMIT 20;
END;
$$ LANGUAGE plpgsql;

-- Function to get index usage statistics
CREATE OR REPLACE FUNCTION index_usage_stats()
RETURNS TABLE (
    table_name TEXT,
    index_name TEXT,
    index_size TEXT,
    index_scans BIGINT,
    rows_read BIGINT,
    rows_fetched BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        schemaname || '.' || tablename AS table_name,
        indexrelname AS index_name,
        pg_size_pretty(pg_relation_size(indexrelid)) AS index_size,
        idx_scan AS index_scans,
        idx_tup_read AS rows_read,
        idx_tup_fetch AS rows_fetched
    FROM pg_stat_user_indexes
    WHERE schemaname = 'public'
    ORDER BY idx_scan DESC
    LIMIT 50;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Comments
-- ============================================

COMMENT ON FUNCTION find_missing_indexes IS 'Identifies tables that might benefit from additional indexes';
COMMENT ON FUNCTION analyze_table_bloat IS 'Analyzes table bloat for maintenance planning';
COMMENT ON FUNCTION index_usage_stats IS 'Shows index usage statistics for optimization';

-- ============================================
-- Create database maintenance schedule
-- ============================================

-- Table to track maintenance tasks
CREATE TABLE IF NOT EXISTS maintenance_schedule (
    id SERIAL PRIMARY KEY,
    task_name VARCHAR(100) NOT NULL,
    task_type VARCHAR(50) NOT NULL, -- vacuum, reindex, analyze, cleanup
    target_table VARCHAR(255),
    schedule_cron VARCHAR(100), -- e.g., '0 2 * * *' for 2 AM daily
    last_run_at TIMESTAMP,
    last_run_duration_seconds INTEGER,
    last_run_status VARCHAR(50), -- success, failed, running
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default maintenance tasks
INSERT INTO maintenance_schedule (task_name, task_type, target_table, schedule_cron) VALUES
('Vacuum orders table', 'vacuum', 'orders', '0 2 * * 0'), -- Weekly Sunday 2 AM
('Analyze all tables', 'analyze', NULL, '0 3 * * *'), -- Daily 3 AM
('Cleanup old metrics', 'cleanup', 'application_metrics', '0 4 * * *'), -- Daily 4 AM
('Refresh materialized views', 'refresh', NULL, '0 */6 * * *'), -- Every 6 hours
('Reindex llm_cache', 'reindex', 'llm_cache', '0 1 * * 0'); -- Weekly Sunday 1 AM

COMMENT ON TABLE maintenance_schedule IS 'Tracks database maintenance tasks and schedules';
