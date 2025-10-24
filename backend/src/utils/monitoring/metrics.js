// Prometheus metrics configuration
const client = require('prom-client');

// Create a Registry
const register = new client.Registry();

// Add default metrics
client.collectDefaultMetrics({ register });

// Custom metrics for LLM operations
const llmRequests = new client.Counter({
    name: 'llm_requests_total',
    help: 'Total number of LLM API requests',
    labelNames: ['feature', 'model', 'cached'],
    registers: [register]
});

const llmCost = new client.Counter({
    name: 'llm_cost_usd_total',
    help: 'Total cost of LLM API calls in USD',
    labelNames: ['feature', 'model'],
    registers: [register]
});

const llmLatency = new client.Histogram({
    name: 'llm_latency_seconds',
    help: 'LLM API call latency in seconds',
    labelNames: ['feature', 'model', 'cached'],
    buckets: [0.1, 0.5, 1, 2, 5, 10, 30],
    registers: [register]
});

const llmTokens = new client.Counter({
    name: 'llm_tokens_total',
    help: 'Total number of tokens used',
    labelNames: ['feature', 'model', 'type'],
    registers: [register]
});

const llmErrors = new client.Counter({
    name: 'llm_errors_total',
    help: 'Total number of LLM errors',
    labelNames: ['feature', 'error_type'],
    registers: [register]
});

const cacheHitRate = new client.Gauge({
    name: 'llm_cache_hit_rate',
    help: 'LLM cache hit rate percentage',
    registers: [register]
});

// HTTP metrics
const httpRequestDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
    registers: [register]
});

const httpRequestTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register]
});

// Business metrics
const ordersCreated = new client.Counter({
    name: 'orders_created_total',
    help: 'Total number of orders created',
    labelNames: ['customer_type', 'priority'],
    registers: [register]
});

const shipmentsCreated = new client.Counter({
    name: 'shipments_created_total',
    help: 'Total number of shipments created',
    labelNames: ['carrier', 'service_type'],
    registers: [register]
});

const invoicesGenerated = new client.Counter({
    name: 'invoices_generated_total',
    help: 'Total number of invoices generated',
    registers: [register]
});

module.exports = {
    register,
    metrics: {
        llmRequests,
        llmCost,
        llmLatency,
        llmTokens,
        llmErrors,
        cacheHitRate,
        httpRequestDuration,
        httpRequestTotal,
        ordersCreated,
        shipmentsCreated,
        invoicesGenerated
    }
};
