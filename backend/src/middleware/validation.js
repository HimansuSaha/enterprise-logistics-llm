// Request validation middleware using Joi
const Joi = require('joi');
const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    transports: [new winston.transports.Console()]
});

/**
 * Generic validation middleware factory
 */
function validate(schema, property = 'body') {
    return (req, res, next) => {
        const { error, value } = schema.validate(req[property], {
            abortEarly: false,
            stripUnknown: true
        });

        if (error) {
            const errors = error.details.map(detail => ({
                field: detail.path.join('.'),
                message: detail.message
            }));

            logger.warn('Validation error', {
                errors,
                path: req.path,
                method: req.method
            });

            return res.status(400).json({
                error: 'Validation failed',
                details: errors
            });
        }

        // Replace request property with validated value
        req[property] = value;
        next();
    };
}

// Order validation schemas
const orderSchemas = {
    create: Joi.object({
        customerId: Joi.number().integer().positive().required(),
        items: Joi.array().items(
            Joi.object({
                sku: Joi.string().required(),
                productName: Joi.string().required(),
                description: Joi.string().allow(''),
                quantity: Joi.number().integer().positive().required(),
                unitPrice: Joi.number().positive().required(),
                weightKg: Joi.number().positive().default(1),
                lengthCm: Joi.number().positive().optional(),
                widthCm: Joi.number().positive().optional(),
                heightCm: Joi.number().positive().optional()
            })
        ).min(1).required(),
        shippingAddress: Joi.object({
            line1: Joi.string().required(),
            line2: Joi.string().allow(''),
            city: Joi.string().required(),
            state: Joi.string().length(2).uppercase().required(),
            postalCode: Joi.string().required(),
            country: Joi.string().default('USA')
        }).required(),
        priority: Joi.string().valid('low', 'normal', 'high', 'urgent').default('normal'),
        requiredDeliveryDate: Joi.date().iso().greater('now').optional(),
        customerNotes: Joi.string().max(500).allow('')
    }),

    update: Joi.object({
        status: Joi.string().valid('pending', 'confirmed', 'shipped', 'delivered', 'cancelled'),
        priority: Joi.string().valid('low', 'normal', 'high', 'urgent'),
        customerNotes: Joi.string().max(500),
        internalNotes: Joi.string().max(500)
    }).min(1)
};

// Shipment validation schemas
const shipmentSchemas = {
    create: Joi.object({
        orderId: Joi.number().integer().positive().required(),
        partnerId: Joi.number().integer().positive().required(),
        serviceType: Joi.string().valid('standard', 'express', 'overnight', 'economy').default('standard'),
        insuranceValue: Joi.number().positive().optional(),
        specialInstructions: Joi.string().max(500).allow('')
    }),

    updateTracking: Joi.object({
        eventType: Joi.string().valid(
            'label_created', 'picked_up', 'in_transit', 'out_for_delivery',
            'delivered', 'exception', 'returned'
        ).required(),
        status: Joi.string().required(),
        location: Joi.string().required(),
        description: Joi.string().max(500).required(),
        eventTimestamp: Joi.date().iso().optional(),
        latitude: Joi.number().min(-90).max(90).optional(),
        longitude: Joi.number().min(-180).max(180).optional()
    })
};

// Invoice validation schemas
const invoiceSchemas = {
    recordPayment: Joi.object({
        invoiceId: Joi.number().integer().positive().required(),
        amount: Joi.number().positive().required(),
        paymentMethod: Joi.string().valid(
            'credit_card', 'bank_transfer', 'check', 'cash', 'paypal'
        ).required(),
        transactionId: Joi.string().max(100).optional(),
        notes: Joi.string().max(500).allow('')
    })
};

// LLM validation schemas
const llmSchemas = {
    query: Joi.object({
        prompt: Joi.string().min(1).max(10000).required(),
        feature: Joi.string().valid(
            'semantic_search',
            'document_generation',
            'route_optimization',
            'anomaly_detection',
            'invoice_summary',
            'general'
        ).required(),
        context: Joi.object().optional(),
        maxTokens: Joi.number().integer().positive().max(4000).default(500),
        temperature: Joi.number().min(0).max(2).default(0.7),
        stream: Joi.boolean().default(false)
    }),

    semanticSearch: Joi.object({
        query: Joi.string().min(1).max(500).required(),
        category: Joi.string().valid('orders', 'shipments', 'invoices', 'customers', 'general').optional(),
        limit: Joi.number().integer().positive().max(50).default(10)
    })
};

// Query parameter schemas
const querySchemas = {
    pagination: Joi.object({
        limit: Joi.number().integer().positive().max(100).default(50),
        offset: Joi.number().integer().min(0).default(0),
        page: Joi.number().integer().positive().optional()
    }),

    dateRange: Joi.object({
        fromDate: Joi.date().iso().optional(),
        toDate: Joi.date().iso().min(Joi.ref('fromDate')).optional()
    })
};

module.exports = {
    validate,
    orderSchemas,
    shipmentSchemas,
    invoiceSchemas,
    llmSchemas,
    querySchemas
};
