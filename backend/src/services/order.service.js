// Order Service - Business logic for order management
const db = require('../config/database');
const { metrics } = require('../utils/monitoring/metrics');
const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    transports: [new winston.transports.Console()]
});

class OrderService {
    /**
     * Create a new order
     */
    async createOrder(orderData, userId) {
        const {
            customerId,
            items,
            shippingAddress,
            priority = 'normal',
            requiredDeliveryDate,
            customerNotes
        } = orderData;

        try {
            return await db.transaction(async (client) => {
                // Generate order number
                const orderNumber = await this.generateOrderNumber(client);

                // Calculate totals
                const subtotal = items.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
                const taxAmount = subtotal * 0.08; // 8% tax
                const shippingCost = this.calculateShippingCost(items, shippingAddress);
                const totalAmount = subtotal + taxAmount + shippingCost;

                // Insert order
                const orderResult = await client.query(`
                    INSERT INTO orders (
                        order_number, customer_id, order_date, required_delivery_date,
                        priority, shipping_address_line1, shipping_address_line2,
                        shipping_city, shipping_state, shipping_postal_code, shipping_country,
                        subtotal, tax_amount, shipping_cost, total_amount,
                        status, customer_notes, created_by
                    ) VALUES (
                        $1, $2, NOW(), $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17
                    ) RETURNING *
                `, [
                    orderNumber,
                    customerId,
                    requiredDeliveryDate,
                    priority,
                    shippingAddress.line1,
                    shippingAddress.line2,
                    shippingAddress.city,
                    shippingAddress.state,
                    shippingAddress.postalCode,
                    shippingAddress.country || 'USA',
                    subtotal,
                    taxAmount,
                    shippingCost,
                    totalAmount,
                    'pending',
                    customerNotes,
                    userId
                ]);

                const order = orderResult.rows[0];

                // Insert order items
                for (const item of items) {
                    const lineTotal = item.unitPrice * item.quantity;
                    await client.query(`
                        INSERT INTO order_items (
                            order_id, sku, product_name, description,
                            quantity, unit_price, line_total,
                            weight_kg, length_cm, width_cm, height_cm
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                    `, [
                        order.id,
                        item.sku,
                        item.productName,
                        item.description,
                        item.quantity,
                        item.unitPrice,
                        lineTotal,
                        item.weightKg,
                        item.lengthCm,
                        item.widthCm,
                        item.heightCm
                    ]);
                }

                // Update metrics
                metrics.ordersCreated.inc({ 
                    customer_type: 'standard', 
                    priority: priority 
                });

                logger.info('Order created', { orderNumber, orderId: order.id, userId });

                return order;
            });
        } catch (error) {
            logger.error('Error creating order:', error);
            throw error;
        }
    }

    /**
     * Get order by ID with items
     */
    async getOrderById(orderId) {
        try {
            const orderResult = await db.query(`
                SELECT 
                    o.*,
                    c.company_name,
                    c.email AS customer_email,
                    c.phone AS customer_phone
                FROM orders o
                JOIN customers c ON o.customer_id = c.id
                WHERE o.id = $1
            `, [orderId]);

            if (orderResult.rows.length === 0) {
                return null;
            }

            const order = orderResult.rows[0];

            // Get order items
            const itemsResult = await db.query(`
                SELECT * FROM order_items
                WHERE order_id = $1
                ORDER BY id
            `, [orderId]);

            order.items = itemsResult.rows;

            return order;
        } catch (error) {
            logger.error('Error fetching order:', error);
            throw error;
        }
    }

    /**
     * List orders with filters
     */
    async listOrders(filters = {}) {
        const { 
            customerId, 
            status, 
            fromDate, 
            toDate, 
            limit = 50, 
            offset = 0 
        } = filters;

        let conditions = [];
        let params = [];
        let paramCount = 1;

        if (customerId) {
            conditions.push(`o.customer_id = $${paramCount++}`);
            params.push(customerId);
        }

        if (status) {
            conditions.push(`o.status = $${paramCount++}`);
            params.push(status);
        }

        if (fromDate) {
            conditions.push(`o.order_date >= $${paramCount++}`);
            params.push(fromDate);
        }

        if (toDate) {
            conditions.push(`o.order_date <= $${paramCount++}`);
            params.push(toDate);
        }

        const whereClause = conditions.length > 0 
            ? 'WHERE ' + conditions.join(' AND ')
            : '';

        params.push(limit, offset);

        try {
            const result = await db.query(`
                SELECT 
                    o.id,
                    o.order_number,
                    o.order_date,
                    o.required_delivery_date,
                    o.status,
                    o.priority,
                    o.total_amount,
                    c.company_name,
                    c.customer_code,
                    COUNT(oi.id) AS item_count
                FROM orders o
                JOIN customers c ON o.customer_id = c.id
                LEFT JOIN order_items oi ON o.id = oi.order_id
                ${whereClause}
                GROUP BY o.id, c.company_name, c.customer_code
                ORDER BY o.order_date DESC
                LIMIT $${paramCount} OFFSET $${paramCount + 1}
            `, params);

            return result.rows;
        } catch (error) {
            logger.error('Error listing orders:', error);
            throw error;
        }
    }

