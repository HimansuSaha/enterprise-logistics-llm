-- ============================================================================
-- Migration: 005_create_3pl_partners
-- Description: Create 3PL (third-party logistics) partners and rate tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS logistics_partners (
    id SERIAL PRIMARY KEY,
    partner_code VARCHAR(50) UNIQUE NOT NULL,
    partner_name VARCHAR(255) NOT NULL,
    
    -- Contact information
    contact_person VARCHAR(255),
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    website VARCHAR(255),
    
    -- API integration
    api_enabled BOOLEAN DEFAULT FALSE,
    api_endpoint VARCHAR(500),
    api_key_encrypted TEXT, -- Store encrypted
    api_type VARCHAR(50), -- rest, soap, custom
    
    -- Service details
    services_offered TEXT[], -- ['ground', 'express', 'freight', 'international']
    coverage_countries TEXT[], -- Countries they serve
    
    -- Performance metrics (calculated periodically)
    average_delivery_days DECIMAL(4, 2),
    on_time_delivery_rate DECIMAL(5, 2), -- Percentage
    customer_satisfaction_score DECIMAL(3, 2), -- 0-5 scale
    total_shipments_handled INTEGER DEFAULT 0,
    
    -- Pricing
    base_rate_per_kg DECIMAL(8, 2),
    base_rate_per_km DECIMAL(8, 4),
    fuel_surcharge_rate DECIMAL(5, 4),
    
    -- Status
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
    preferred_partner BOOLEAN DEFAULT FALSE,
    
    -- Contract information
    contract_start_date DATE,
    contract_end_date DATE,
    contract_terms TEXT,
    
    -- LLM insights
    llm_performance_analysis JSONB, -- AI analysis of partner performance
    last_analysis_date TIMESTAMP,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS shipping_rates (
    id SERIAL PRIMARY KEY,
    partner_id INTEGER NOT NULL REFERENCES logistics_partners(id) ON DELETE CASCADE,
    
    -- Service type
    service_name VARCHAR(100) NOT NULL, -- Ground, Express, Overnight, International, etc.
    service_code VARCHAR(50),
    
    -- Geographic zones
    origin_country VARCHAR(100) DEFAULT 'USA',
    origin_zone VARCHAR(50), -- Zip code prefix or region
    destination_country VARCHAR(100) DEFAULT 'USA',
    destination_zone VARCHAR(50),
    
    -- Weight brackets (in kg)
    min_weight_kg DECIMAL(8, 2) NOT NULL,
    max_weight_kg DECIMAL(8, 2) NOT NULL,
    
    -- Pricing
    base_rate DECIMAL(10, 2) NOT NULL,
    rate_per_kg DECIMAL(8, 2) NOT NULL,
    rate_per_km DECIMAL(8, 4),
    
    -- Additional charges
    residential_surcharge DECIMAL(8, 2) DEFAULT 0,
    signature_fee DECIMAL(8, 2) DEFAULT 0,
    insurance_rate DECIMAL(5, 4) DEFAULT 0, -- Percentage of declared value
    
    -- Estimated delivery time
    estimated_days_min INTEGER,
    estimated_days_max INTEGER,
    
    -- Validity
    effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expiration_date DATE,
    is_active BOOLEAN DEFAULT TRUE,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS partner_performance_logs (
    id SERIAL PRIMARY KEY,
    partner_id INTEGER NOT NULL REFERENCES logistics_partners(id) ON DELETE CASCADE,
    shipment_id INTEGER REFERENCES shipments(id) ON DELETE SET NULL,
    
    -- Performance metrics
    promised_delivery_date DATE,
    actual_delivery_date DATE,
    days_difference INTEGER, -- Negative means early, positive means late
    on_time BOOLEAN,
    
    -- Issue tracking
    had_exception BOOLEAN DEFAULT FALSE,
    exception_type VARCHAR(100),
    customer_complaint BOOLEAN DEFAULT FALSE,
    
    -- Cost tracking
    quoted_cost DECIMAL(10, 2),
    actual_cost DECIMAL(10, 2),
    cost_variance DECIMAL(10, 2),
    
    -- Quality metrics
    package_condition VARCHAR(50), -- excellent, good, fair, poor, damaged
    tracking_accuracy VARCHAR(50), -- excellent, good, fair, poor
    
    notes TEXT,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX idx_logistics_partners_status ON logistics_partners(status);
CREATE INDEX idx_logistics_partners_preferred ON logistics_partners(preferred_partner) WHERE preferred_partner = TRUE;
CREATE INDEX idx_logistics_partners_services ON logistics_partners USING gin(services_offered);

CREATE INDEX idx_shipping_rates_partner ON shipping_rates(partner_id);
CREATE INDEX idx_shipping_rates_service ON shipping_rates(service_name);
CREATE INDEX idx_shipping_rates_weight ON shipping_rates(min_weight_kg, max_weight_kg);
CREATE INDEX idx_shipping_rates_zones ON shipping_rates(origin_zone, destination_zone);
CREATE INDEX idx_shipping_rates_active ON shipping_rates(is_active) WHERE is_active = TRUE;

CREATE INDEX idx_partner_performance_partner ON partner_performance_logs(partner_id);
CREATE INDEX idx_partner_performance_shipment ON partner_performance_logs(shipment_id);
CREATE INDEX idx_partner_performance_date ON partner_performance_logs(actual_delivery_date DESC);

-- Trigger for updated_at
CREATE TRIGGER update_logistics_partners_updated_at
    BEFORE UPDATE ON logistics_partners
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_shipping_rates_updated_at
    BEFORE UPDATE ON shipping_rates
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to find best shipping rate (used by LLM service)
CREATE OR REPLACE FUNCTION find_best_shipping_rate(
    p_origin_zone VARCHAR,
    p_destination_zone VARCHAR,
    p_weight_kg DECIMAL,
    p_service_type VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    partner_name VARCHAR,
    service_name VARCHAR,
    estimated_cost DECIMAL,
    estimated_days_min INTEGER,
    estimated_days_max INTEGER,
    partner_rating DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        lp.partner_name,
        sr.service_name,
        (sr.base_rate + (sr.rate_per_kg * p_weight_kg)) AS estimated_cost,
        sr.estimated_days_min,
        sr.estimated_days_max,
        lp.customer_satisfaction_score AS partner_rating
    FROM shipping_rates sr
    JOIN logistics_partners lp ON sr.partner_id = lp.id
    WHERE sr.is_active = TRUE
      AND lp.status = 'active'
      AND sr.min_weight_kg <= p_weight_kg
      AND sr.max_weight_kg >= p_weight_kg
      AND (sr.origin_zone = p_origin_zone OR sr.origin_zone = 'ALL')
      AND (sr.destination_zone = p_destination_zone OR sr.destination_zone = 'ALL')
      AND (p_service_type IS NULL OR sr.service_name = p_service_type)
    ORDER BY estimated_cost ASC, partner_rating DESC
    LIMIT 10;
END;
$$ LANGUAGE plpgsql;

-- Function to update partner performance metrics (run periodically)
CREATE OR REPLACE FUNCTION update_partner_metrics()
RETURNS VOID AS $$
BEGIN
    UPDATE logistics_partners lp
    SET 
        average_delivery_days = subq.avg_days,
        on_time_delivery_rate = subq.on_time_rate,
        total_shipments_handled = subq.total_shipments
    FROM (
        SELECT 
            partner_id,
            AVG(EXTRACT(DAY FROM (actual_delivery_date - promised_delivery_date))) AS avg_days,
            (COUNT(*) FILTER (WHERE on_time = TRUE)::DECIMAL / COUNT(*)) * 100 AS on_time_rate,
            COUNT(*) AS total_shipments
        FROM partner_performance_logs
        WHERE actual_delivery_date >= CURRENT_DATE - INTERVAL '90 days'
        GROUP BY partner_id
    ) subq
    WHERE lp.id = subq.partner_id;
END;
$$ LANGUAGE plpgsql;

-- Materialized view for partner comparison (refreshed daily)
CREATE MATERIALIZED VIEW partner_comparison AS
SELECT 
    lp.id,
    lp.partner_code,
    lp.partner_name,
    lp.average_delivery_days,
    lp.on_time_delivery_rate,
    lp.customer_satisfaction_score,
    lp.total_shipments_handled,
    COUNT(DISTINCT sr.service_name) AS services_count,
    MIN(sr.base_rate) AS min_base_rate,
    AVG(ppl.cost_variance) AS avg_cost_variance,
    COUNT(*) FILTER (WHERE ppl.had_exception = TRUE) AS exception_count,
    lp.preferred_partner
FROM logistics_partners lp
LEFT JOIN shipping_rates sr ON lp.id = sr.partner_id AND sr.is_active = TRUE
LEFT JOIN partner_performance_logs ppl ON lp.id = ppl.partner_id 
    AND ppl.created_at >= CURRENT_DATE - INTERVAL '90 days'
WHERE lp.status = 'active'
GROUP BY lp.id, lp.partner_code, lp.partner_name, lp.average_delivery_days,
         lp.on_time_delivery_rate, lp.customer_satisfaction_score,
         lp.total_shipments_handled, lp.preferred_partner;

CREATE UNIQUE INDEX idx_partner_comparison_id ON partner_comparison(id);

-- Comments
COMMENT ON TABLE logistics_partners IS '3PL (Third-Party Logistics) partner information';
COMMENT ON TABLE shipping_rates IS 'Shipping rates by partner, service, weight, and zone';
COMMENT ON TABLE partner_performance_logs IS 'Historical performance tracking for partners';
COMMENT ON FUNCTION find_best_shipping_rate IS 'LLM uses this to suggest optimal shipping options';
COMMENT ON MATERIALIZED VIEW partner_comparison IS 'Aggregated partner metrics for quick comparison';
