// LLM Service - Complete implementation with all optimization patterns
const OpenAI = require('openai');
const crypto = require('crypto');
const db = require('../config/database');
const { setCache, getCache } = require('../config/redis');
const { metrics } = require('../utils/monitoring/metrics');
const winston = require('winston');

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.json(),
    transports: [new winston.transports.Console()]
});

class LLMService {
    constructor() {
        this.openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
        });
        
        // Pricing per 1K tokens (as of 2025)
        this.pricing = {
            'gpt-4-turbo': { prompt: 0.01, completion: 0.03 },
            'gpt-4': { prompt: 0.03, completion: 0.06 },
            'gpt-3.5-turbo': { prompt: 0.0015, completion: 0.002 },
            'text-embedding-3-small': { prompt: 0.00002, completion: 0 },
        };
        
        // System prompts for different features
        this.systemPrompts = {
            semantic_search: `You are a logistics database query assistant. 
                Convert natural language queries into structured search parameters.
                Focus on: orders, shipments, invoices, customers, 3PL partners.
                Output valid JSON only with structure:
                {
                    "entity_type": "order|shipment|invoice|customer",
                    "filters": {...},
                    "sort_by": "field_name",
                    "order": "asc|desc",
                    "limit": 50
                }`,
            
            document_generation: `You are a professional business communication writer.
                Generate clear, concise, and professional content for logistics documents.
                Be factual, include all relevant details, maintain professional tone.`,
            
            anomaly_detection: `You are a logistics analytics expert specializing in risk assessment.
                Analyze patterns, identify anomalies, predict potential issues.
                Output JSON with: risk_score (0-1), factors, recommended_actions.`,
            
            route_optimization: `You are a shipping optimization specialist.
                Analyze shipping options considering cost, speed, reliability, and constraints.
                Provide clear recommendations with detailed reasoning.
                Output JSON format.`,
            
            invoice_summary: `You are a financial document summarizer for B2B invoices.
                Create concise, accurate summaries highlighting key information.
                Professional business language only.`,
        };
    }

    /**
     * Main query method with full optimization stack
     */
    async query(options) {
        const {
            prompt,
            feature,
            userId = 'system',
            temperature = 0.7,
            maxTokens = 1000,
            forceModel = null,
            sessionId = null,
        } = options;
        
        const startTime = Date.now();
        
        try {
            // Step 1: Security - Validate and sanitize
            const sanitized = this.sanitizePrompt(prompt);
            if (sanitized.blocked) {
                throw new Error(`Prompt blocked: ${sanitized.reason}`);
            }
            
            // Step 2: Check budget limits
            await this.checkBudgetLimits(feature, userId);
            
            // Step 3: Try cache first (70% cost savings!)
            const cacheKey = this.generateCacheKey(sanitized.prompt, feature, temperature);
            const cached = await this.getCachedResponse(cacheKey);
            
            if (cached) {
                metrics.llmRequests.inc({ feature, model: cached.model, cached: 'true' });
                
                await this.logInteraction({
                    userId,
                    sessionId,
                    feature,
                    originalPrompt: prompt,
                    sanitizedPrompt: sanitized.prompt,
                    model: cached.model,
                    response: cached.response,
                    wasCached: true,
                    responseTime: Date.now() - startTime,
                    cost: 0,
                    detectedPII: sanitized.detectedPII,
                });
                
                return {
                    response: cached.response,
                    cached: true,
                    model: cached.model,
                    cost: 0,
                    responseTime: Date.now() - startTime,
                };
            }
            
            // Step 4: Select optimal model (cost optimization)
            const model = forceModel || this.selectModel(sanitized.prompt, feature);
            
            // Step 5: Call OpenAI API
            const completion = await this.openai.chat.completions.create({
                model,
                messages: [
                    { 
                        role: 'system', 
                        content: this.systemPrompts[feature] || 'You are a helpful AI assistant for logistics.'
                    },
                    { 
                        role: 'user', 
                        content: sanitized.prompt 
                    },
                ],
                temperature,
                max_tokens: maxTokens,
            });
            
            const response = completion.choices[0].message.content;
            const usage = completion.usage;
            
            // Step 6: Calculate cost
            const cost = this.calculateCost(model, usage.prompt_tokens, usage.completion_tokens);
            
            // Step 7: Cache the response
            await this.cacheResponse(cacheKey, {
                response,
                model,
                tokens: usage.total_tokens,
                feature,
                prompt: sanitized.prompt,
            });
            
            // Step 8: Log interaction
            await this.logInteraction({
                userId,
                sessionId,
                feature,
                originalPrompt: prompt,
                sanitizedPrompt: sanitized.prompt,
                model,
                temperature,
                maxTokens,
                promptTokens: usage.prompt_tokens,
                completionTokens: usage.completion_tokens,
                totalTokens: usage.total_tokens,
                response,
                wasCached: false,
                responseTime: Date.now() - startTime,
                cost,
                detectedPII: sanitized.detectedPII,
            });
            
            // Step 9: Update metrics
            metrics.llmRequests.inc({ feature, model, cached: 'false' });
            metrics.llmCost.inc({ feature, model }, cost);
            metrics.llmLatency.observe({ feature, model, cached: 'false' }, (Date.now() - startTime) / 1000);
            metrics.llmTokens.inc({ feature, model, type: 'prompt' }, usage.prompt_tokens);
            metrics.llmTokens.inc({ feature, model, type: 'completion' }, usage.completion_tokens);
            
            return {
                response,
                cached: false,
                model,
                cost,
                tokens: usage.total_tokens,
                responseTime: Date.now() - startTime,
            };
            
        } catch (error) {
            logger.error('LLM query error:', { error: error.message, feature, userId });
            
            // Log error
            await this.logInteraction({
                userId,
                sessionId,
                feature,
                originalPrompt: prompt,
                hasError: true,
                errorMessage: error.message,
                responseTime: Date.now() - startTime,
            });
            
            metrics.llmErrors.inc({ feature, error_type: error.constructor.name });
            throw error;
        }
    }

    /**
     * Security: Sanitize prompts and detect PII
     */
    sanitizePrompt(prompt) {
        const piiPatterns = {
            email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
            phone: /\b(\+?1?[-.]?)?\(?([0-9]{3})\)?[-.]?([0-9]{3})[-.]?([0-9]{4})\b/g,
            ssn: /\b\d{3}-\d{2}-\d{4}\b/g,
            creditCard: /\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g,
            ipAddress: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
        };
        
        let sanitized = prompt;
        let detectedPII = [];
        
        for (const [type, pattern] of Object.entries(piiPatterns)) {
            if (pattern.test(sanitized)) {
                detectedPII.push(type);
                sanitized = sanitized.replace(pattern, `[${type.toUpperCase()}_REDACTED]`);
            }
        }
        
        // Check for SQL injection attempts
        const sqlInjectionPatterns = [
            /(\bUNION\b|\bSELECT\b|\bDROP\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b)/i,
            /--/,
            /;[\s]*DROP/i,
        ];
        
        const hasSQLInjection = sqlInjectionPatterns.some(pattern => pattern.test(prompt));
        
        // Check for prompt injection
        const promptInjectionPatterns = [
            /ignore (previous|all|above) instructions/i,
            /disregard (all|previous|system)/i,
            /forget (everything|all|previous)/i,
            /you are now a/i,
            /\[SYSTEM\]|\[INST\]|\[\/INST\]/i,
        ];
        
        const hasPromptInjection = promptInjectionPatterns.some(pattern => pattern.test(prompt));
        
        if (hasSQLInjection) {
            return { prompt: sanitized, blocked: true, reason: 'SQL injection attempt detected', detectedPII };
        }
        
        if (hasPromptInjection) {
            return { prompt: sanitized, blocked: true, reason: 'Prompt injection attempt detected', detectedPII };
        }
        
        return { prompt: sanitized, blocked: false, detectedPII };
    }

    /**
     * Cost Control: Check budget limits before API call
     */
    async checkBudgetLimits(feature, userId) {
        try {
            const result = await db.query(`
                SELECT can_proceed, reason, current_spend, budget_limit
                FROM check_budget_limits($1, $2, $3)
            `, [feature, userId, 0.10]);
            
            if (result.rows.length === 0) {
                return; // No budget limits configured
            }
            
            const budget = result.rows[0];
            
            if (!budget.can_proceed) {
                throw new Error(`Budget limit exceeded: ${budget.reason}. Current: $${budget.current_spend}, Limit: $${budget.budget_limit}`);
            }
        } catch (error) {
            if (error.message.includes('Budget limit exceeded')) {
                throw error;
            }
            // If function doesn't exist or other DB error, log and continue
            logger.warn('Budget check failed, continuing:', error.message);
        }
    }

    /**
     * Cost Optimization: Intelligent model selection
     */
    selectModel(prompt, feature) {
        const complexity = this.assessComplexity(prompt);
        
        // Route based on complexity score
        if (complexity.score < 0.3) {
            return 'gpt-3.5-turbo'; // Simple: ~$0.002 per request
        } else if (complexity.score < 0.7) {
            return 'gpt-4-turbo'; // Medium: ~$0.02 per request
        } else {
            return 'gpt-4'; // Complex: ~$0.06 per request
        }
    }

    assessComplexity(prompt) {
        let score = 0;
        
        // Long prompts are usually more complex
        if (prompt.length > 500) score += 0.3;
        if (prompt.length > 1000) score += 0.2;
        
        // Multiple questions increase complexity
        const questionCount = (prompt.match(/\?/g) || []).length;
        score += Math.min(questionCount * 0.15, 0.3);
        
        // Keywords indicating analysis needs
        const complexKeywords = [
            'analyze', 'predict', 'compare', 'optimize', 'recommend',
            'strategy', 'pattern', 'trend', 'calculate', 'evaluate'
        ];
        const hasComplexKeywords = complexKeywords.some(kw => 
            prompt.toLowerCase().includes(kw)
        );
        if (hasComplexKeywords) score += 0.4;
        
        return { score: Math.min(score, 1.0) };
    }

    /**
     * Performance: Multi-layer caching
     */
    async getCachedResponse(cacheKey) {
        // Layer 1: Redis (ultra-fast, ~1ms)
        const redisCache = await getCache(`llm:${cacheKey}`);
        if (redisCache) {
            logger.debug('Cache hit: Redis', { cacheKey });
            return redisCache;
        }
        
        // Layer 2: PostgreSQL (fast, ~10ms)
        try {
            const dbCache = await db.query(`
                SELECT cached_response, model_used, response_tokens
                FROM llm_cache
                WHERE cache_key = $1
                  AND is_active = TRUE
                  AND expires_at > NOW()
            `, [cacheKey]);
            
            if (dbCache.rows.length > 0) {
                const cached = dbCache.rows[0];
                logger.debug('Cache hit: PostgreSQL', { cacheKey });
                
                // Update hit count
                await db.query(`
                    UPDATE llm_cache 
                    SET hit_count = hit_count + 1, 
                        last_hit_at = NOW()
                    WHERE cache_key = $1
                `, [cacheKey]);
                
                // Warm Redis cache
                const cacheData = {
                    response: cached.cached_response,
                    model: cached.model_used,
                };
                await setCache(`llm:${cacheKey}`, cacheData, 3600);
                
                return cacheData;
            }
        } catch (error) {
            logger.error('Cache lookup error:', error.message);
        }
        
        return null;
    }

    async cacheResponse(cacheKey, data) {
        const ttl = 86400; // 24 hours
        const expiresAt = new Date(Date.now() + ttl * 1000);
        
        try {
            // Cache in PostgreSQL
            await db.query(`
                INSERT INTO llm_cache (
                    cache_key, feature_name, normalized_prompt, 
                    prompt_hash, cached_response, model_used, 
                    response_tokens, expires_at, ttl_seconds
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                ON CONFLICT (cache_key) DO UPDATE SET
                    cached_response = EXCLUDED.cached_response,
                    hit_count = llm_cache.hit_count + 1,
                    updated_at = NOW()
            `, [
                cacheKey,
                data.feature,
                data.prompt,
                crypto.createHash('sha256').update(data.prompt).digest('hex'),
                data.response,
                data.model,
                data.tokens,
                expiresAt,
                ttl
            ]);
            
            // Cache in Redis
            await setCache(`llm:${cacheKey}`, {
                response: data.response,
                model: data.model,
            }, ttl);
            
            logger.debug('Response cached', { cacheKey, feature: data.feature });
        } catch (error) {
            logger.error('Cache write error:', error.message);
        }
    }

    generateCacheKey(prompt, feature, temperature) {
        // Normalize prompt for better cache hits
        const normalized = prompt
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();
        
        return crypto
            .createHash('md5')
            .update(`${feature}:${normalized}:${temperature}`)
            .digest('hex');
    }

    /**
     * Calculate API cost
     */
    calculateCost(model, promptTokens, completionTokens) {
        const pricing = this.pricing[model] || this.pricing['gpt-3.5-turbo'];
        
        const promptCost = (promptTokens / 1000) * pricing.prompt;
        const completionCost = (completionTokens / 1000) * pricing.completion;
        
        return promptCost + completionCost;
    }

    /**
     * Comprehensive logging for debugging and analytics
     */
    async logInteraction(data) {
        try {
            await db.query(`
                INSERT INTO llm_interactions (
                    user_id, session_id, feature_name, operation_type,
                    original_prompt, sanitized_prompt,
                    model_used, model_selected_by, temperature, max_tokens,
                    prompt_tokens, response_tokens, total_tokens,
                    response_text, was_cached, response_time_ms,
                    prompt_cost_usd, completion_cost_usd, total_cost_usd,
                    has_error, error_message, ip_address
                ) VALUES (
                    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22
                )
            `, [
                data.userId,
                data.sessionId,
                data.feature,
                'completion',
                data.originalPrompt,
                data.sanitizedPrompt,
                data.model || 'unknown',
                'auto',
                data.temperature || null,
                data.maxTokens || null,
                data.promptTokens || 0,
                data.completionTokens || 0,
                data.totalTokens || 0,
                data.response || null,
                data.wasCached || false,
                data.responseTime,
                data.cost ? data.cost * 0.33 : 0,
                data.cost ? data.cost * 0.67 : 0,
                data.cost || 0,
                data.hasError || false,
                data.errorMessage || null,
                data.ipAddress || null
            ]);
        } catch (error) {
            logger.error('Failed to log interaction:', error.message);
        }
    }

    /**
     * Create text embedding for semantic search
     */
    async createEmbedding(text) {
        try {
            const response = await this.openai.embeddings.create({
                model: 'text-embedding-3-small',
                input: text,
            });
            
            return response.data[0].embedding;
        } catch (error) {
            logger.error('Embedding creation error:', error);
            throw error;
        }
    }
}

module.exports = new LLMService();
