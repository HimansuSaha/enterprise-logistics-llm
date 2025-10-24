-- ============================================================================
-- Migration: 006_create_llm_interactions
-- Description: Create tables for tracking LLM usage, costs, and caching
-- ============================================================================

CREATE TABLE IF NOT EXISTS llm_interactions (
    id SERIAL PRIMARY KEY,
    interaction_id UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    
    -- User context
    user_id VARCHAR(100),
    user_email VARCHAR(255),
    user_role VARCHAR(50),
    session_id VARCHAR(100),
    
    -- Request details
    feature_name VARCHAR(100) NOT NULL, -- semantic_search, query_optimization, document_generation, etc.
    operation_type VARCHAR(50) NOT NULL, -- query, completion, embedding, moderation
    
    -- Prompt information
    original_prompt TEXT NOT NULL,
    sanitized_prompt TEXT, -- After PII masking
    prompt_tokens INTEGER NOT NULL,
    system_prompt TEXT,
    
    -- Model selection
    model_used VARCHAR(100) NOT NULL, -- gpt-4, gpt-3.5-turbo, text-embedding-3-small, etc.
    model_selected_by VARCHAR(50) DEFAULT 'auto', -- auto, manual, policy
    temperature DECIMAL(3, 2),
    max_tokens INTEGER,
    
    -- Response information
    response_text TEXT,
    response_tokens INTEGER,
    total_tokens INTEGER,
    finish_reason VARCHAR(50), -- stop, length, content_filter, etc.
    
    -- Performance metrics
    response_time_ms INTEGER NOT NULL,
    was_cached BOOLEAN DEFAULT FALSE,
    cache_key VARCHAR(255),
    
    -- Cost tracking
    prompt_cost_usd DECIMAL(10, 6) NOT NULL,
    completion_cost_usd DECIMAL(10, 6) NOT NULL,
    total_cost_usd DECIMAL(10, 6) NOT NULL,
    
    -- Quality metrics
    user_feedback VARCHAR(20), -- positive, negative, neutral
    user_rating INTEGER CHECK (user_rating BETWEEN 1 AND 5),
    flagged_for_review BOOLEAN DEFAULT FALSE,
    flag_reason TEXT,
    
    -- Error handling
    has_error BOOLEAN DEFAULT FALSE,
    error_type VARCHAR(100),
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    
    -- Context and metadata
    related_entity_type VARCHAR(50), -- order, shipment, invoice, customer
    related_entity_id INTEGER,
    additional_context JSONB,
    
    -- Audit
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS llm_cache (
    id SERIAL PRIMARY KEY,
    cache_key VARCHAR(255) UNIQUE NOT NULL,
    
    -- Original request
    feature_name VARCHAR(100) NOT NULL,
    normalized_prompt TEXT NOT NULL, -- Normalized version for matching
    prompt_hash VARCHAR(64) NOT NULL, -- SHA-256 hash for quick lookup
    
    -- Cached response
    cached_response TEXT NOT NULL,
    response_tokens INTEGER,
    model_used VARCHAR(100),
    
    -- Cache metadata
    hit_count INTEGER DEFAULT 0,
    last_hit_at TIMESTAMP,
    
    -- Semantic similarity (for fuzzy matching)
    embedding_vector VECTOR(1536), -- Requires pgvector extension
    
    -- Cache management
    ttl_seconds INTEGER DEFAULT 86400, -- 24 hours default
    expires_at TIMESTAMP NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS llm_cost_tracking (
    id SERIAL PRIMARY KEY,
    
    -- Time period
    tracking_date DATE NOT NULL DEFAULT CURRENT_DATE,
    tracking_hour INTEGER CHECK (tracking_hour BETWEEN 0 AND 23),
    
    -- Aggregated metrics
    total_requests INTEGER DEFAULT 0,
    total_prompt_tokens BIGINT DEFAULT 0,
    total_completion_tokens BIGINT DEFAULT 0,
    total_tokens BIGINT DEFAULT 0,
    
    -- Cost breakdown
    total_cost_usd DECIMAL(12, 6) DEFAULT 0,
    cost_by_model JSONB, -- {"gpt-4": 10.50, "gpt-3.5-turbo": 2.30}
    cost_by_feature JSONB, -- {"semantic_search": 5.20, "document_generation": 7.60}
    
    -- Cache statistics
    cache_hit_count INTEGER DEFAULT 0,
    cache_miss_count INTEGER DEFAULT 0,
    cache_hit_rate DECIMAL(5, 2), -- Percentage
    cost_saved_by_cache_usd DECIMAL(12, 6) DEFAULT 0,
    
    -- Performance metrics
    avg_response_time_ms INTEGER,
    p95_response_time_ms INTEGER,
    error_count INTEGER DEFAULT 0,
    error_rate DECIMAL(5, 2),
    
    -- User breakdown
    unique_users INTEGER DEFAULT 0,
    top_users JSONB, -- [{"user_id": "user1", "requests": 150, "cost": 5.20}]
    
    -- Model usage
    model_distribution JSONB, -- {"gpt-4": 30, "gpt-3.5-turbo": 70} (percentages)
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Unique constraint for time-based aggregation
    UNIQUE (tracking_date, tracking_hour)
);

CREATE TABLE IF NOT EXISTS llm_cost_budgets (
    id SERIAL PRIMARY KEY,
    
    -- Budget period
    budget_type VARCHAR(50) NOT NULL, -- hourly, daily, weekly, monthly
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    
    -- Budget limits
    budget_amount_usd DECIMAL(12, 2) NOT NULL,
    warning_threshold_pct DECIMAL(5, 2) DEFAULT 80.00, -- Alert at 80%
    current_spend_usd DECIMAL(12, 2) DEFAULT 0,
    remaining_budget_usd DECIMAL(12, 2),
    
    -- Scope
    applies_to_feature VARCHAR(100), -- NULL means all features
    applies_to_user VARCHAR(100), -- NULL means all users
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    budget_exceeded BOOLEAN DEFAULT FALSE,
    exceeded_at TIMESTAMP,
    
    -- Actions on breach
    action_on_warning VARCHAR(50) DEFAULT 'alert', -- alert, slow_down, none
    action_on_exceed VARCHAR(50) DEFAULT 'block', -- block, alert, none
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS llm_prompt_templates (
    id SERIAL PRIMARY KEY,
    template_name VARCHAR(100) UNIQUE NOT NULL,
    
    -- Template content
    system_prompt TEXT NOT NULL,
    user_prompt_template TEXT NOT NULL, -- With placeholders like {{order_id}}
    
    -- Configuration
    feature_name VARCHAR(100) NOT NULL,
    preferred_model VARCHAR(100),
    temperature DECIMAL(3, 2) DEFAULT 0.7,
    max_tokens INTEGER DEFAULT 1000,
    
    -- Performance tracking
    usage_count INTEGER DEFAULT 0,
    average_cost_usd DECIMAL(10, 6),
    average_response_time_ms INTEGER,
    
    -- Template optimization
    version INTEGER DEFAULT 1,
    optimization_notes TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100)
);

-- Create indexes for performance
CREATE INDEX idx_llm_interactions_user ON llm_interactions(user_id);
CREATE INDEX idx_llm_interactions_feature ON llm_interactions(feature_name);
CREATE INDEX idx_llm_interactions_model ON llm_interactions(model_used);
CREATE INDEX idx_llm_interactions_created_at ON llm_interactions(created_at DESC);
CREATE INDEX idx_llm_interactions_cost ON llm_interactions(total_cost_usd);
CREATE INDEX idx_llm_interactions_cached ON llm_interactions(was_cached);
CREATE INDEX idx_llm_interactions_entity ON llm_interactions(related_entity_type, related_entity_id);

-- Composite indexes for analytics
CREATE INDEX idx_llm_interactions_feature_date ON llm_interactions(feature_name, created_at DESC);
CREATE INDEX idx_llm_interactions_user_date ON llm_interactions(user_id, created_at DESC);

-- Full-text search on prompts
CREATE INDEX idx_llm_interactions_prompt_search ON llm_interactions 
    USING gin(to_tsvector('english', original_prompt));

-- Indexes for cache
CREATE INDEX idx_llm_cache_prompt_hash ON llm_cache(prompt_hash);
CREATE INDEX idx_llm_cache_feature ON llm_cache(feature_name);
CREATE INDEX idx_llm_cache_expires_at ON llm_cache(expires_at);
CREATE INDEX idx_llm_cache_hit_count ON llm_cache(hit_count DESC);

-- Index for vector similarity search (requires pgvector)
-- CREATE INDEX idx_llm_cache_embedding ON llm_cache USING ivfflat (embedding_vector vector_cosine_ops);

-- Indexes for cost tracking
CREATE INDEX idx_llm_cost_tracking_date ON llm_cost_tracking(tracking_date DESC);
CREATE INDEX idx_llm_cost_tracking_date_hour ON llm_cost_tracking(tracking_date, tracking_hour);

-- Indexes for budgets
CREATE INDEX idx_llm_cost_budgets_active ON llm_cost_budgets(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_llm_cost_budgets_period ON llm_cost_budgets(period_start, period_end);

-- Triggers
CREATE TRIGGER update_llm_cache_updated_at
    BEFORE UPDATE ON llm_cache
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_llm_cost_tracking_updated_at
    BEFORE UPDATE ON llm_cost_tracking
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to aggregate cost tracking (run hourly via cron)
CREATE OR REPLACE FUNCTION aggregate_llm_costs()
RETURNS VOID AS $$
DECLARE
    v_tracking_date DATE := CURRENT_DATE;
    v_tracking_hour INTEGER := EXTRACT(HOUR FROM CURRENT_TIMESTAMP);
BEGIN
    INSERT INTO llm_cost_tracking (
        tracking_date,
        tracking_hour,
        total_requests,
        total_prompt_tokens,
        total_completion_tokens,
        total_tokens,
        total_cost_usd,
        cost_by_model,
        cost_by_feature,
        cache_hit_count,
        cache_miss_count,
        cache_hit_rate,
        avg_response_time_ms,
        error_count,
        unique_users
    )
    SELECT 
        v_tracking_date,
        v_tracking_hour,
        COUNT(*),
        SUM(prompt_tokens),
        SUM(response_tokens),
        SUM(total_tokens),
        SUM(total_cost_usd),
        jsonb_object_agg(model_used, model_cost) FILTER (WHERE model_used IS NOT NULL),
        jsonb_object_agg(feature_name, feature_cost) FILTER (WHERE feature_name IS NOT NULL),
        COUNT(*) FILTER (WHERE was_cached = TRUE),
        COUNT(*) FILTER (WHERE was_cached = FALSE),
        (COUNT(*) FILTER (WHERE was_cached = TRUE)::DECIMAL / COUNT(*)) * 100,
        AVG(response_time_ms)::INTEGER,
        COUNT(*) FILTER (WHERE has_error = TRUE),
        COUNT(DISTINCT user_id)
    FROM llm_interactions
    WHERE created_at >= v_tracking_date + (v_tracking_hour || ' hours')::INTERVAL
      AND created_at < v_tracking_date + ((v_tracking_hour + 1) || ' hours')::INTERVAL
    ON CONFLICT (tracking_date, tracking_hour) 
    DO UPDATE SET
        total_requests = EXCLUDED.total_requests,
        total_cost_usd = EXCLUDED.total_cost_usd,
        updated_at = CURRENT_TIMESTAMP;
END;
$$ LANGUAGE plpgsql;

-- Function to check budget limits
CREATE OR REPLACE FUNCTION check_budget_limits(
    p_feature VARCHAR,
    p_user VARCHAR,
    p_estimated_cost DECIMAL
)
RETURNS TABLE (
    can_proceed BOOLEAN,
    reason TEXT,
    current_spend DECIMAL,
    budget_limit DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    WITH applicable_budgets AS (
        SELECT 
            b.id,
            b.budget_amount_usd,
            b.current_spend_usd,
            b.budget_exceeded,
            b.action_on_exceed
        FROM llm_cost_budgets b
        WHERE b.is_active = TRUE
          AND CURRENT_DATE BETWEEN b.period_start AND b.period_end
          AND (b.applies_to_feature IS NULL OR b.applies_to_feature = p_feature)
          AND (b.applies_to_user IS NULL OR b.applies_to_user = p_user)
    )
    SELECT 
        CASE 
            WHEN NOT EXISTS (SELECT 1 FROM applicable_budgets WHERE budget_exceeded = TRUE AND action_on_exceed = 'block')
            THEN TRUE
            ELSE FALSE
        END AS can_proceed,
        CASE 
            WHEN EXISTS (SELECT 1 FROM applicable_budgets WHERE budget_exceeded = TRUE AND action_on_exceed = 'block')
            THEN 'Budget exceeded for this operation'
            ELSE 'Within budget'
        END AS reason,
        COALESCE((SELECT MAX(current_spend_usd) FROM applicable_budgets), 0) AS current_spend,
        COALESCE((SELECT MAX(budget_amount_usd) FROM applicable_budgets), 0) AS budget_limit;
END;
$$ LANGUAGE plpgsql;

-- Materialized view for cost analytics dashboard
CREATE MATERIALIZED VIEW llm_cost_summary AS
SELECT 
    DATE_TRUNC('day', created_at) AS date,
    feature_name,
    model_used,
    COUNT(*) AS request_count,
    SUM(total_tokens) AS total_tokens,
    SUM(total_cost_usd) AS total_cost,
    AVG(total_cost_usd) AS avg_cost_per_request,
    AVG(response_time_ms) AS avg_response_time,
    COUNT(*) FILTER (WHERE was_cached = TRUE) AS cached_requests,
    (COUNT(*) FILTER (WHERE was_cached = TRUE)::DECIMAL / COUNT(*)) * 100 AS cache_hit_rate
FROM llm_interactions
WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY DATE_TRUNC('day', created_at), feature_name, model_used;

CREATE INDEX idx_llm_cost_summary_date ON llm_cost_summary(date DESC);
CREATE INDEX idx_llm_cost_summary_feature ON llm_cost_summary(feature_name);

-- Comments
COMMENT ON TABLE llm_interactions IS 'Complete audit trail of all LLM API interactions';
COMMENT ON TABLE llm_cache IS 'Response cache to reduce costs and improve performance';
COMMENT ON TABLE llm_cost_tracking IS 'Hourly aggregated cost metrics';
COMMENT ON TABLE llm_cost_budgets IS 'Budget limits and alerts for cost control';
COMMENT ON TABLE llm_prompt_templates IS 'Reusable prompt templates with optimization tracking';
COMMENT ON FUNCTION check_budget_limits IS 'Validates if an LLM request is within budget before execution';
