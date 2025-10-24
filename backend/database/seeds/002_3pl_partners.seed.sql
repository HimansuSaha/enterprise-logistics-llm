-- ============================================================================
-- Seed Data: 3PL Logistics Partners
-- Description: Sample third-party logistics partners and their rates
-- ============================================================================

-- Insert logistics partners
INSERT INTO logistics_partners (
    partner_code, partner_name, contact_person, email, phone, website,
    api_enabled, api_endpoint, api_type,
    services_offered, coverage_countries,
    average_delivery_days, on_time_delivery_rate, customer_satisfaction_score,
    base_rate_per_kg, base_rate_per_km, fuel_surcharge_rate,
    status, preferred_partner,
    contract_start_date, contract_end_date
)
VALUES
    ('FedEx', 'FedEx Express', 'Tom Anderson', 'partnerships@fedex.com', '+1-800-463-3339', 'https://www.fedex.com',
     TRUE, 'https://apis.fedex.com/ship/v1', 'rest',
     ARRAY['ground', 'express', 'overnight', 'international', 'freight']::TEXT[],
     ARRAY['USA', 'Canada', 'Mexico', 'UK', 'Germany', 'France', 'China', 'Japan']::TEXT[],
     2.5, 94.5, 4.3,
     1.50, 0.15, 0.0850,
     'active', TRUE,
     '2024-01-01', '2026-12-31'),
    
    ('UPS', 'United Parcel Service', 'Linda Martinez', 'api@ups.com', '+1-800-742-5877', 'https://www.ups.com',
     TRUE, 'https://onlinetools.ups.com/api', 'rest',
     ARRAY['ground', 'express', '2day', 'nextday', 'international', 'freight']::TEXT[],
     ARRAY['USA', 'Canada', 'Mexico', 'UK', 'Germany', 'Australia', 'Brazil']::TEXT[],
     2.8, 93.2, 4.2,
     1.45, 0.14, 0.0825,
     'active', TRUE,
     '2024-01-01', '2026-12-31'),
    
    ('DHL', 'DHL Express', 'Hans Mueller', 'integration@dhl.com', '+1-800-225-5345', 'https://www.dhl.com',
     TRUE, 'https://api.dhl.com/mydhlapi', 'rest',
     ARRAY['express', 'international', 'freight', 'ecommerce']::TEXT[],
     ARRAY['USA', 'Canada', 'UK', 'Germany', 'France', 'China', 'India', 'UAE']::TEXT[],
     3.2, 91.8, 4.1,
     1.60, 0.16, 0.0900,
     'active', FALSE,
     '2024-06-01', '2026-05-31'),
    
    ('USPS', 'United States Postal Service', 'Mary Johnson', 'bizdev@usps.com', '+1-800-275-8777', 'https://www.usps.com',
     TRUE, 'https://secure.shippingapis.com/ShippingAPI.dll', 'rest',
     ARRAY['first_class', 'priority', 'express', 'media_mail']::TEXT[],
     ARRAY['USA']::TEXT[],
     3.5, 89.5, 3.9,
     1.20, 0.12, 0.0750,
     'active', FALSE,
     '2024-01-01', '2025-12-31'),
    
    ('AmazonLog', 'Amazon Logistics', 'Jeff Williams', 'logistics-api@amazon.com', '+1-888-280-4331', 'https://logistics.amazon.com',
     TRUE, 'https://sellingpartnerapi-na.amazon.com', 'rest',
     ARRAY['standard', 'express', 'same_day']::TEXT[],
     ARRAY['USA', 'Canada', 'UK', 'Germany', 'France', 'Japan']::TEXT[],
     2.0, 95.0, 4.4,
     1.35, 0.13, 0.0800,
     'active', FALSE,
     '2024-01-01', '2025-12-31'),
    
    ('OnTrac', 'OnTrac', 'Carlos Rivera', 'support@ontrac.com', '+1-800-334-5000', 'https://www.ontrac.com',
     FALSE, NULL, NULL,
     ARRAY['ground', 'express']::TEXT[],
     ARRAY['USA']::TEXT[],
     3.0, 90.0, 3.8,
     1.25, 0.11, 0.0775,
     'active', FALSE,
     '2024-03-01', '2025-02-28');