    /**
     * Update order status
     */
    async updateOrderStatus(orderId, newStatus, userId) {
        try {
            const result = await db.query(`
                UPDATE orders
                SET status = $1,
                    updated_at = NOW(),
                    updated_by = $2
                WHERE id = $3
                RETURNING *
            `, [newStatus, userId, orderId]);

            if (result.rows.length === 0) {
                throw new Error('Order not found');
            }

            logger.info('Order status updated', { orderId, newStatus, userId });

            return result.rows[0];
        } catch (error) {
            logger.error('Error updating order status:', error);
            throw error;
        }
    }

    /**
     * Cancel order
     */
    async cancelOrder(orderId, reason, userId) {
        try {
            const result = await db.query(`
                UPDATE orders
                SET status = 'cancelled',
                    internal_notes = COALESCE(internal_notes, '') || '\nCancelled: ' || $1,
                    updated_at = NOW(),
                    updated_by = $2
                WHERE id = $3 AND status IN ('pending', 'confirmed')
                RETURNING *
            `, [reason, userId, orderId]);

            if (result.rows.length === 0) {
                throw new Error('Order not found or cannot be cancelled');
            }

            logger.info('Order cancelled', { orderId, reason, userId });

            return result.rows[0];
        } catch (error) {
            logger.error('Error cancelling order:', error);
            throw error;
        }
    }

    /**
     * Generate unique order number
     */
    async generateOrderNumber(client) {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        
        const result = await client.query(`
            SELECT COUNT(*) as count 
            FROM orders 
            WHERE order_date >= DATE_TRUNC('month', CURRENT_DATE)
        `);
        
        const sequence = parseInt(result.rows[0].count) + 1;
        return `ORD-${year}${month}-${String(sequence).padStart(6, '0')}`;
    }

    /**
     * Calculate shipping cost based on items and destination
     */
    calculateShippingCost(items, shippingAddress) {
        const totalWeight = items.reduce((sum, item) => 
            sum + ((item.weightKg || 1) * item.quantity), 0
        );
        
        // Base rate + weight-based rate
        const baseRate = 8.99;
        const weightRate = totalWeight * 1.50;
        
        // Distance factor (simplified)
        let distanceFactor = 1.0;
        if (shippingAddress.state && !['CA', 'OR', 'WA'].includes(shippingAddress.state)) {
            distanceFactor = 1.2;
        }
        
        return Math.round((baseRate + weightRate) * distanceFactor * 100) / 100;
    }

    /**
     * Get order analytics
     */
    async getOrderAnalytics(dateRange = {}) {
        const { fromDate, toDate } = dateRange;
        
        let dateCondition = '';
        let params = [];
        
        if (fromDate && toDate) {
            dateCondition = 'WHERE order_date BETWEEN $1 AND $2';
            params = [fromDate, toDate];
        }

        try {
            const result = await db.query(`
                SELECT 
                    COUNT(*) AS total_orders,
                    SUM(total_amount) AS total_revenue,
                    AVG(total_amount) AS avg_order_value,
                    COUNT(*) FILTER (WHERE status = 'pending') AS pending_orders,
                    COUNT(*) FILTER (WHERE status = 'confirmed') AS confirmed_orders,
                    COUNT(*) FILTER (WHERE status = 'shipped') AS shipped_orders,
                    COUNT(*) FILTER (WHERE status = 'delivered') AS delivered_orders,
                    COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled_orders,
                    COUNT(DISTINCT customer_id) AS unique_customers
                FROM orders
                ${dateCondition}
            `, params);

            return result.rows[0];
        } catch (error) {
            logger.error('Error getting order analytics:', error);
            throw error;
        }
    }
}

module.exports = new OrderService();
