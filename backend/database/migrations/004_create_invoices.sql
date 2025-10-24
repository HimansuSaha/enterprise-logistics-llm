-- ============================================================================
-- Migration: 004_create_invoices
-- Description: Create invoices and invoice_items tables for billing
-- ============================================================================

CREATE TABLE IF NOT EXISTS invoices (
    id SERIAL PRIMARY KEY,
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    
    -- Invoice dates
    invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    paid_date DATE,
    
    -- Status
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN (
        'draft', 'sent', 'viewed', 'partial_paid', 'paid', 
        'overdue', 'cancelled', 'refunded'
    )),
    
    -- Financial details
    subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0,
    tax_rate DECIMAL(5, 4) DEFAULT 0.0000, -- e.g., 0.0825 for 8.25%
    tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
    shipping_cost DECIMAL(10, 2) DEFAULT 0,
    discount_amount DECIMAL(10, 2) DEFAULT 0,
    total_amount DECIMAL(12, 2) NOT NULL,
    amount_paid DECIMAL(12, 2) DEFAULT 0,
    amount_due DECIMAL(12, 2) NOT NULL,
    
    -- Payment information
    payment_method VARCHAR(50), -- credit_card, wire_transfer, check, etc.
    payment_reference VARCHAR(100),
    payment_notes TEXT,
    
    -- Additional information
    terms_and_conditions TEXT,
    notes TEXT,
    
    -- Document generation
    pdf_url VARCHAR(500),
    pdf_generated_at TIMESTAMP,
    
    -- LLM-generated fields
    llm_generated_summary TEXT, -- AI-generated invoice summary
    llm_generated_at TIMESTAMP,
    payment_reminder_sent BOOLEAN DEFAULT FALSE,
    reminder_count INTEGER DEFAULT 0,
    
    -- Audit fields
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100),
    updated_by VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS invoice_items (
    id SERIAL PRIMARY KEY,
    invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    
    -- Item details
    description TEXT NOT NULL,
    quantity DECIMAL(10, 2) NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10, 2) NOT NULL CHECK (unit_price >= 0),
    line_total DECIMAL(12, 2) NOT NULL,
    
    -- Item type
    item_type VARCHAR(50) DEFAULT 'product', -- product, shipping, tax, discount, fee
    sku VARCHAR(100),
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS invoice_payments (
    id SERIAL PRIMARY KEY,
    invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
    
    -- Payment details
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount DECIMAL(12, 2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(50) NOT NULL,
    
    -- Transaction information
    transaction_id VARCHAR(100),
    reference_number VARCHAR(100),
    processor VARCHAR(50), -- stripe, paypal, bank, etc.
    
    -- Status
    status VARCHAR(50) DEFAULT 'completed' CHECK (status IN (
        'pending', 'completed', 'failed', 'refunded'
    )),
    
    notes TEXT,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(100)
);

-- Indexes for invoices
CREATE INDEX idx_invoices_invoice_number ON invoices(invoice_number);
CREATE INDEX idx_invoices_order_id ON invoices(order_id);
CREATE INDEX idx_invoices_customer_id ON invoices(customer_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_invoice_date ON invoices(invoice_date DESC);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_invoices_created_at ON invoices(created_at DESC);

-- Composite indexes for common queries
CREATE INDEX idx_invoices_customer_status ON invoices(customer_id, status);
CREATE INDEX idx_invoices_status_due_date ON invoices(status, due_date);

-- Full-text search for invoice items
CREATE INDEX idx_invoices_search ON invoices USING gin(to_tsvector('english',
    coalesce(invoice_number, '') || ' ' ||
    coalesce(notes, '') || ' ' ||
    coalesce(llm_generated_summary, '')
));

-- Indexes for invoice_items
CREATE INDEX idx_invoice_items_invoice_id ON invoice_items(invoice_id);
CREATE INDEX idx_invoice_items_sku ON invoice_items(sku);

-- Indexes for payments
CREATE INDEX idx_invoice_payments_invoice_id ON invoice_payments(invoice_id);
CREATE INDEX idx_invoice_payments_date ON invoice_payments(payment_date DESC);
CREATE INDEX idx_invoice_payments_status ON invoice_payments(status);

-- Triggers
CREATE TRIGGER update_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate invoice totals
CREATE OR REPLACE FUNCTION calculate_invoice_totals()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE invoices
    SET subtotal = (
        SELECT COALESCE(SUM(line_total), 0)
        FROM invoice_items
        WHERE invoice_id = NEW.invoice_id AND item_type = 'product'
    )
    WHERE id = NEW.invoice_id;
    
    -- Calculate tax amount
    UPDATE invoices
    SET tax_amount = ROUND(subtotal * tax_rate, 2)
    WHERE id = NEW.invoice_id;
    
    -- Calculate total amount
    UPDATE invoices
    SET total_amount = subtotal + tax_amount + shipping_cost - discount_amount
    WHERE id = NEW.invoice_id;
    
    -- Calculate amount due
    UPDATE invoices
    SET amount_due = total_amount - amount_paid
    WHERE id = NEW.invoice_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER recalculate_invoice_totals
    AFTER INSERT OR UPDATE OR DELETE ON invoice_items
    FOR EACH ROW
    EXECUTE FUNCTION calculate_invoice_totals();

-- Function to update invoice when payment is received
CREATE OR REPLACE FUNCTION update_invoice_on_payment()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'completed' THEN
        -- Update amount paid
        UPDATE invoices
        SET amount_paid = amount_paid + NEW.amount,
            amount_due = amount_due - NEW.amount
        WHERE id = NEW.invoice_id;
        
        -- Update invoice status if fully paid
        UPDATE invoices
        SET status = 'paid',
            paid_date = NEW.payment_date
        WHERE id = NEW.invoice_id AND amount_due <= 0.01; -- Account for rounding
        
        -- Update to partial_paid if partially paid
        UPDATE invoices
        SET status = 'partial_paid'
        WHERE id = NEW.invoice_id 
          AND amount_paid > 0 
          AND amount_due > 0.01
          AND status != 'paid';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_invoice_payment_status
    AFTER INSERT OR UPDATE ON invoice_payments
    FOR EACH ROW
    EXECUTE FUNCTION update_invoice_on_payment();

-- Function to check for overdue invoices (run daily via cron)
CREATE OR REPLACE FUNCTION mark_overdue_invoices()
RETURNS INTEGER AS $$
DECLARE
    updated_count INTEGER;
BEGIN
    UPDATE invoices
    SET status = 'overdue'
    WHERE status IN ('sent', 'viewed', 'partial_paid')
      AND due_date < CURRENT_DATE
      AND amount_due > 0;
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    RETURN updated_count;
END;
$$ LANGUAGE plpgsql;

-- View for invoice aging report (useful for LLM queries)
CREATE OR REPLACE VIEW invoice_aging AS
SELECT 
    i.id,
    i.invoice_number,
    i.customer_id,
    c.company_name,
    c.email,
    i.invoice_date,
    i.due_date,
    i.total_amount,
    i.amount_due,
    i.status,
    CURRENT_DATE - i.due_date AS days_overdue,
    CASE 
        WHEN i.status = 'paid' THEN 'Paid'
        WHEN CURRENT_DATE <= i.due_date THEN 'Current'
        WHEN CURRENT_DATE - i.due_date BETWEEN 1 AND 30 THEN '1-30 days'
        WHEN CURRENT_DATE - i.due_date BETWEEN 31 AND 60 THEN '31-60 days'
        WHEN CURRENT_DATE - i.due_date BETWEEN 61 AND 90 THEN '61-90 days'
        ELSE 'Over 90 days'
    END AS aging_bucket
FROM invoices i
JOIN customers c ON i.customer_id = c.id
WHERE i.status != 'cancelled';

-- Comments
COMMENT ON TABLE invoices IS 'Customer invoices for billing and payment tracking';
COMMENT ON TABLE invoice_items IS 'Line items on invoices';
COMMENT ON TABLE invoice_payments IS 'Payment transactions against invoices';
COMMENT ON COLUMN invoices.llm_generated_summary IS 'AI-generated summary of invoice for customer communication';
COMMENT ON VIEW invoice_aging IS 'Aging report for accounts receivable analysis';
