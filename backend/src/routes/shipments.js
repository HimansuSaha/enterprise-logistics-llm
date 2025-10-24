// Shipment routes
const express = require('express');
const router = express.Router();
const shipmentService = require('../services/shipment.service');
const { authenticateToken } = require('../middleware/auth');
const { validate, shipmentSchemas } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/shipments
 * @desc    Create shipment for order
 * @access  Private
 */
router.post('/',
    authenticateToken,
    validate(shipmentSchemas.create),
    asyncHandler(async (req, res) => {
        const shipment = await shipmentService.createShipment(req.body, req.user.id);
        res.status(201).json({
            success: true,
            data: shipment
        });
    })
);

/**
 * @route   GET /api/shipments
 * @desc    List shipments with filters
 * @access  Private
 */
router.get('/',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const filters = {
            orderId: req.query.orderId,
            status: req.query.status,
            carrier: req.query.carrier,
            fromDate: req.query.fromDate,
            toDate: req.query.toDate,
            limit: parseInt(req.query.limit) || 50,
            offset: parseInt(req.query.offset) || 0
        };

        const shipments = await shipmentService.listShipments(filters);

        res.json({
            success: true,
            count: shipments.length,
            data: shipments
        });
    })
);

/**
 * @route   GET /api/shipments/:id
 * @desc    Get shipment by ID with tracking
 * @access  Private
 */
router.get('/:id',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const shipment = await shipmentService.getShipmentById(req.params.id);

        if (!shipment) {
            return res.status(404).json({
                success: false,
                error: 'Shipment not found'
            });
        }

        res.json({
            success: true,
            data: shipment
        });
    })
);

/**
 * @route   POST /api/shipments/:id/tracking
 * @desc    Update shipment tracking
 * @access  Private
 */
router.post('/:id/tracking',
    authenticateToken,
    validate(shipmentSchemas.updateTracking),
    asyncHandler(async (req, res) => {
        await shipmentService.updateTracking(req.params.id, req.body, req.user.id);

        res.json({
            success: true,
            message: 'Tracking updated successfully'
        });
    })
);

/**
 * @route   GET /api/shipments/:id/anomalies
 * @desc    Detect anomalies in shipment using LLM
 * @access  Private
 */
router.get('/:id/anomalies',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const analysis = await shipmentService.detectAnomalies(req.params.id);

        res.json({
            success: true,
            data: analysis
        });
    })
);

/**
 * @route   POST /api/shipments/carrier-recommendation
 * @desc    Get carrier recommendation using LLM
 * @access  Private
 */
router.post('/carrier-recommendation',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const recommendation = await shipmentService.getCarrierRecommendation(req.body);

        res.json({
            success: true,
            data: recommendation
        });
    })
);

module.exports = router;
