-- ============================================================================
-- Migration: 007_create_audit_logs
-- Description: Create comprehensive audit logging for security and compliance
-- ============================================================================

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    log_id UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    
    -- Who
    user_id VARCHAR(100),
    user_email VARCHAR(255),
    user_role VARCHAR(50),
    impersonated_by VARCHAR(100), -- For admin impersonation tracking
    
    -- What
    action VARCHAR(100) NOT NULL, -- create, read, update, delete, export, login, logout
    entity_type VARCHAR(100) NOT NULL, -- order, shipment, invoice, customer, user, etc.
    entity_id VARCHAR(100),
    
    -- Details
    action_description TEXT,
    old_values JSONB, -- Before state
    new_values JSONB, -- After state
    changed_fields TEXT[], -- List of fields that changed
    
    -- Where
    ip_address INET,
    user_agent TEXT,
    request_path VARCHAR(500),
    request_method VARCHAR(10),
    
    -- When
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Security
    security_level VARCHAR(20) DEFAULT 'normal', -- low, normal, high, critical
    contains_pii BOOLEAN DEFAULT FALSE,
    was_blocked BOOLEAN DEFAULT FALSE,
    block_reason TEXT,
    
    -- Context
    session_id VARCHAR(100),
    request_id VARCHAR(100),
    correlation_id VARCHAR(100), -- For tracing related actions
    
    -- Performance
    response_time_ms INTEGER,
    status_code INTEGER,
    
    -- Additional metadata
    metadata JSONB
);

