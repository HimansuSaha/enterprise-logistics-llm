-- ============================================================================
-- Migration: 008_create_monitoring_tables
-- Description: Tables for application monitoring and observability
-- ============================================================================

CREATE TABLE IF NOT EXISTS application_metrics (
    id SERIAL PRIMARY KEY,
    
    -- Time series data
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metric_name VARCHAR(255) NOT NULL,
    
    -- Metric value
    metric_value DECIMAL(20, 6) NOT NULL,
    metric_type VARCHAR(50) NOT NULL, -- counter, gauge, histogram, summary
    
    -- Labels/Tags
    service_name VARCHAR(100),
    endpoint VARCHAR(255),
    method VARCHAR(10),
    status_code INTEGER,
    
    -- Additional dimensions
    labels JSONB,
    
    -- Aggregation level
    aggregation_period VARCHAR(20), -- raw, minute, hour, day
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS health_checks (
    id SERIAL PRIMARY KEY,
    
    -- Check details
    check_name VARCHAR(100) NOT NULL,
    check_type VARCHAR(50) NOT NULL, -- database, redis, external_api, disk, memory
    
    -- Status
    status VARCHAR(20) NOT NULL CHECK (status IN ('healthy', 'degraded', 'unhealthy')),
    response_time_ms INTEGER,
    
    -- Details
    message TEXT,
    error_details TEXT,
    metadata JSONB,
    
    -- Timestamps
    checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_healthy_at TIMESTAMP,
    last_unhealthy_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS performance_traces (
    id SERIAL PRIMARY KEY,
    trace_id VARCHAR(100) UNIQUE NOT NULL,
    span_id VARCHAR(100) NOT NULL,
    parent_span_id VARCHAR(100),
    
    -- Operation details
    operation_name VARCHAR(255) NOT NULL,
    service_name VARCHAR(100) NOT NULL,
    
    -- Timing
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    duration_ms INTEGER,
    
    -- Status
    status VARCHAR(20), -- ok, error, timeout
    error_message TEXT,
    
    -- Context
    http_method VARCHAR(10),
    http_url VARCHAR(500),
    http_status_code INTEGER,
    user_id VARCHAR(100),
    
    -- Tags and attributes
    tags JSONB,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS error_logs (
    id SERIAL PRIMARY KEY,
    error_id UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    
    -- Error details
    error_type VARCHAR(100) NOT NULL,
    error_message TEXT NOT NULL,
    stack_trace TEXT,
    
    -- Context
    service_name VARCHAR(100),
    endpoint VARCHAR(255),
    method VARCHAR(10),
    
    -- User context
    user_id VARCHAR(100),
    session_id VARCHAR(100),
    
    -- Request details
    request_id VARCHAR(100),
    request_body TEXT,
    request_headers JSONB,
    
    -- Occurrence tracking
    first_occurred_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_occurred_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    occurrence_count INTEGER DEFAULT 1,
    
    -- Resolution
    status VARCHAR(50) DEFAULT 'new', -- new, investigating, resolved, ignored
    assigned_to VARCHAR(100),
    resolved_at TIMESTAMP,
    resolution_notes TEXT,
    
    -- Severity
    severity VARCHAR(20) DEFAULT 'error', -- debug, info, warning, error, critical
    
    -- Additional context
    environment VARCHAR(50), -- development, staging, production
    version VARCHAR(50),
    metadata JSONB,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for metrics (time-series optimized)
CREATE INDEX idx_application_metrics_timestamp ON application_metrics(timestamp DESC);
CREATE INDEX idx_application_metrics_name ON application_metrics(metric_name);
CREATE INDEX idx_application_metrics_service ON application_metrics(service_name);
CREATE INDEX idx_application_metrics_name_timestamp 
    ON application_metrics(metric_name, timestamp DESC);

-- Partial index for recent metrics (hot data)
CREATE INDEX idx_application_metrics_recent 
    ON application_metrics(timestamp DESC)
    WHERE timestamp >= CURRENT_TIMESTAMP - INTERVAL '7 days';

-- Indexes for health checks
CREATE INDEX idx_health_checks_name ON health_checks(check_name);
CREATE INDEX idx_health_checks_status ON health_checks(status);
CREATE INDEX idx_health_checks_checked_at ON health_checks(checked_at DESC);

-- Indexes for traces
CREATE INDEX idx_performance_traces_trace_id ON performance_traces(trace_id);
CREATE INDEX idx_performance_traces_span_id ON performance_traces(span_id);
CREATE INDEX idx_performance_traces_parent ON performance_traces(parent_span_id);
CREATE INDEX idx_performance_traces_operation ON performance_traces(operation_name);
CREATE INDEX idx_performance_traces_service ON performance_traces(service_name);
CREATE INDEX idx_performance_traces_start_time ON performance_traces(start_time DESC);
CREATE INDEX idx_performance_traces_duration ON performance_traces(duration_ms DESC);

-- Indexes for error logs
CREATE INDEX idx_error_logs_type ON error_logs(error_type);
CREATE INDEX idx_error_logs_service ON error_logs(service_name);
CREATE INDEX idx_error_logs_status ON error_logs(status);
CREATE INDEX idx_error_logs_severity ON error_logs(severity);
CREATE INDEX idx_error_logs_created_at ON error_logs(created_at DESC);
CREATE INDEX idx_error_logs_occurrence_count ON error_logs(occurrence_count DESC);

-- Full-text search on error messages
CREATE INDEX idx_error_logs_message_search ON error_logs 
    USING gin(to_tsvector('english', error_message));

-- Trigger for error_logs updated_at
CREATE TRIGGER update_error_logs_updated_at
    BEFORE UPDATE ON error_logs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to aggregate metrics (run every minute)
CREATE OR REPLACE FUNCTION aggregate_metrics()
RETURNS VOID AS $$
BEGIN
    -- Aggregate raw metrics into minute-level summaries
    INSERT INTO application_metrics (
        timestamp,
        metric_name,
        metric_value,
        metric_type,
        service_name,
        endpoint,
        method,
        aggregation_period
    )
    SELECT 
        DATE_TRUNC('minute', timestamp) AS minute,
        metric_name,
        AVG(metric_value) AS avg_value,
        metric_type,
        service_name,
        endpoint,
        method,
        'minute'
    FROM application_metrics
    WHERE aggregation_period = 'raw'
      AND timestamp >= CURRENT_TIMESTAMP - INTERVAL '5 minutes'
      AND timestamp < DATE_TRUNC('minute', CURRENT_TIMESTAMP)
    GROUP BY DATE_TRUNC('minute', timestamp), metric_name, metric_type,
             service_name, endpoint, method
    ON CONFLICT DO NOTHING;
    
    -- Delete old raw metrics (older than 1 hour)
    DELETE FROM application_metrics
    WHERE aggregation_period = 'raw'
      AND timestamp < CURRENT_TIMESTAMP - INTERVAL '1 hour';
END;
$$ LANGUAGE plpgsql;

-- Function to clean old monitoring data
CREATE OR REPLACE FUNCTION cleanup_old_monitoring_data()
RETURNS TABLE (
    table_name TEXT,
    rows_deleted BIGINT
) AS $$
DECLARE
    v_deleted BIGINT;
BEGIN
    -- Clean old metrics (keep 30 days)
    DELETE FROM application_metrics
    WHERE timestamp < CURRENT_DATE - INTERVAL '30 days';
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    table_name := 'application_metrics';
    rows_deleted := v_deleted;
    RETURN NEXT;
    
    -- Clean old health checks (keep 7 days)
    DELETE FROM health_checks
    WHERE checked_at < CURRENT_DATE - INTERVAL '7 days';
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    table_name := 'health_checks';
    rows_deleted := v_deleted;
    RETURN NEXT;
    
    -- Clean old traces (keep 7 days)
    DELETE FROM performance_traces
    WHERE start_time < CURRENT_DATE - INTERVAL '7 days';
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    table_name := 'performance_traces';
    rows_deleted := v_deleted;
    RETURN NEXT;
    
    -- Clean resolved errors (keep 90 days)
    DELETE FROM error_logs
    WHERE status = 'resolved'
      AND resolved_at < CURRENT_DATE - INTERVAL '90 days';
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    table_name := 'error_logs';
    rows_deleted := v_deleted;
    RETURN NEXT;
END;
$$ LANGUAGE plpgsql;

-- Materialized view for monitoring dashboard
CREATE MATERIALIZED VIEW monitoring_dashboard AS
WITH recent_metrics AS (
    SELECT 
        metric_name,
        AVG(metric_value) AS avg_value,
        MIN(metric_value) AS min_value,
        MAX(metric_value) AS max_value,
        COUNT(*) AS sample_count
    FROM application_metrics
    WHERE timestamp >= CURRENT_TIMESTAMP - INTERVAL '1 hour'
      AND aggregation_period IN ('raw', 'minute')
    GROUP BY metric_name
),
error_summary AS (
    SELECT 
        COUNT(*) AS total_errors,
        COUNT(*) FILTER (WHERE severity = 'critical') AS critical_errors,
        COUNT(DISTINCT error_type) AS unique_error_types
    FROM error_logs
    WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '1 hour'
),
health_summary AS (
    SELECT 
        COUNT(*) AS total_checks,
        COUNT(*) FILTER (WHERE status = 'healthy') AS healthy_checks,
        COUNT(*) FILTER (WHERE status = 'unhealthy') AS unhealthy_checks
    FROM (
        SELECT DISTINCT ON (check_name) check_name, status
        FROM health_checks
        ORDER BY check_name, checked_at DESC
    ) latest_checks
)
SELECT 
    rm.*,
    es.total_errors,
    es.critical_errors,
    es.unique_error_types,
    hs.total_checks,
    hs.healthy_checks,
    hs.unhealthy_checks,
    CURRENT_TIMESTAMP AS last_updated
FROM recent_metrics rm
CROSS JOIN error_summary es
CROSS JOIN health_summary hs;

-- Comments
COMMENT ON TABLE application_metrics IS 'Time-series metrics for application monitoring';
COMMENT ON TABLE health_checks IS 'Health check results for system components';
COMMENT ON TABLE performance_traces IS 'Distributed tracing data for performance analysis';
COMMENT ON TABLE error_logs IS 'Application error tracking and resolution';
COMMENT ON FUNCTION aggregate_metrics IS 'Aggregates raw metrics into minute-level summaries';
COMMENT ON FUNCTION cleanup_old_monitoring_data IS 'Removes old monitoring data to manage storage';
