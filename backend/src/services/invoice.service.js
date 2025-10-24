// Invoice Service - Invoice generation and payment tracking
const db = require('../config/database');
const llmService = require('./llm.service');
const { metrics } = require('../utils/monitoring/metrics');
const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    transports: [new winston.transports.Console()]
});

class InvoiceService {
    /**
     * Generate invoice for order
     */
    async generateInvoice(orderId, userId) {
        try {
            return await db.transaction(async (client) => {
                // Check if invoice already exists
                const existingResult = await client.query(`
                    SELECT id FROM invoices WHERE order_id = $1
                `, [orderId]);

                if (existingResult.rows.length > 0) {
                    throw new Error('Invoice already exists for this order');
                }

                // Get order details
                const orderResult = await client.query(`
                    SELECT 
                        o.*,
                        c.id as customer_id,
                        c.company_name,
                        c.billing_address_line1,
                        c.billing_address_line2,
                        c.billing_city,
                        c.billing_state,
                        c.billing_postal_code,
                        c.billing_country,
                        c.email,
                        c.payment_terms
                    FROM orders o
                    JOIN customers c ON o.customer_id = c.id
                    WHERE o.id = $1 AND o.status IN ('confirmed', 'shipped', 'delivered')
                `, [orderId]);

                if (orderResult.rows.length === 0) {
                    throw new Error('Order not found or not ready for invoicing');
                }

                const order = orderResult.rows[0];

                // Generate invoice number
                const invoiceNumber = await this.generateInvoiceNumber(client);

                // Calculate due date based on payment terms
                const dueDate = this.calculateDueDate(order.payment_terms);

                // Create invoice
                const invoiceResult = await client.query(`
                    INSERT INTO invoices (
                        invoice_number, order_id, customer_id,
                        invoice_date, due_date,
                        subtotal, tax_amount, shipping_cost, total_amount,
                        status, payment_terms,
                        billing_address_line1, billing_address_line2,
                        billing_city, billing_state, billing_postal_code, billing_country,
                        created_by
                    ) VALUES (
                        $1, $2, $3, NOW(), $4, $5, $6, $7, $8, $9, $10,
                        $11, $12, $13, $14, $15, $16, $17
                    ) RETURNING *
                `, [
                    invoiceNumber,
                    orderId,
                    order.customer_id,
                    dueDate,
                    order.subtotal,
                    order.tax_amount,
                    order.shipping_cost,
                    order.total_amount,
                    'pending',
                    order.payment_terms,
                    order.billing_address_line1,
                    order.billing_address_line2,
                    order.billing_city,
                    order.billing_state,
                    order.billing_postal_code,
                    order.billing_country || 'USA',
                    userId
                ]);

                const invoice = invoiceResult.rows[0];

                // Get order items for invoice line items
                const itemsResult = await client.query(`
                    SELECT * FROM order_items WHERE order_id = $1
                `, [orderId]);

                // Create invoice line items
                for (const item of itemsResult.rows) {
                    await client.query(`
                        INSERT INTO invoice_line_items (
                            invoice_id, description, quantity,
                            unit_price, line_total
                        ) VALUES ($1, $2, $3, $4, $5)
                    `, [
                        invoice.id,
                        `${item.product_name} (SKU: ${item.sku})`,
                        item.quantity,
                        item.unit_price,
                        item.line_total
                    ]);
                }

                // Update order
                await client.query(`
                    UPDATE orders
                    SET status = 'invoiced',
                        updated_at = NOW(),
                        updated_by = $1
                    WHERE id = $2
                `, [userId, orderId]);

                // Update metrics
                metrics.invoicesGenerated.inc();

                logger.info('Invoice generated', {
                    invoiceId: invoice.id,
                    invoiceNumber,
                    orderId,
                    userId
                });

                return invoice;
            });
        } catch (error) {
            logger.error('Error generating invoice:', error);
            throw error;
        }
    }