CREATE TABLE IF NOT EXISTS security_events (
    id SERIAL PRIMARY KEY,
    event_id UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    
    -- Event classification
    event_type VARCHAR(100) NOT NULL, -- failed_login, suspicious_query, rate_limit_exceeded, etc.
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    
    -- User context
    user_id VARCHAR(100),
    user_email VARCHAR(255),
    ip_address INET NOT NULL,
    user_agent TEXT,
    
    -- Event details
    description TEXT NOT NULL,
    event_data JSONB,
    
    -- Threat analysis
    threat_score DECIMAL(3, 2), -- 0.00 to 1.00
    is_blocked BOOLEAN DEFAULT FALSE,
    auto_blocked BOOLEAN DEFAULT FALSE,
    
    -- Response
    action_taken VARCHAR(100), -- blocked, rate_limited, alert_sent, none
    assigned_to VARCHAR(100), -- Security team member
    status VARCHAR(50) DEFAULT 'open', -- open, investigating, resolved, false_positive
    resolution_notes TEXT,
    resolved_at TIMESTAMP,
    
    -- Detection
    detected_by VARCHAR(100), -- system, llm, manual, waf, ids
    detection_rule VARCHAR(255),
    
    -- Related events
    related_event_ids UUID[],
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pii_access_logs (
    id SERIAL PRIMARY KEY,
    
    -- Who accessed
    user_id VARCHAR(100) NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    user_role VARCHAR(50) NOT NULL,
    
    -- What PII
    entity_type VARCHAR(100) NOT NULL, -- customer, order, invoice
    entity_id VARCHAR(100) NOT NULL,
    pii_fields TEXT[] NOT NULL, -- ['email', 'phone', 'ssn', 'credit_card']
    
    -- Why (justification)
    access_reason VARCHAR(255) NOT NULL,
    business_justification TEXT,
    ticket_number VARCHAR(100), -- Related support ticket or case number
    
    -- How
    access_type VARCHAR(50) NOT NULL, -- view, export, edit, mask, unmask
    access_method VARCHAR(50), -- ui, api, report, bulk_export
    
    -- Where
    ip_address INET,
    location VARCHAR(255), -- Geolocation if available
    
    -- When
    access_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Approval workflow (for sensitive access)
    requires_approval BOOLEAN DEFAULT FALSE,
    approved_by VARCHAR(100),
    approved_at TIMESTAMP,
    
    -- Data protection
    data_was_masked BOOLEAN DEFAULT TRUE,
    masking_policy VARCHAR(100),
    
    -- Audit trail
    logged_to_external_system BOOLEAN DEFAULT FALSE,
    external_log_id VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS data_export_logs (
    id SERIAL PRIMARY KEY,
    export_id UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    
    -- User context
    user_id VARCHAR(100) NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    
    -- Export details
    export_type VARCHAR(100) NOT NULL, -- orders_csv, invoices_pdf, customer_report, etc.
    export_format VARCHAR(50) NOT NULL, -- csv, xlsx, pdf, json
    
    -- Scope
    entity_type VARCHAR(100) NOT NULL,
    entity_count INTEGER NOT NULL,
    date_range_start DATE,
    date_range_end DATE,
    filters_applied JSONB,
    
    -- File information
    file_name VARCHAR(500),
    file_size_bytes BIGINT,
    file_hash VARCHAR(64), -- SHA-256 hash
    storage_location VARCHAR(500),
    
    -- Security
    contains_pii BOOLEAN DEFAULT FALSE,
    encryption_used BOOLEAN DEFAULT TRUE,
    expiration_date TIMESTAMP, -- When file should be auto-deleted
    
    -- Access tracking
    downloaded_at TIMESTAMP,
    download_count INTEGER DEFAULT 0,
    shared_with TEXT[], -- Email addresses if shared
    
    -- Status
    status VARCHAR(50) DEFAULT 'pending', -- pending, processing, ready, downloaded, expired, deleted
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for audit_logs
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX idx_audit_logs_security_level ON audit_logs(security_level);
CREATE INDEX idx_audit_logs_pii ON audit_logs(contains_pii) WHERE contains_pii = TRUE;
CREATE INDEX idx_audit_logs_ip ON audit_logs(ip_address);

-- Composite index for user activity tracking
CREATE INDEX idx_audit_logs_user_timestamp ON audit_logs(user_id, timestamp DESC);

-- Full-text search on descriptions
CREATE INDEX idx_audit_logs_description_search ON audit_logs 
    USING gin(to_tsvector('english', action_description));

-- Indexes for security_events
CREATE INDEX idx_security_events_severity ON security_events(severity);
CREATE INDEX idx_security_events_status ON security_events(status);
CREATE INDEX idx_security_events_user ON security_events(user_id);
CREATE INDEX idx_security_events_ip ON security_events(ip_address);
CREATE INDEX idx_security_events_created_at ON security_events(created_at DESC);
CREATE INDEX idx_security_events_threat_score ON security_events(threat_score DESC);

-- Indexes for PII access logs
CREATE INDEX idx_pii_access_user ON pii_access_logs(user_id);
CREATE INDEX idx_pii_access_entity ON pii_access_logs(entity_type, entity_id);
CREATE INDEX idx_pii_access_timestamp ON pii_access_logs(access_timestamp DESC);
CREATE INDEX idx_pii_access_approved ON pii_access_logs(requires_approval, approved_by);

-- Indexes for export logs
CREATE INDEX idx_data_export_user ON data_export_logs(user_id);
CREATE INDEX idx_data_export_status ON data_export_logs(status);
CREATE INDEX idx_data_export_created_at ON data_export_logs(created_at DESC);
CREATE INDEX idx_data_export_expiration ON data_export_logs(expiration_date);

-- Trigger for security_events updated_at
CREATE TRIGGER update_security_events_updated_at
    BEFORE UPDATE ON security_events
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to log audit events (called from application)
CREATE OR REPLACE FUNCTION log_audit_event(
    p_user_id VARCHAR,
    p_action VARCHAR,
    p_entity_type VARCHAR,
    p_entity_id VARCHAR,
    p_old_values JSONB DEFAULT NULL,
    p_new_values JSONB DEFAULT NULL,
    p_ip_address INET DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_log_id UUID;
    v_contains_pii BOOLEAN;
    v_changed_fields TEXT[];
BEGIN
    -- Determine if data contains PII
    v_contains_pii := (
        p_old_values ? 'email' OR p_old_values ? 'phone' OR p_old_values ? 'ssn' OR
        p_new_values ? 'email' OR p_new_values ? 'phone' OR p_new_values ? 'ssn'
    );
    
    -- Calculate changed fields
    IF p_old_values IS NOT NULL AND p_new_values IS NOT NULL THEN
        SELECT array_agg(key)
        INTO v_changed_fields
        FROM (
            SELECT key FROM jsonb_object_keys(p_new_values) key
            WHERE p_new_values->key != p_old_values->key
        ) changes;
    END IF;
    
    -- Insert audit log
    INSERT INTO audit_logs (
        user_id, action, entity_type, entity_id,
        old_values, new_values, changed_fields,
        ip_address, contains_pii
    )
    VALUES (
        p_user_id, p_action, p_entity_type, p_entity_id,
        p_old_values, p_new_values, v_changed_fields,
        p_ip_address, v_contains_pii
    )
    RETURNING log_id INTO v_log_id;
    
    RETURN v_log_id;
END;
$$ LANGUAGE plpgsql;

-- Function to detect suspicious patterns (run periodically)
CREATE OR REPLACE FUNCTION detect_suspicious_activity()
RETURNS INTEGER AS $$
DECLARE
    v_detected_count INTEGER := 0;
BEGIN
    -- Detect multiple failed logins
    INSERT INTO security_events (
        event_type, severity, user_id, ip_address,
        description, event_data, detected_by
    )
    SELECT 
        'multiple_failed_logins',
        'high',
        user_id,
        ip_address,
        'Multiple failed login attempts detected: ' || COUNT(*) || ' attempts',
        jsonb_build_object('attempt_count', COUNT(*), 'time_window', '15 minutes'),
        'system'
    FROM audit_logs
    WHERE action = 'login'
      AND was_blocked = TRUE
      AND timestamp >= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
    GROUP BY user_id, ip_address
    HAVING COUNT(*) >= 5
    ON CONFLICT DO NOTHING;
    
    GET DIAGNOSTICS v_detected_count = ROW_COUNT;
    
    -- Detect unusual data export volumes
    INSERT INTO security_events (
        event_type, severity, user_id, ip_address,
        description, event_data, detected_by
    )
    SELECT 
        'excessive_data_export',
        'medium',
        user_id,
        NULL,
        'Unusual volume of data exports: ' || SUM(entity_count) || ' records',
        jsonb_build_object('total_records', SUM(entity_count)),
        'system'
    FROM data_export_logs
    WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '1 hour'
    GROUP BY user_id
    HAVING SUM(entity_count) >= 10000
    ON CONFLICT DO NOTHING;
    
    RETURN v_detected_count;
END;
$$ LANGUAGE plpgsql;

-- Materialized view for audit dashboard
CREATE MATERIALIZED VIEW audit_summary AS
SELECT 
    DATE_TRUNC('hour', timestamp) AS hour,
    user_id,
    entity_type,
    action,
    COUNT(*) AS action_count,
    COUNT(*) FILTER (WHERE contains_pii = TRUE) AS pii_access_count,
    COUNT(*) FILTER (WHERE security_level = 'high' OR security_level = 'critical') AS high_security_count,
    AVG(response_time_ms) AS avg_response_time
FROM audit_logs
WHERE timestamp >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY DATE_TRUNC('hour', timestamp), user_id, entity_type, action;

CREATE INDEX idx_audit_summary_hour ON audit_summary(hour DESC);
CREATE INDEX idx_audit_summary_user ON audit_summary(user_id);

-- Comments
COMMENT ON TABLE audit_logs IS 'Comprehensive audit trail for all system actions';
COMMENT ON TABLE security_events IS 'Security incidents and suspicious activity tracking';
COMMENT ON TABLE pii_access_logs IS 'Specialized logging for PII access (GDPR/CCPA compliance)';
COMMENT ON TABLE data_export_logs IS 'Track all data exports for security and compliance';
COMMENT ON FUNCTION log_audit_event IS 'Helper function to create audit log entries from application code';
COMMENT ON FUNCTION detect_suspicious_activity IS 'Automated detection of security threats';
