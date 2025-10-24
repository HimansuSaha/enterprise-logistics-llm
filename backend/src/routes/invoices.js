// Invoice routes
const express = require('express');
const router = express.Router();
const invoiceService = require('../services/invoice.service');
const { authenticateToken } = require('../middleware/auth');
const { validate, invoiceSchemas } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/invoices/generate
 * @desc    Generate invoice for order
 * @access  Private
 */
router.post('/generate',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const { orderId } = req.body;

        if (!orderId) {
            return res.status(400).json({
                success: false,
                error: 'Order ID is required'
            });
        }

        const invoice = await invoiceService.generateInvoice(orderId, req.user.id);

        res.status(201).json({
            success: true,
            data: invoice
        });
    })
);

/**
 * @route   GET /api/invoices
 * @desc    List invoices with filters
 * @access  Private
 */
router.get('/',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const filters = {
            customerId: req.query.customerId,
            status: req.query.status,
            overdue: req.query.overdue === 'true',
            fromDate: req.query.fromDate,
            toDate: req.query.toDate,
            limit: parseInt(req.query.limit) || 50,
            offset: parseInt(req.query.offset) || 0
        };

        const invoices = await invoiceService.listInvoices(filters);

        res.json({
            success: true,
            count: invoices.length,
            data: invoices
        });
    })
);

/**
 * @route   GET /api/invoices/:id
 * @desc    Get invoice by ID
 * @access  Private
 */
router.get('/:id',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const invoice = await invoiceService.getInvoiceById(req.params.id);

        if (!invoice) {
            return res.status(404).json({
                success: false,
                error: 'Invoice not found'
            });
        }

        res.json({
            success: true,
            data: invoice
        });
    })
);

/**
 * @route   POST /api/invoices/payment
 * @desc    Record payment for invoice
 * @access  Private
 */
router.post('/payment',
    authenticateToken,
    validate(invoiceSchemas.recordPayment),
    asyncHandler(async (req, res) => {
        const payment = await invoiceService.recordPayment(req.body, req.user.id);

        res.status(201).json({
            success: true,
            data: payment
        });
    })
);

/**
 * @route   GET /api/invoices/:id/summary
 * @desc    Generate invoice summary using LLM
 * @access  Private
 */
router.get('/:id/summary',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const summary = await invoiceService.generateInvoiceSummary(req.params.id);

        res.json({
            success: true,
            data: {
                summary
            }
        });
    })
);

/**
 * @route   GET /api/invoices/reports/aging
 * @desc    Get accounts receivable aging report
 * @access  Private
 */
router.get('/reports/aging',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const report = await invoiceService.getAgingReport();

        res.json({
            success: true,
            data: report
        });
    })
);

/**
 * @route   GET /api/invoices/analytics/revenue
 * @desc    Get revenue analytics
 * @access  Private
 */
router.get('/analytics/revenue',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const dateRange = {
            fromDate: req.query.fromDate,
            toDate: req.query.toDate
        };

        const analytics = await invoiceService.getRevenueAnalytics(dateRange);

        res.json({
            success: true,
            data: analytics
        });
    })
);

module.exports = router;
