-- ============================================================================
-- Seed Data: Customers
-- Description: Sample customer data for testing
-- ============================================================================

INSERT INTO customers (customer_code, company_name, contact_person, email, phone, 
    address_line1, city, state, postal_code, country, tax_id, customer_type, 
    credit_limit, payment_terms, status, preferred_3pl)
VALUES
    ('CUST-001', 'TechCorp Solutions Inc', 'John Smith', 'john.smith@techcorp.com', '+1-555-0101',
     '123 Technology Drive', 'San Francisco', 'CA', '94105', 'USA', 
     '94-1234567', 'enterprise', 50000.00, 30, 'active', 'FedEx'),
    
    ('CUST-002', 'Global Retail Partners', 'Sarah Johnson', 'sarah.j@globalretail.com', '+1-555-0102',
     '456 Commerce Boulevard', 'New York', 'NY', '10001', 'USA',
     '95-7654321', 'enterprise', 75000.00, 45, 'active', 'UPS'),
    
    ('CUST-003', 'MediSupply Healthcare', 'Dr. Michael Chen', 'm.chen@medisupply.com', '+1-555-0103',
     '789 Medical Plaza', 'Chicago', 'IL', '60601', 'USA',
     '36-9876543', 'premium', 100000.00, 30, 'active', 'DHL'),
    
    ('CUST-004', 'EcoFriendly Products LLC', 'Emma Wilson', 'emma@ecofriendly.com', '+1-555-0104',
     '321 Green Street', 'Portland', 'OR', '97201', 'USA',
     '91-5432109', 'standard', 25000.00, 15, 'active', 'FedEx'),
    
    ('CUST-005', 'AutoParts Direct', 'David Martinez', 'd.martinez@autopartsdirect.com', '+1-555-0105',
     '654 Industrial Way', 'Detroit', 'MI', '48201', 'USA',
     '38-1237890', 'enterprise', 60000.00, 30, 'active', 'UPS'),
    
    ('CUST-006', 'Fashion Forward Boutique', 'Lisa Anderson', 'lisa@fashionforward.com', '+1-555-0106',
     '987 Style Avenue', 'Los Angeles', 'CA', '90001', 'USA',
     '95-3456789', 'standard', 20000.00, 15, 'active', 'USPS'),
    
    ('CUST-007', 'BuildMart Construction', 'Robert Taylor', 'r.taylor@buildmart.com', '+1-555-0107',
     '147 Builder Lane', 'Houston', 'TX', '77001', 'USA',
     '74-9876543', 'enterprise', 80000.00, 60, 'active', 'FedEx'),
    
    ('CUST-008', 'FoodService International', 'Maria Garcia', 'maria.g@foodservice.com', '+1-555-0108',
     '258 Culinary Drive', 'Miami', 'FL', '33101', 'USA',
     '59-8765432', 'premium', 90000.00, 30, 'active', 'DHL'),
    
    ('CUST-009', 'SmartHome Electronics', 'James Brown', 'j.brown@smarthome.com', '+1-555-0109',
     '369 Innovation Road', 'Seattle', 'WA', '98101', 'USA',
     '91-2345678', 'enterprise', 70000.00, 45, 'active', 'UPS'),
    
    ('CUST-010', 'Garden & Outdoor Supply', 'Jennifer Lee', 'jennifer@gardenoutdoor.com', '+1-555-0110',
     '741 Nature Path', 'Denver', 'CO', '80201', 'USA',
     '84-7654321', 'standard', 30000.00, 30, 'active', 'FedEx'),
    
    ('CUST-011', 'BookWorld Publishing', 'Christopher White', 'c.white@bookworld.com', '+1-555-0111',
     '852 Literary Lane', 'Boston', 'MA', '02101', 'USA',
     '04-3456789', 'standard', 35000.00, 30, 'active', 'USPS'),
    
    ('CUST-012', 'SportGear Pro', 'Amanda Rodriguez', 'amanda@sportgearpro.com', '+1-555-0112',
     '963 Athletic Avenue', 'Phoenix', 'AZ', '85001', 'USA',
     '86-6543210', 'enterprise', 55000.00, 30, 'active', 'FedEx'),
    
    ('CUST-013', 'PetCare Essentials', 'Daniel Kim', 'd.kim@petcare.com', '+1-555-0113',
     '159 Animal Way', 'San Diego', 'CA', '92101', 'USA',
     '95-9876543', 'standard', 28000.00, 15, 'active', 'UPS'),
    
    ('CUST-014', 'OfficeMax Supplies', 'Nancy Thompson', 'nancy@officemax.com', '+1-555-0114',
     '357 Business Park', 'Atlanta', 'GA', '30301', 'USA',
     '58-4567890', 'enterprise', 65000.00, 45, 'active', 'FedEx'),
    
    ('CUST-015', 'Beauty & Wellness Co', 'Kevin Patel', 'kevin@beautywellness.com', '+1-555-0115',
     '753 Spa Boulevard', 'Las Vegas', 'NV', '89101', 'USA',
     '88-7890123', 'premium', 45000.00, 30, 'active', 'DHL');

-- Update the sequence to continue from the last ID
SELECT setval('customers_id_seq', (SELECT MAX(id) FROM customers));

-- Verify the data
SELECT 
    customer_code, 
    company_name, 
    city, 
    state, 
    credit_limit, 
    status,
    preferred_3pl
FROM customers 
ORDER BY customer_code;

COMMENT ON TABLE customers IS 'Sample customer data loaded for testing and demonstration';