-- Update sequence
SELECT setval('logistics_partners_id_seq', (SELECT MAX(id) FROM logistics_partners));

-- Insert shipping rates for FedEx
INSERT INTO shipping_rates (
    partner_id, service_name, service_code,
    origin_country, origin_zone, destination_country, destination_zone,
    min_weight_kg, max_weight_kg,
    base_rate, rate_per_kg, rate_per_km,
    residential_surcharge, signature_fee, insurance_rate,
    estimated_days_min, estimated_days_max,
    effective_date, expiration_date, is_active
)
SELECT 
    lp.id,
    service_name,
    service_code,
    'USA', 'ALL', 'USA', 'ALL',
    min_weight, max_weight,
    base_rate, rate_per_kg, rate_per_km,
    residential_surcharge, signature_fee, insurance_rate,
    estimated_days_min, estimated_days_max,
    '2024-01-01'::DATE, '2025-12-31'::DATE, TRUE
FROM logistics_partners lp
CROSS JOIN LATERAL (VALUES
    ('Ground', 'FEDEX_GROUND', 0.0, 30.0, 8.99, 1.50, 0.15, 4.50, 3.00, 0.0150, 3, 5),
    ('Express Saver', 'FEDEX_EXPRESS_SAVER', 0.0, 30.0, 12.99, 2.00, 0.18, 4.50, 3.00, 0.0150, 2, 3),
    ('2Day', 'FEDEX_2_DAY', 0.0, 30.0, 18.99, 2.50, 0.20, 4.50, 3.00, 0.0150, 2, 2),
    ('Overnight', 'FEDEX_OVERNIGHT', 0.0, 30.0, 29.99, 3.50, 0.25, 4.50, 3.00, 0.0150, 1, 1),
    ('Freight', 'FEDEX_FREIGHT', 30.0, 1000.0, 149.99, 0.90, 0.10, 10.00, 5.00, 0.0100, 3, 7)
) AS rates(service_name, service_code, min_weight, max_weight, base_rate, rate_per_kg, 
           rate_per_km, residential_surcharge, signature_fee, insurance_rate, 
           estimated_days_min, estimated_days_max)
WHERE lp.partner_code = 'FedEx';

-- Insert shipping rates for UPS
INSERT INTO shipping_rates (
    partner_id, service_name, service_code,
    origin_country, origin_zone, destination_country, destination_zone,
    min_weight_kg, max_weight_kg,
    base_rate, rate_per_kg, rate_per_km,
    residential_surcharge, signature_fee, insurance_rate,
    estimated_days_min, estimated_days_max,
    effective_date, expiration_date, is_active
)
SELECT 
    lp.id,
    service_name,
    service_code,
    'USA', 'ALL', 'USA', 'ALL',
    min_weight, max_weight,
    base_rate, rate_per_kg, rate_per_km,
    residential_surcharge, signature_fee, insurance_rate,
    estimated_days_min, estimated_days_max,
    '2024-01-01'::DATE, '2025-12-31'::DATE, TRUE
FROM logistics_partners lp
CROSS JOIN LATERAL (VALUES
    ('Ground', 'UPS_GROUND', 0.0, 30.0, 8.49, 1.45, 0.14, 4.25, 3.50, 0.0145, 3, 5),
    ('3 Day Select', 'UPS_3_DAY', 0.0, 30.0, 15.99, 2.20, 0.17, 4.25, 3.50, 0.0145, 3, 3),
    ('2nd Day Air', 'UPS_2ND_DAY', 0.0, 30.0, 17.99, 2.40, 0.19, 4.25, 3.50, 0.0145, 2, 2),
    ('Next Day Air', 'UPS_NEXT_DAY', 0.0, 30.0, 28.99, 3.40, 0.24, 4.25, 3.50, 0.0145, 1, 1),
    ('Freight', 'UPS_FREIGHT', 30.0, 1000.0, 145.99, 0.85, 0.09, 10.00, 5.00, 0.0095, 3, 7)
) AS rates(service_name, service_code, min_weight, max_weight, base_rate, rate_per_kg, 
           rate_per_km, residential_surcharge, signature_fee, insurance_rate, 
           estimated_days_min, estimated_days_max)
WHERE lp.partner_code = 'UPS';