    /**
     * Record payment
     */
    async recordPayment(paymentData, userId) {
        const {
            invoiceId,
            amount,
            paymentMethod,
            transactionId,
            notes
        } = paymentData;

        try {
            return await db.transaction(async (client) => {
                // Get invoice
                const invoiceResult = await client.query(`
                    SELECT * FROM invoices WHERE id = $1
                `, [invoiceId]);

                if (invoiceResult.rows.length === 0) {
                    throw new Error('Invoice not found');
                }

                const invoice = invoiceResult.rows[0];

                // Validate payment amount
                const remaining = invoice.total_amount - (invoice.amount_paid || 0);
                if (amount > remaining) {
                    throw new Error('Payment amount exceeds remaining balance');
                }

                // Record payment
                const paymentResult = await client.query(`
                    INSERT INTO invoice_payments (
                        invoice_id, payment_date, amount,
                        payment_method, transaction_id, notes
                    ) VALUES ($1, NOW(), $2, $3, $4, $5)
                    RETURNING *
                `, [invoiceId, amount, paymentMethod, transactionId, notes]);

                // Update invoice
                const newAmountPaid = (invoice.amount_paid || 0) + amount;
                const newStatus = newAmountPaid >= invoice.total_amount ? 'paid' : 'partial';

                await client.query(`
                    UPDATE invoices
                    SET amount_paid = $1,
                        status = $2,
                        paid_date = ${newStatus === 'paid' ? 'NOW()' : 'paid_date'},
                        updated_at = NOW(),
                        updated_by = $3
                    WHERE id = $4
                `, [newAmountPaid, newStatus, userId, invoiceId]);

                logger.info('Payment recorded', {
                    invoiceId,
                    amount,
                    newStatus,
                    userId
                });

                return paymentResult.rows[0];
            });
        } catch (error) {
            logger.error('Error recording payment:', error);
            throw error;
        }
    }

    /**
     * Get invoice by ID
     */
    async getInvoiceById(invoiceId) {
        try {
            const invoiceResult = await db.query(`
                SELECT 
                    i.*,
                    o.order_number,
                    c.company_name,
                    c.email AS customer_email
                FROM invoices i
                JOIN orders o ON i.order_id = o.id
                JOIN customers c ON i.customer_id = c.id
                WHERE i.id = $1
            `, [invoiceId]);

            if (invoiceResult.rows.length === 0) {
                return null;
            }

            const invoice = invoiceResult.rows[0];

            // Get line items
            const itemsResult = await db.query(`
                SELECT * FROM invoice_line_items
                WHERE invoice_id = $1
                ORDER BY id
            `, [invoiceId]);

            invoice.line_items = itemsResult.rows;

            // Get payments
            const paymentsResult = await db.query(`
                SELECT * FROM invoice_payments
                WHERE invoice_id = $1
                ORDER BY payment_date DESC
            `, [invoiceId]);

            invoice.payments = paymentsResult.rows;

            return invoice;
        } catch (error) {
            logger.error('Error fetching invoice:', error);
            throw error;
        }
    }

    /**
     * List invoices
     */
    async listInvoices(filters = {}) {
        const {
            customerId,
            status,
            overdue,
            fromDate,
            toDate,
            limit = 50,
            offset = 0
        } = filters;

        let conditions = [];
        let params = [];
        let paramCount = 1;

        if (customerId) {
            conditions.push(`i.customer_id = $${paramCount++}`);
            params.push(customerId);
        }

        if (status) {
            conditions.push(`i.status = $${paramCount++}`);
            params.push(status);
        }

        if (overdue) {
            conditions.push(`i.due_date < CURRENT_DATE AND i.status != 'paid'`);
        }

        if (fromDate) {
            conditions.push(`i.invoice_date >= $${paramCount++}`);
            params.push(fromDate);
        }

        if (toDate) {
            conditions.push(`i.invoice_date <= $${paramCount++}`);
            params.push(toDate);
        }

        const whereClause = conditions.length > 0
            ? 'WHERE ' + conditions.join(' AND ')
            : '';

        params.push(limit, offset);

        try {
            const result = await db.query(`
                SELECT 
                    i.id,
                    i.invoice_number,
                    i.invoice_date,
                    i.due_date,
                    i.status,
                    i.total_amount,
                    i.amount_paid,
                    (i.total_amount - COALESCE(i.amount_paid, 0)) AS balance,
                    o.order_number,
                    c.company_name,
                    CASE 
                        WHEN i.due_date < CURRENT_DATE AND i.status != 'paid' 
                        THEN true 
                        ELSE false 
                    END AS is_overdue
                FROM invoices i
                JOIN orders o ON i.order_id = o.id
                JOIN customers c ON i.customer_id = c.id
                ${whereClause}
                ORDER BY i.invoice_date DESC
                LIMIT $${paramCount} OFFSET $${paramCount + 1}
            `, params);

            return result.rows;
        } catch (error) {
            logger.error('Error listing invoices:', error);
            throw error;
        }
    }

