// Shipment Service - 3PL integration and tracking
const db = require('../config/database');
const llmService = require('./llm.service');
const { metrics } = require('../utils/monitoring/metrics');
const winston = require('winston');
const axios = require('axios');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    transports: [new winston.transports.Console()]
});

class ShipmentService {
    /**
     * Create shipment for order
     */
    async createShipment(shipmentData, userId) {
        const {
            orderId,
            partnerId,
            serviceType = 'standard',
            insuranceValue,
            specialInstructions
        } = shipmentData;

        try {
            return await db.transaction(async (client) => {
                // Get order details
                const orderResult = await client.query(`
                    SELECT o.*, c.company_name, c.email, c.phone
                    FROM orders o
                    JOIN customers c ON o.customer_id = c.id
                    WHERE o.id = $1
                `, [orderId]);

                if (orderResult.rows.length === 0) {
                    throw new Error('Order not found');
                }

                const order = orderResult.rows[0];

                // Get order items for weight calculation
                const itemsResult = await client.query(`
                    SELECT * FROM order_items WHERE order_id = $1
                `, [orderId]);

                const totalWeight = itemsResult.rows.reduce((sum, item) =>
                    sum + ((item.weight_kg || 1) * item.quantity), 0
                );

                // Get 3PL partner info
                const partnerResult = await client.query(`
                    SELECT * FROM logistics_partners WHERE id = $1
                `, [partnerId]);

                if (partnerResult.rows.length === 0) {
                    throw new Error('3PL partner not found');
                }

                const partner = partnerResult.rows[0];

                // Generate tracking number
                const trackingNumber = await this.generateTrackingNumber(partner.carrier_code);

                // Calculate estimated delivery
                const estimatedDeliveryDate = this.calculateEstimatedDelivery(
                    serviceType,
                    order.shipping_state
                );

                // Get shipping cost from partner rates
                const shippingCost = await this.getShippingRate(
                    client,
                    partnerId,
                    order.shipping_state,
                    totalWeight,
                    serviceType
                );

                // Create shipment
                const shipmentResult = await client.query(`
                    INSERT INTO shipments (
                        order_id, partner_id, tracking_number,
                        carrier, service_type, status,
                        shipping_label_url, estimated_delivery_date,
                        actual_weight_kg, shipping_cost,
                        insurance_value, special_instructions,
                        pickup_address, delivery_address,
                        created_by
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15
                    ) RETURNING *
                `, [
                    orderId,
                    partnerId,
                    trackingNumber,
                    partner.carrier_code,
                    serviceType,
                    'label_created',
                    `https://labels.example.com/${trackingNumber}.pdf`,
                    estimatedDeliveryDate,
                    totalWeight,
                    shippingCost,
                    insuranceValue,
                    specialInstructions,
                    'Warehouse, 123 Main St, City, ST 12345',
                    `${order.shipping_address_line1}, ${order.shipping_city}, ${order.shipping_state} ${order.shipping_postal_code}`,
                    userId
                ]);

                const shipment = shipmentResult.rows[0];

                // Create initial tracking event
                await client.query(`
                    INSERT INTO shipment_tracking_events (
                        shipment_id, event_type, status,
                        location, description, event_timestamp
                    ) VALUES ($1, $2, $3, $4, $5, NOW())
                `, [
                    shipment.id,
                    'label_created',
                    'Label Created',
                    'Warehouse',
                    'Shipping label created and ready for pickup'
                ]);

                // Update order status
                await client.query(`
                    UPDATE orders SET status = 'confirmed' WHERE id = $1
                `, [orderId]);

                // Update metrics
                metrics.shipmentsCreated.inc({
                    carrier: partner.carrier_code,
                    service_type: serviceType
                });

                logger.info('Shipment created', {
                    shipmentId: shipment.id,
                    trackingNumber,
                    orderId,
                    userId
                });

                return shipment;
            });
        } catch (error) {
            logger.error('Error creating shipment:', error);
            throw error;
        }
    }

    /**
     * Track shipment - Update tracking events
     */
    async updateTracking(shipmentId, eventData, userId) {
        const {
            eventType,
            status,
            location,
            description,
            eventTimestamp,
            latitude,
            longitude
        } = eventData;

        try {
            await db.transaction(async (client) => {
                // Insert tracking event
                await client.query(`
                    INSERT INTO shipment_tracking_events (
                        shipment_id, event_type, status,
                        location, description, event_timestamp,
                        latitude, longitude
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                `, [
                    shipmentId,
                    eventType,
                    status,
                    location,
                    description,
                    eventTimestamp || new Date(),
                    latitude,
                    longitude
                ]);

                // Update shipment status
                let newStatus = 'in_transit';
                if (eventType === 'delivered') {
                    newStatus = 'delivered';
                } else if (eventType === 'exception') {
                    newStatus = 'exception';
                } else if (eventType === 'returned') {
                    newStatus = 'returned';
                }

                const updateResult = await client.query(`
                    UPDATE shipments
                    SET status = $1,
                        current_location = $2,
                        ${eventType === 'delivered' ? 'actual_delivery_date = $6,' : ''}
                        updated_at = NOW(),
                        updated_by = $3
                    WHERE id = $4
                    RETURNING *
                `, eventType === 'delivered'
                    ? [newStatus, location, userId, shipmentId, eventTimestamp || new Date()]
                    : [newStatus, location, userId, shipmentId]
                );

                // If delivered, update order status
                if (eventType === 'delivered') {
                    await client.query(`
                        UPDATE orders
                        SET status = 'delivered'
                        WHERE id = (SELECT order_id FROM shipments WHERE id = $1)
                    `, [shipmentId]);
                }

                logger.info('Tracking updated', { shipmentId, eventType, status });

                return updateResult.rows[0];
            });
        } catch (error) {
            logger.error('Error updating tracking:', error);
            throw error;
        }
    }

