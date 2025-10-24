// Rate limiting middleware
const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const redis = require('../config/redis');

/**
 * General API rate limiter
 */
const apiLimiter = rateLimit({
    store: new RedisStore({
        client: redis.client,
        prefix: 'rl:api:'
    }),
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false
});

/**
 * Strict rate limiter for LLM endpoints
 */
const llmLimiter = rateLimit({
    store: new RedisStore({
        client: redis.client,
        prefix: 'rl:llm:'
    }),
    windowMs: 60 * 1000, // 1 minute
    max: 10, // limit each IP to 10 LLM requests per minute
    message: 'Too many LLM requests, please slow down.',
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false
});

/**
 * Auth rate limiter - prevent brute force
 */
const authLimiter = rateLimit({
    store: new RedisStore({
        client: redis.client,
        prefix: 'rl:auth:'
    }),
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // limit each IP to 5 login attempts
    message: 'Too many login attempts, please try again later.',
    skipSuccessfulRequests: true
});

/**
 * Per-user rate limiter
 */
function createUserLimiter(maxRequests = 50, windowMinutes = 15) {
    return rateLimit({
        store: new RedisStore({
            client: redis.client,
            prefix: 'rl:user:'
        }),
        windowMs: windowMinutes * 60 * 1000,
        max: maxRequests,
        message: 'User rate limit exceeded',
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: (req) => {
            return req.user ? req.user.id : req.ip;
        }
    });
}

module.exports = {
    apiLimiter,
    llmLimiter,
    authLimiter,
    createUserLimiter
};
