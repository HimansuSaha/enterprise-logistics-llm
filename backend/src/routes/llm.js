// LLM routes - AI-powered features
const express = require('express');
const router = express.Router();
const llmService = require('../services/llm.service');
const { authenticateToken } = require('../middleware/auth');
const { llmLimiter } = require('../middleware/rateLimiter');
const { validate, llmSchemas } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/llm/query
 * @desc    General LLM query with optimization
 * @access  Private
 */
router.post('/query',
    authenticateToken,
    llmLimiter,
    validate(llmSchemas.query),
    asyncHandler(async (req, res) => {
        const options = {
            ...req.body,
            userId: req.user.id
        };

        const response = await llmService.query(options);

        res.json({
            success: true,
            data: {
                content: response.content,
                model: response.model,
                tokensUsed: response.tokensUsed,
                cost: response.cost,
                cached: response.cached,
                processingTime: response.processingTime
            }
        });
    })
);

/**
 * @route   POST /api/llm/semantic-search
 * @desc    Semantic search across logistics data
 * @access  Private
 */
router.post('/semantic-search',
    authenticateToken,
    llmLimiter,
    validate(llmSchemas.semanticSearch),
    asyncHandler(async (req, res) => {
        const { query, category, limit } = req.body;

        // Create embedding for search query
        const embedding = await llmService.createEmbedding(query);

        // Perform semantic search (simplified - in production would use pgvector)
        const searchPrompt = `Search logistics database for: "${query}"
Category: ${category || 'all'}
Provide relevant results from orders, shipments, invoices, and customer data.
Format as JSON array with: {type, id, relevance, summary}`;

        const response = await llmService.query({
            prompt: searchPrompt,
            feature: 'semantic_search',
            maxTokens: 500,
            temperature: 0.2,
            userId: req.user.id
        });

        res.json({
            success: true,
            data: {
                results: response.content,
                embedding: embedding.slice(0, 5), // Just show first 5 dimensions
                model: response.model,
                cost: response.cost
            }
        });
    })
);

/**
 * @route   POST /api/llm/document-generation
 * @desc    Generate documents (packing slips, labels, reports)
 * @access  Private
 */
router.post('/document-generation',
    authenticateToken,
    llmLimiter,
    asyncHandler(async (req, res) => {
        const { documentType, data } = req.body;

        const prompt = `Generate a professional ${documentType} document:
${JSON.stringify(data, null, 2)}

Format as HTML/Markdown suitable for printing.`;

        const response = await llmService.query({
            prompt,
            feature: 'document_generation',
            maxTokens: 1000,
            temperature: 0.3,
            userId: req.user.id
        });

        res.json({
            success: true,
            data: {
                document: response.content,
                model: response.model,
                cost: response.cost
            }
        });
    })
);

/**
 * @route   POST /api/llm/chat
 * @desc    Conversational AI assistant for logistics
 * @access  Private
 */
router.post('/chat',
    authenticateToken,
    llmLimiter,
    asyncHandler(async (req, res) => {
        const { message, context } = req.body;

        if (!message) {
            return res.status(400).json({
                success: false,
                error: 'Message is required'
            });
        }

        const response = await llmService.query({
            prompt: message,
            feature: 'general',
            context,
            maxTokens: 500,
            temperature: 0.7,
            userId: req.user.id
        });

        res.json({
            success: true,
            data: {
                reply: response.content,
                model: response.model,
                tokensUsed: response.tokensUsed,
                cost: response.cost
            }
        });
    })
);

/**
 * @route   GET /api/llm/cost-analytics
 * @desc    Get LLM cost analytics
 * @access  Private
 */
router.get('/cost-analytics',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const { fromDate, toDate, userId } = req.query;

        // Query cost analytics from database
        const db = require('../config/database');
        
        const result = await db.query(`
            SELECT 
                feature,
                model,
                COUNT(*) as request_count,
                SUM(tokens_used) as total_tokens,
                SUM(cost_usd) as total_cost,
                AVG(response_time_ms) as avg_response_time,
                COUNT(*) FILTER (WHERE cached = true) as cached_requests,
                (COUNT(*) FILTER (WHERE cached = true)::float / COUNT(*) * 100) as cache_hit_rate
            FROM llm_interactions
            WHERE created_at BETWEEN COALESCE($1::timestamp, NOW() - INTERVAL '30 days') 
                              AND COALESCE($2::timestamp, NOW())
              ${userId ? 'AND user_id = $3' : ''}
            GROUP BY feature, model
            ORDER BY total_cost DESC
        `, userId ? [fromDate, toDate, userId] : [fromDate, toDate]);

        res.json({
            success: true,
            data: result.rows
        });
    })
);

/**
 * @route   GET /api/llm/budget-status
 * @desc    Check budget status and limits
 * @access  Private
 */
router.get('/budget-status',
    authenticateToken,
    asyncHandler(async (req, res) => {
        const db = require('../config/database');
        
        const result = await db.query(`
            SELECT 
                budget_period,
                budget_limit_usd,
                current_spend_usd,
                (budget_limit_usd - current_spend_usd) as remaining_budget,
                (current_spend_usd / budget_limit_usd * 100) as usage_percentage,
                alert_threshold_usd,
                is_active
            FROM llm_cost_budgets
            WHERE user_id = $1 OR user_id IS NULL
            ORDER BY is_active DESC, budget_period DESC
            LIMIT 1
        `, [req.user.id]);

        if (result.rows.length === 0) {
            return res.json({
                success: true,
                data: {
                    message: 'No budget configured',
                    unlimited: true
                }
            });
        }

        res.json({
            success: true,
            data: result.rows[0]
        });
    })
);

module.exports = router;
