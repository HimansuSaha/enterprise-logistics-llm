// Redis client configuration for caching and session management
const redis = require('redis');
const winston = require('winston');

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    transports: [new winston.transports.Console()]
});

// Create Redis client
const client = redis.createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    socket: {
        reconnectStrategy: (retries) => {
            if (retries > 10) {
                logger.error('Redis max retries reached');
                return new Error('Max retries reached');
            }
            return Math.min(retries * 100, 3000);
        }
    }
});

// Handle Redis events
client.on('error', (err) => {
    logger.error('Redis Client Error', err);
});

client.on('connect', () => {
    logger.info('Redis client connected');
});

client.on('ready', () => {
    logger.info('Redis client ready');
});

// Connect to Redis
(async () => {
    await client.connect();
})();

// Cache helpers with TTL
async function setCache(key, value, ttl = 3600) {
    try {
        await client.setEx(key, ttl, JSON.stringify(value));
    } catch (error) {
        logger.error('Redis set error:', error);
    }
}

async function getCache(key) {
    try {
        const value = await client.get(key);
        return value ? JSON.parse(value) : null;
    } catch (error) {
        logger.error('Redis get error:', error);
        return null;
    }
}

async function delCache(key) {
    try {
        await client.del(key);
    } catch (error) {
        logger.error('Redis delete error:', error);
    }
}

async function flushCache(pattern) {
    try {
        const keys = await client.keys(pattern);
        if (keys.length > 0) {
            await client.del(keys);
        }
    } catch (error) {
        logger.error('Redis flush error:', error);
    }
}

module.exports = {
    client,
    setCache,
    getCache,
    delCache,
    flushCache
};
