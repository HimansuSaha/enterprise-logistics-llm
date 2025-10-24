// Order routes
const express = require('express');
const router = express.Router();
const orderService = require('../services/order.service');
const { authenticateToken } = require('../middleware/auth');
const { validate, orderSchemas, querySchemas } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/orders
 * @desc    Create new order
 * @access  Private
 */
router.post('/',
    authenticateToken,
    validate(orderSchemas.create),
    asyncHandler(async (req, res) => {
        const order = await orderService.createOrder(req.body, req.user.id);
        res.status(201).json({
            success: true,
            data: order
        });
    })
);

/**
 * @route   GET /api/orders
 * @desc    List orders with filters
 * @access  Private
 */
router.get('/',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const filters = {
            customerId: req.query.customerId,
            status: req.query.status,
            fromDate: req.query.fromDate,
            toDate: req.query.toDate,
            limit: parseInt(req.query.limit) || 50,
            offset: parseInt(req.query.offset) || 0
        };

        const orders = await orderService.listOrders(filters);

        res.json({
            success: true,
            count: orders.length,
            data: orders
        });
    })
);

/**
 * @route   GET /api/orders/:id
 * @desc    Get order by ID
 * @access  Private
 */
router.get('/:id',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const order = await orderService.getOrderById(req.params.id);

        if (!order) {
            return res.status(404).json({
                success: false,
                error: 'Order not found'
            });
        }

        res.json({
            success: true,
            data: order
        });
    })
);

/**
 * @route   PATCH /api/orders/:id/status
 * @desc    Update order status
 * @access  Private
 */
router.patch('/:id/status',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const { status } = req.body;

        if (!status) {
            return res.status(400).json({
                success: false,
                error: 'Status is required'
            });
        }

        const order = await orderService.updateOrderStatus(
            req.params.id,
            status,
            req.user.id
        );

        res.json({
            success: true,
            data: order
        });
    })
);

/**
 * @route   POST /api/orders/:id/cancel
 * @desc    Cancel order
 * @access  Private
 */
router.post('/:id/cancel',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const { reason } = req.body;

        if (!reason) {
            return res.status(400).json({
                success: false,
                error: 'Cancellation reason is required'
            });
        }

        const order = await orderService.cancelOrder(
            req.params.id,
            reason,
            req.user.id
        );

        res.json({
            success: true,
            data: order
        });
    })
);

/**
 * @route   GET /api/orders/analytics/summary
 * @desc    Get order analytics
 * @access  Private
 */
router.get('/analytics/summary',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const dateRange = {
            fromDate: req.query.fromDate,
            toDate: req.query.toDate
        };

        const analytics = await orderService.getOrderAnalytics(dateRange);

        res.json({
            success: true,
            data: analytics
        });
    })
);

module.exports = router;