-- Insert shipping rates for DHL
INSERT INTO shipping_rates (
    partner_id, service_name, service_code,
    origin_country, origin_zone, destination_country, destination_zone,
    min_weight_kg, max_weight_kg,
    base_rate, rate_per_kg, rate_per_km,
    residential_surcharge, signature_fee, insurance_rate,
    estimated_days_min, estimated_days_max,
    effective_date, expiration_date, is_active
)
SELECT 
    lp.id,
    service_name,
    service_code,
    'USA', 'ALL', 'USA', 'ALL',
    min_weight, max_weight,
    base_rate, rate_per_kg, rate_per_km,
    residential_surcharge, signature_fee, insurance_rate,
    estimated_days_min, estimated_days_max,
    '2024-06-01'::DATE, '2026-05-31'::DATE, TRUE
FROM logistics_partners lp
CROSS JOIN LATERAL (VALUES
    ('Express Domestic', 'DHL_EXPRESS_DOM', 0.0, 30.0, 19.99, 2.60, 0.18, 5.00, 3.00, 0.0160, 2, 3),
    ('Express Worldwide', 'DHL_EXPRESS_WW', 0.0, 30.0, 39.99, 4.50, 0.30, 5.00, 3.00, 0.0160, 2, 4),
    ('Economy Select', 'DHL_ECONOMY', 0.0, 30.0, 14.99, 2.00, 0.15, 5.00, 3.00, 0.0160, 4, 6)
) AS rates(service_name, service_code, min_weight, max_weight, base_rate, rate_per_kg, 
           rate_per_km, residential_surcharge, signature_fee, insurance_rate, 
           estimated_days_min, estimated_days_max)
WHERE lp.partner_code = 'DHL';

-- Insert shipping rates for USPS
INSERT INTO shipping_rates (
    partner_id, service_name, service_code,
    origin_country, origin_zone, destination_country, destination_zone,
    min_weight_kg, max_weight_kg,
    base_rate, rate_per_kg, rate_per_km,
    residential_surcharge, signature_fee, insurance_rate,
    estimated_days_min, estimated_days_max,
    effective_date, expiration_date, is_active
)
SELECT 
    lp.id,
    service_name,
    service_code,
    'USA', 'ALL', 'USA', 'ALL',
    min_weight, max_weight,
    base_rate, rate_per_kg, rate_per_km,
    residential_surcharge, signature_fee, insurance_rate,
    estimated_days_min, estimated_days_max,
    '2024-01-01'::DATE, '2025-12-31'::DATE, TRUE
FROM logistics_partners lp
CROSS JOIN LATERAL (VALUES
    ('Priority Mail', 'USPS_PRIORITY', 0.0, 30.0, 7.99, 1.20, 0.12, 0.00, 2.50, 0.0140, 2, 3),
    ('Priority Express', 'USPS_EXPRESS', 0.0, 30.0, 24.99, 2.80, 0.20, 0.00, 2.50, 0.0140, 1, 2),
    ('First Class', 'USPS_FIRST_CLASS', 0.0, 0.5, 3.99, 1.00, 0.10, 0.00, 2.50, 0.0140, 3, 5)
) AS rates(service_name, service_code, min_weight, max_weight, base_rate, rate_per_kg, 
           rate_per_km, residential_surcharge, signature_fee, insurance_rate, 
           estimated_days_min, estimated_days_max)
WHERE lp.partner_code = 'USPS';

-- Update sequences
SELECT setval('shipping_rates_id_seq', (SELECT MAX(id) FROM shipping_rates));

-- Verify the data
SELECT 
    lp.partner_name,
    COUNT(sr.id) AS rate_count,
    lp.on_time_delivery_rate,
    lp.preferred_partner,
    lp.status
FROM logistics_partners lp
LEFT JOIN shipping_rates sr ON lp.id = sr.partner_id AND sr.is_active = TRUE
GROUP BY lp.id, lp.partner_name, lp.on_time_delivery_rate, lp.preferred_partner, lp.status
ORDER BY lp.preferred_partner DESC, lp.partner_name;

COMMENT ON TABLE logistics_partners IS 'Sample 3PL partners loaded for testing';
COMMENT ON TABLE shipping_rates IS 'Sample shipping rates for demonstration';
