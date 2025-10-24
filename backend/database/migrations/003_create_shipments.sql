-- ============================================================================
-- Migration: 003_create_shipments
-- Description: Create shipments and tracking events tables for logistics tracking
-- ============================================================================

CREATE TABLE IF NOT EXISTS shipments (
    id SERIAL PRIMARY KEY,
    shipment_number VARCHAR(50) UNIQUE NOT NULL,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    
    -- 3PL Partner information
    carrier_name VARCHAR(100) NOT NULL, -- FedEx, UPS, DHL, etc.
    carrier_service VARCHAR(100), -- Ground, Express, Priority, etc.
    tracking_number VARCHAR(100) UNIQUE NOT NULL,
    
    -- Shipment details
    shipment_date TIMESTAMP,
    estimated_delivery_date DATE,
    actual_delivery_date TIMESTAMP,
    
    -- Status
    status VARCHAR(50) DEFAULT 'preparing' CHECK (status IN (
        'preparing', 'picked_up', 'in_transit', 'out_for_delivery',
        'delivered', 'failed_delivery', 'returned', 'cancelled', 'exception'
    )),
    
    -- Address (copied from order but can be modified)
    origin_address_line1 VARCHAR(255),
    origin_city VARCHAR(100),
    origin_state VARCHAR(100),
    origin_postal_code VARCHAR(20),
    origin_country VARCHAR(100) DEFAULT 'USA',
    
    destination_address_line1 VARCHAR(255) NOT NULL,
    destination_address_line2 VARCHAR(255),
    destination_city VARCHAR(100) NOT NULL,
    destination_state VARCHAR(100) NOT NULL,
    destination_postal_code VARCHAR(20) NOT NULL,
    destination_country VARCHAR(100) DEFAULT 'USA',
    
    -- Package information
    number_of_packages INTEGER DEFAULT 1,
    total_weight_kg DECIMAL(8, 2),
    dimensions_cm VARCHAR(50), -- e.g., "30x20x15"
    
    -- Cost information
    shipping_cost DECIMAL(10, 2),
    insurance_cost DECIMAL(10, 2) DEFAULT 0,
    additional_charges DECIMAL(10, 2) DEFAULT 0,
    total_cost DECIMAL(10, 2),
    
    -- Special handling
    signature_required BOOLEAN DEFAULT FALSE,
    is_fragile BOOLEAN DEFAULT FALSE,
    is_hazmat BOOLEAN DEFAULT FALSE,
    special_instructions TEXT,
    
    -- Delivery information
    delivered_to VARCHAR(255), -- Person who received
    delivery_signature_url VARCHAR(500), -- URL to signature image
    delivery_photo_url VARCHAR(500), -- Proof of delivery
    
    -- Exception handling
    exception_type VARCHAR(100), -- weather_delay, address_issue, customs_delay, etc.
    exception_description TEXT,
    exception_resolved BOOLEAN DEFAULT FALSE,
    
    -- LLM-powered fields
    delay_prediction JSONB, -- LLM analysis of potential delays
    route_optimization JSONB, -- Suggested optimizations
    anomaly_score DECIMAL(3, 2), -- 0.00 to 1.00, calculated by LLM
    
    -- Audit fields
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS shipment_tracking_events (
    id SERIAL PRIMARY KEY,
    shipment_id INTEGER NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
    
    -- Event details
    event_timestamp TIMESTAMP NOT NULL,
    event_code VARCHAR(50), -- Carrier-specific event code
    event_description TEXT NOT NULL,
    event_location VARCHAR(255),
    
    -- Geographic data
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    
    -- Status at this event
    status_at_event VARCHAR(50),
    
    -- Raw data from carrier API
    raw_event_data JSONB,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shipment_documents (
    id SERIAL PRIMARY KEY,
    shipment_id INTEGER NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
    
    document_type VARCHAR(50) NOT NULL, -- label, invoice, packing_slip, customs, etc.
    document_url VARCHAR(500),
    document_data BYTEA, -- Store PDF/image data
    mime_type VARCHAR(50),
    file_size_bytes INTEGER,
    
    -- LLM-generated documents
    generated_by_llm BOOLEAN DEFAULT FALSE,
    llm_prompt TEXT, -- Store the prompt used
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100)
);

-- Indexes for shipments
CREATE INDEX idx_shipments_order_id ON shipments(order_id);
CREATE INDEX idx_shipments_tracking_number ON shipments(tracking_number);
CREATE INDEX idx_shipments_status ON shipments(status);
CREATE INDEX idx_shipments_carrier ON shipments(carrier_name);
CREATE INDEX idx_shipments_shipment_date ON shipments(shipment_date DESC);
CREATE INDEX idx_shipments_estimated_delivery ON shipments(estimated_delivery_date);
CREATE INDEX idx_shipments_destination_location ON shipments(destination_city, destination_state);

-- Composite index for date range queries with status
CREATE INDEX idx_shipments_date_status ON shipments(shipment_date, status);

-- GIN indexes for JSONB fields
CREATE INDEX idx_shipments_delay_prediction ON shipments USING gin(delay_prediction);
CREATE INDEX idx_shipments_route_optimization ON shipments USING gin(route_optimization);

-- Full-text search for tracking events
CREATE INDEX idx_tracking_events_search ON shipment_tracking_events 
    USING gin(to_tsvector('english', event_description || ' ' || coalesce(event_location, '')));

-- Indexes for tracking events
CREATE INDEX idx_tracking_events_shipment_id ON shipment_tracking_events(shipment_id);
CREATE INDEX idx_tracking_events_timestamp ON shipment_tracking_events(event_timestamp DESC);
CREATE INDEX idx_tracking_events_location ON shipment_tracking_events(city, state);

-- Spatial index for geographic queries
CREATE INDEX idx_tracking_events_location_geo ON shipment_tracking_events(latitude, longitude);

-- Indexes for documents
CREATE INDEX idx_shipment_documents_shipment_id ON shipment_documents(shipment_id);
CREATE INDEX idx_shipment_documents_type ON shipment_documents(document_type);

-- Triggers
CREATE TRIGGER update_shipments_updated_at
    BEFORE UPDATE ON shipments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to update order status when shipment status changes
CREATE OR REPLACE FUNCTION update_order_status_from_shipment()
RETURNS TRIGGER AS $$
BEGIN
    -- Update order status based on shipment status
    IF NEW.status = 'delivered' THEN
        UPDATE orders SET status = 'delivered' WHERE id = NEW.order_id;
    ELSIF NEW.status = 'in_transit' AND OLD.status != 'in_transit' THEN
        UPDATE orders SET status = 'in_transit' WHERE id = NEW.order_id;
    ELSIF NEW.status = 'exception' THEN
        UPDATE orders SET status = 'on_hold' WHERE id = NEW.order_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_order_status_from_shipment
    AFTER UPDATE OF status ON shipments
    FOR EACH ROW
    EXECUTE FUNCTION update_order_status_from_shipment();

-- Function to calculate total shipment cost
CREATE OR REPLACE FUNCTION calculate_shipment_total_cost()
RETURNS TRIGGER AS $$
BEGIN
    NEW.total_cost := COALESCE(NEW.shipping_cost, 0) + 
                      COALESCE(NEW.insurance_cost, 0) + 
                      COALESCE(NEW.additional_charges, 0);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER calculate_shipment_cost
    BEFORE INSERT OR UPDATE ON shipments
    FOR EACH ROW
    EXECUTE FUNCTION calculate_shipment_total_cost();

-- Comments
COMMENT ON TABLE shipments IS 'Shipment tracking and logistics information';
COMMENT ON TABLE shipment_tracking_events IS 'Individual tracking events from carriers';
COMMENT ON TABLE shipment_documents IS 'Shipping labels, invoices, and other documents';
COMMENT ON COLUMN shipments.anomaly_score IS 'LLM-calculated probability of delivery issues (0-1)';
COMMENT ON COLUMN shipments.delay_prediction IS 'LLM analysis predicting potential delays';