    /**
     * Get shipment with tracking history
     */
    async getShipmentById(shipmentId) {
        try {
            const shipmentResult = await db.query(`
                SELECT 
                    s.*,
                    o.order_number,
                    o.customer_id,
                    c.company_name,
                    lp.partner_name,
                    lp.carrier_code
                FROM shipments s
                JOIN orders o ON s.order_id = o.id
                JOIN customers c ON o.customer_id = c.id
                JOIN logistics_partners lp ON s.partner_id = lp.id
                WHERE s.id = $1
            `, [shipmentId]);

            if (shipmentResult.rows.length === 0) {
                return null;
            }

            const shipment = shipmentResult.rows[0];

            // Get tracking events
            const eventsResult = await db.query(`
                SELECT *
                FROM shipment_tracking_events
                WHERE shipment_id = $1
                ORDER BY event_timestamp DESC
            `, [shipmentId]);

            shipment.tracking_events = eventsResult.rows;

            return shipment;
        } catch (error) {
            logger.error('Error fetching shipment:', error);
            throw error;
        }
    }

    /**
     * Detect anomalies using LLM
     */
    async detectAnomalies(shipmentId) {
        try {
            const shipment = await this.getShipmentById(shipmentId);
            
            if (!shipment) {
                throw new Error('Shipment not found');
            }

            // Prepare tracking data for analysis
            const trackingHistory = shipment.tracking_events
                .map(e => `${e.event_timestamp}: ${e.status} - ${e.location} - ${e.description}`)
                .join('\n');

            const prompt = `Analyze this shipment tracking data for anomalies:

Tracking Number: ${shipment.tracking_number}
Carrier: ${shipment.carrier}
Service Type: ${shipment.service_type}
Expected Delivery: ${shipment.estimated_delivery_date}
Current Status: ${shipment.status}

Tracking History:
${trackingHistory}

Identify any:
1. Unexpected delays
2. Location inconsistencies
3. Multiple exception events
4. Unusual scanning patterns
5. Potential delivery issues

Provide a JSON response with:
- hasAnomaly (boolean)
- anomalyType (string)
- severity (low/medium/high)
- description (string)
- recommendation (string)`;

            const llmResponse = await llmService.query({
                prompt,
                feature: 'anomaly_detection',
                maxTokens: 500,
                temperature: 0.3,
                userId: 'system'
            });

            // Parse LLM response
            let analysis;
            try {
                analysis = JSON.parse(llmResponse.content);
            } catch (e) {
                // If not JSON, structure the response
                analysis = {
                    hasAnomaly: llmResponse.content.toLowerCase().includes('anomaly') ||
                               llmResponse.content.toLowerCase().includes('issue'),
                    description: llmResponse.content,
                    severity: 'low',
                    recommendation: 'Monitor shipment status'
                };
            }

            // Store analysis
            if (analysis.hasAnomaly) {
                await db.query(`
                    UPDATE shipments
                    SET anomaly_detected = true,
                        anomaly_type = $1,
                        anomaly_description = $2,
                        llm_analysis = $3
                    WHERE id = $4
                `, [
                    analysis.anomalyType || 'general',
                    analysis.description,
                    JSON.stringify(analysis),
                    shipmentId
                ]);

                logger.warn('Anomaly detected', {
                    shipmentId,
                    anomalyType: analysis.anomalyType,
                    severity: analysis.severity
                });
            }

            return analysis;
        } catch (error) {
            logger.error('Error detecting anomalies:', error);
            throw error;
        }
    }

