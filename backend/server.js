// Server entry point
require('dotenv').config();
const app = require('./src/app');

// Ensure logs directory exists
const fs = require('fs');
const path = require('path');

const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

// Start the application
console.log('🚀 Starting Enterprise Logistics LLM Application...');
console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
console.log(`Port: ${process.env.PORT || 5000}`);
console.log(`Database: ${process.env.POSTGRES_DB}`);
console.log(`Redis: ${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`);
console.log('✅ Application started successfully\n');