    /**
     * Generate invoice summary using LLM
     */
    async generateInvoiceSummary(invoiceId) {
        try {
            const invoice = await this.getInvoiceById(invoiceId);

            if (!invoice) {
                throw new Error('Invoice not found');
            }

            const lineItems = invoice.line_items
                .map(item => `${item.description}: ${item.quantity} x $${item.unit_price} = $${item.line_total}`)
                .join('\n');

            const paymentHistory = invoice.payments.length > 0
                ? invoice.payments
                    .map(p => `${p.payment_date}: $${p.amount} via ${p.payment_method}`)
                    .join('\n')
                : 'No payments recorded';

            const prompt = `Generate a concise invoice summary:

Invoice: ${invoice.invoice_number}
Customer: ${invoice.company_name}
Date: ${invoice.invoice_date}
Due Date: ${invoice.due_date}
Status: ${invoice.status}

Line Items:
${lineItems}

Subtotal: $${invoice.subtotal}
Tax: $${invoice.tax_amount}
Shipping: $${invoice.shipping_cost}
Total: $${invoice.total_amount}
Paid: $${invoice.amount_paid || 0}
Balance: $${invoice.total_amount - (invoice.amount_paid || 0)}

Payment History:
${paymentHistory}

Provide:
1. Brief summary of invoice
2. Payment status analysis
3. Any concerns (overdue, partial payment)
4. Recommendations for follow-up

Keep it concise and professional.`;

            const llmResponse = await llmService.query({
                prompt,
                feature: 'invoice_summary',
                maxTokens: 300,
                temperature: 0.3,
                userId: 'system'
            });

            logger.info('Invoice summary generated', { invoiceId });

            return llmResponse.content;
        } catch (error) {
            logger.error('Error generating invoice summary:', error);
            throw error;
        }
    }

    /**
     * Get aging report
     */
    async getAgingReport() {
        try {
            const result = await db.query(`
                SELECT * FROM invoice_aging_report
                ORDER BY days_overdue DESC NULLS LAST
            `);

            return result.rows;
        } catch (error) {
            logger.error('Error getting aging report:', error);
            throw error;
        }
    }

    /**
     * Helper: Generate invoice number
     */
    async generateInvoiceNumber(client) {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');

        const result = await client.query(`
            SELECT COUNT(*) as count 
            FROM invoices 
            WHERE invoice_date >= DATE_TRUNC('month', CURRENT_DATE)
        `);

        const sequence = parseInt(result.rows[0].count) + 1;
        return `INV-${year}${month}-${String(sequence).padStart(6, '0')}`;
    }

    /**
     * Helper: Calculate due date
     */
    calculateDueDate(paymentTerms) {
        const days = parseInt(paymentTerms.replace(/\D/g, '')) || 30;
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + days);
        return dueDate.toISOString().split('T')[0];
    }

    /**
     * Get revenue analytics
     */
    async getRevenueAnalytics(dateRange = {}) {
        const { fromDate, toDate } = dateRange;

        let dateCondition = '';
        let params = [];

        if (fromDate && toDate) {
            dateCondition = 'WHERE invoice_date BETWEEN $1 AND $2';
            params = [fromDate, toDate];
        }

        try {
            const result = await db.query(`
                SELECT 
                    COUNT(*) AS total_invoices,
                    SUM(total_amount) AS total_billed,
                    SUM(amount_paid) AS total_collected,
                    SUM(total_amount - COALESCE(amount_paid, 0)) AS outstanding_balance,
                    COUNT(*) FILTER (WHERE status = 'paid') AS paid_invoices,
                    COUNT(*) FILTER (WHERE status = 'partial') AS partial_paid_invoices,
                    COUNT(*) FILTER (WHERE status = 'pending') AS pending_invoices,
                    COUNT(*) FILTER (
                        WHERE due_date < CURRENT_DATE AND status != 'paid'
                    ) AS overdue_invoices,
                    AVG(total_amount) AS avg_invoice_value
                FROM invoices
                ${dateCondition}
            `, params);

            return result.rows[0];
        } catch (error) {
            logger.error('Error getting revenue analytics:', error);
            throw error;
        }
    }
}

module.exports = new InvoiceService();