    /**
     * Get optimal carrier recommendation using LLM
     */
    async getCarrierRecommendation(orderData) {
        try {
            const {
                destinationState,
                totalWeight,
                deliveryDateRequired,
                itemValue,
                isFragile
            } = orderData;

            // Get available carriers with rates
            const carriersResult = await db.query(`
                SELECT 
                    lp.id,
                    lp.partner_name,
                    lp.carrier_code,
                    lp.service_level,
                    sr.base_rate,
                    sr.per_kg_rate,
                    sr.delivery_days_min,
                    sr.delivery_days_max,
                    lp.average_delivery_time_days,
                    lp.on_time_delivery_rate,
                    lp.damage_rate
                FROM logistics_partners lp
                JOIN shipping_rates sr ON lp.id = sr.partner_id
                WHERE lp.is_active = true
                  AND sr.destination_zone = (
                      SELECT zone_code FROM shipping_zones 
                      WHERE state_code = $1 LIMIT 1
                  )
                ORDER BY sr.base_rate
            `, [destinationState]);

            const carriers = carriersResult.rows.map(c => {
                const totalCost = c.base_rate + (totalWeight * c.per_kg_rate);
                return {
                    ...c,
                    estimated_cost: totalCost.toFixed(2)
                };
            });

            const prompt = `Recommend the best carrier for this shipment:

Destination: ${destinationState}
Weight: ${totalWeight} kg
Required Delivery Date: ${deliveryDateRequired || 'Standard'}
Item Value: $${itemValue}
Fragile: ${isFragile ? 'Yes' : 'No'}

Available Carriers:
${JSON.stringify(carriers, null, 2)}

Consider:
1. Cost effectiveness
2. Delivery time reliability
3. Historical performance (on-time rate, damage rate)
4. Service level match for requirements

Provide recommendation in JSON format:
{
    "recommendedCarrierId": <id>,
    "reason": "<explanation>",
    "alternativeOptions": [<carrier_ids>],
    "estimatedCost": <number>,
    "estimatedDeliveryDays": <number>
}`;

            const llmResponse = await llmService.query({
                prompt,
                feature: 'route_optimization',
                maxTokens: 400,
                temperature: 0.2,
                userId: 'system'
            });

            const recommendation = JSON.parse(llmResponse.content);

            logger.info('Carrier recommendation generated', {
                destinationState,
                recommendedCarrier: recommendation.recommendedCarrierId
            });

            return recommendation;
        } catch (error) {
            logger.error('Error getting carrier recommendation:', error);
            throw error;
        }
    }

    /**
     * List shipments with filters
     */
    async listShipments(filters = {}) {
        const {
            orderId,
            status,
            carrier,
            fromDate,
            toDate,
            limit = 50,
            offset = 0
        } = filters;

        let conditions = [];
        let params = [];
        let paramCount = 1;

        if (orderId) {
            conditions.push(`s.order_id = $${paramCount++}`);
            params.push(orderId);
        }

        if (status) {
            conditions.push(`s.status = $${paramCount++}`);
            params.push(status);
        }

        if (carrier) {
            conditions.push(`s.carrier = $${paramCount++}`);
            params.push(carrier);
        }

        if (fromDate) {
            conditions.push(`s.created_at >= $${paramCount++}`);
            params.push(fromDate);
        }

        if (toDate) {
            conditions.push(`s.created_at <= $${paramCount++}`);
            params.push(toDate);
        }

        const whereClause = conditions.length > 0
            ? 'WHERE ' + conditions.join(' AND ')
            : '';

        params.push(limit, offset);

        try {
            const result = await db.query(`
                SELECT 
                    s.*,
                    o.order_number,
                    c.company_name,
                    lp.partner_name
                FROM shipments s
                JOIN orders o ON s.order_id = o.id
                JOIN customers c ON o.customer_id = c.id
                JOIN logistics_partners lp ON s.partner_id = lp.id
                ${whereClause}
                ORDER BY s.created_at DESC
                LIMIT $${paramCount} OFFSET $${paramCount + 1}
            `, params);

            return result.rows;
        } catch (error) {
            logger.error('Error listing shipments:', error);
            throw error;
        }
    }

    /**
     * Helper: Generate tracking number
     */
    async generateTrackingNumber(carrierCode) {
        const timestamp = Date.now().toString().slice(-10);
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        return `${carrierCode}${timestamp}${random}`;
    }

    /**
     * Helper: Calculate estimated delivery
     */
    calculateEstimatedDelivery(serviceType, destinationState) {
        let days = 5; // Default standard delivery

        if (serviceType === 'express') {
            days = 2;
        } else if (serviceType === 'overnight') {
            days = 1;
        } else if (serviceType === 'economy') {
            days = 7;
        }

        // Add extra days for distant states
        if (['HI', 'AK'].includes(destinationState)) {
            days += 3;
        }

        const deliveryDate = new Date();
        deliveryDate.setDate(deliveryDate.getDate() + days);

        // Skip weekends
        if (deliveryDate.getDay() === 0) {
            deliveryDate.setDate(deliveryDate.getDate() + 1);
        } else if (deliveryDate.getDay() === 6) {
            deliveryDate.setDate(deliveryDate.getDate() + 2);
        }

        return deliveryDate.toISOString().split('T')[0];
    }

    /**
     * Helper: Get shipping rate
     */
    async getShippingRate(client, partnerId, destinationState, weight, serviceType) {
        const result = await client.query(`
            SELECT base_rate, per_kg_rate
            FROM shipping_rates
            WHERE partner_id = $1
              AND service_type = $2
              AND destination_zone = (
                  SELECT zone_code FROM shipping_zones 
                  WHERE state_code = $3 LIMIT 1
              )
            LIMIT 1
        `, [partnerId, serviceType, destinationState]);

        if (result.rows.length === 0) {
            // Default fallback rate
            return 15.99 + (weight * 1.50);
        }

        const rate = result.rows[0];
        return rate.base_rate + (weight * rate.per_kg_rate);
    }
}

module.exports = new ShipmentService();
