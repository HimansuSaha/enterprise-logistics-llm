// Main Express Application
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const winston = require('winston');

// Import middleware
const { errorHandler, notFoundHandler, handleUnhandledRejection, handleUncaughtException } = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiter');
const { metrics, register } = require('./utils/monitoring/metrics');

// Import routes
const orderRoutes = require('./routes/orders');
const shipmentRoutes = require('./routes/shipments');
const invoiceRoutes = require('./routes/invoices');
const llmRoutes = require('./routes/llm');

// Setup global error handlers
handleUnhandledRejection();
handleUncaughtException();

// Create Express app
const app = express();

// Configure Winston logger
const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
    ),
    transports: [
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.simple()
            )
        }),
        new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
        new winston.transports.File({ filename: 'logs/combined.log' })
    ]
});

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
app.use(morgan('combined', {
    stream: {
        write: (message) => logger.info(message.trim())
    }
}));

// Request timing middleware
app.use((req, res, next) => {
    req.startTime = Date.now();
    
    // Capture response
    const originalSend = res.send;
    res.send = function (data) {
        res.send = originalSend;
        
        // Record metrics
        const duration = (Date.now() - req.startTime) / 1000;
        metrics.httpRequestDuration.observe(
            { method: req.method, route: req.route?.path || req.path, status_code: res.statusCode },
            duration
        );
        metrics.httpRequestTotal.inc(
            { method: req.method, route: req.route?.path || req.path, status_code: res.statusCode }
        );
        
        return originalSend.call(this, data);
    };
    
    next();
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development'
    });
});

// Readiness check endpoint
app.get('/ready', async (req, res) => {
    try {
        const db = require('./config/database');
        const redis = require('./config/redis');
        
        // Check database
        await db.query('SELECT 1');
        
        // Check Redis
        await redis.client.ping();
        
        res.json({
            status: 'ready',
            checks: {
                database: 'connected',
                redis: 'connected'
            }
        });
    } catch (error) {
        logger.error('Readiness check failed:', error);
        res.status(503).json({
            status: 'not ready',
            error: error.message
        });
    }
});

// Prometheus metrics endpoint
app.get('/metrics', async (req, res) => {
    try {
        res.set('Content-Type', register.contentType);
        res.end(await register.metrics());
    } catch (error) {
        logger.error('Error generating metrics:', error);
        res.status(500).end();
    }
});

// API routes with rate limiting
app.use('/api', apiLimiter);
app.use('/api/orders', orderRoutes);
app.use('/api/shipments', shipmentRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/llm', llmRoutes);

// API documentation endpoint
app.get('/api', (req, res) => {
    res.json({
        message: 'Enterprise Logistics LLM Integration API',
        version: '1.0.0',
        endpoints: {
            orders: '/api/orders',
            shipments: '/api/shipments',
            invoices: '/api/invoices',
            llm: '/api/llm',
            health: '/health',
            ready: '/ready',
            metrics: '/metrics'
        },
        documentation: 'https://github.com/your-org/logistics-llm/docs'
    });
});

// 404 handler
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
    logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    logger.info(`Health check: http://localhost:${PORT}/health`);
    logger.info(`Metrics: http://localhost:${PORT}/metrics`);
    logger.info(`API docs: http://localhost:${PORT}/api`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM signal received: closing HTTP server');
    server.close(() => {
        logger.info('HTTP server closed');
        
        // Close database connections
        const db = require('./config/database');
        db.pool.end(() => {
            logger.info('Database connections closed');
        });
        
        // Close Redis connection
        const redis = require('./config/redis');
        redis.client.quit(() => {
            logger.info('Redis connection closed');
        });
        
        process.exit(0);
    });
});

module.exports = app;
