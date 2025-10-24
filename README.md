# Enterprise Logistics Platform with LLM Integration

A production-ready logistics management system demonstrating **enterprise-grade LLM integration** with security, cost optimization, and performance patterns.

![Node.js](https://img.shields.io/badge/Node.js-18+-green)
![React](https://img.shields.io/badge/React-18-blue)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-blue)
![OpenAI](https://img.shields.io/badge/OpenAI-GPT--4-orange)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ED)

## ⚡ Quick Start

```bash
# 1. Clone and navigate
cd enterprise-logistics-llm

# 2. Set up environment
cp .env.example .env
# Edit .env and add your OpenAI API key

# 3. Start everything
docker-compose up --build -d

# 4. Initialize database
docker-compose exec backend npm run db:migrate
docker-compose exec backend npm run db:seed

# 5. Open the application
# Frontend: http://localhost:3000
# API: http://localhost:5000
# Grafana: http://localhost:3030 (admin/admin)
# Prometheus: http://localhost:9090
```

## 🎯 What This Demonstrates

### LLM Integration Patterns

1. **Semantic Search** - Natural language queries across orders, shipments, invoices
2. **Smart Query Optimization** - LLM analyzes complex queries and generates optimized SQL
3. **Document Generation** - Automated invoice summaries, shipment reports, customer communications
4. **Intelligent Routing** - LLM suggests optimal 3PL partners based on context
5. **Anomaly Detection** - Pattern recognition in shipment delays and cost overruns
6. **Customer Support Bot** - Context-aware responses with order history

### Cost Optimization Strategies

- **Response Caching** - Redis-based semantic caching reduces API calls by ~70%
- **Model Selection** - Routes queries to GPT-3.5-turbo vs GPT-4 based on complexity
- **Token Optimization** - Prompt compression and context window management
- **Batch Processing** - Aggregates similar requests to reduce API calls
- **Rate Limiting** - Per-user and per-endpoint limits prevent cost overruns
- **Cost Tracking** - Real-time monitoring of LLM usage and expenses

### Security Features

- **Input Validation** - SQL injection and prompt injection prevention
- **PII Masking** - Automatic detection and masking of sensitive data in LLM prompts
- **Role-Based Access** - JWT authentication with granular permissions
- **Audit Logging** - Complete trail of all LLM interactions
- **Rate Limiting** - Protects against abuse and DDoS
- **Secure API Keys** - Vault integration for secret management

### Performance Patterns

- **Connection Pooling** - Optimized PostgreSQL connections
- **Query Optimization** - Indexed searches and materialized views
- **Caching Strategy** - Multi-layer caching (Redis + in-memory)
- **Async Processing** - Background jobs for heavy LLM operations
- **Circuit Breaker** - Prevents cascade failures when LLM API is down
- **Load Balancing** - Distributes requests across multiple service instances

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        React Frontend                           │
│  (Orders, Shipments, Invoices, Analytics, LLM Chat Interface)  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      API Gateway (Express)                      │
│              (Auth, Rate Limiting, Request Routing)             │
└─────────────────────────────────────────────────────────────────┘
         │              │              │              │
         ▼              ▼              ▼              ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│Order Service │ │Shipment Svc  │ │Invoice Svc   │ │  LLM Service │
│              │ │              │ │              │ │              │
│- CRUD Ops    │ │- Tracking    │ │- Generation  │ │- Query       │
│- Validation  │ │- 3PL API     │ │- PDF Export  │ │- Analysis    │
│- Status Mgmt │ │- Real-time   │ │- Email       │ │- Caching     │
└──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘
         │              │              │              │
         └──────────────┴──────────────┴──────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     PostgreSQL Database                         │
│  (orders, shipments, invoices, customers, 3pl_partners,        │
│   llm_interactions, cost_tracking, audit_logs)                 │
└─────────────────────────────────────────────────────────────────┘

┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐
│    Redis     │  │ OpenAI API   │  │   External 3PL APIs      │
│  (Caching)   │  │ (GPT-3.5/4)  │  │  (FedEx, UPS, DHL, etc)  │
└──────────────┘  └──────────────┘  └──────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                  Observability Stack                            │
│                                                                 │
│  Prometheus → Metrics Collection                               │
│  Grafana → Dashboards (Performance, Cost, LLM Usage)          │
│  OpenTelemetry → Distributed Tracing                          │
│  ELK Stack → Centralized Logging                              │
└─────────────────────────────────────────────────────────────────┘
```

## 📊 Key Features

### Logistics Operations

- **Order Management**: Create, track, and manage customer orders
- **Shipment Tracking**: Real-time tracking with 3PL integration (FedEx, UPS, DHL)
- **Invoice Generation**: Automated billing with PDF export
- **Customer Portal**: Self-service tracking and order history
- **3PL Partner Management**: Multi-carrier comparison and selection

### LLM-Powered Features

- **Natural Language Queries**: "Show me all delayed shipments to California this month"
- **Smart Search**: Semantic search across orders, customers, and shipments
- **Predictive Analytics**: "Which orders are at risk of delay?"
- **Document Summarization**: Automatic generation of shipment reports
- **Cost Optimization**: "Find the cheapest route for this shipment"
- **Customer Communication**: AI-generated status updates and notifications

### Monitoring & Analytics

- **Real-Time Dashboards**: Grafana dashboards for all metrics
- **LLM Cost Tracking**: Track API usage, token consumption, and costs
- **Performance Monitoring**: Response times, cache hit rates, error rates
- **Business Analytics**: Order trends, revenue metrics, shipment KPIs
- **Audit Trails**: Complete logging of all operations and LLM interactions

## 📁 Project Structure

```
enterprise-logistics-llm/
├── backend/
│   ├── src/
│   │   ├── services/
│   │   │   ├── order.service.js          # Order management logic
│   │   │   ├── shipment.service.js       # Shipment tracking
│   │   │   ├── invoice.service.js        # Invoice generation
│   │   │   ├── llm.service.js            # LLM integration hub
│   │   │   ├── cache.service.js          # Redis caching
│   │   │   └── analytics.service.js      # Business intelligence
│   │   ├── routes/
│   │   │   ├── orders.routes.js
│   │   │   ├── shipments.routes.js
│   │   │   ├── invoices.routes.js
│   │   │   ├── llm.routes.js
│   │   │   └── analytics.routes.js
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js        # JWT authentication
│   │   │   ├── rateLimit.middleware.js   # Rate limiting
│   │   │   ├── validation.middleware.js  # Input validation
│   │   │   ├── piiMasking.middleware.js  # PII protection
│   │   │   └── tracing.middleware.js     # OpenTelemetry
│   │   ├── models/
│   │   │   └── database.js               # PostgreSQL models
│   │   ├── utils/
│   │   │   ├── llm/
│   │   │   │   ├── openai.client.js      # OpenAI API client
│   │   │   │   ├── promptEngineering.js  # Prompt templates
│   │   │   │   ├── costOptimizer.js      # Model selection logic
│   │   │   │   ├── tokenCounter.js       # Token management
│   │   │   │   └── embeddingCache.js     # Vector caching
│   │   │   ├── security/
│   │   │   │   ├── inputSanitizer.js     # Prevent injections
│   │   │   │   ├── piiDetector.js        # PII identification
│   │   │   │   └── auditLogger.js        # Security logging
│   │   │   └── monitoring/
│   │   │       ├── metrics.js            # Prometheus metrics
│   │   │       ├── tracer.js             # OpenTelemetry setup
│   │   │       └── logger.js             # Winston logger
│   │   └── server.js
│   ├── database/
│   │   ├── migrations/
│   │   │   ├── 001_create_customers.sql
│   │   │   ├── 002_create_orders.sql
│   │   │   ├── 003_create_shipments.sql
│   │   │   ├── 004_create_invoices.sql
│   │   │   ├── 005_create_3pl_partners.sql
│   │   │   ├── 006_create_llm_interactions.sql
│   │   │   ├── 007_create_cost_tracking.sql
│   │   │   ├── 008_create_audit_logs.sql
│   │   │   └── 009_create_indexes.sql
│   │   └── seeds/
│   │       ├── customers.seed.sql
│   │       ├── 3pl_partners.seed.sql
│   │       └── sample_orders.seed.sql
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── components/
│   │   │   └── Layout/
│   │   │       └── Layout.js         # Main layout with navigation
│   │   ├── pages/
│   │   │   ├── Dashboard.js          # Overview dashboard
│   │   │   ├── Orders.js             # Orders list
│   │   │   ├── OrderDetail.js        # Order details
│   │   │   ├── Shipments.js          # Shipments list
│   │   │   ├── ShipmentDetail.js     # Shipment tracking
│   │   │   ├── Invoices.js           # Invoices list
│   │   │   ├── InvoiceDetail.js      # Invoice details
│   │   │   ├── Analytics.js          # Business analytics
│   │   │   ├── LLMPlayground.js      # Natural language interface
│   │   │   └── CostMonitoring.js     # LLM cost dashboard
│   │   ├── services/
│   │   │   └── api.js                # API client
│   │   ├── store/
│   │   │   └── authStore.js          # Authentication state
│   │   ├── App.js                    # Main app component
│   │   ├── index.js                  # Entry point
│   │   └── index.css                 # Global styles
│   ├── package.json
│   └── README.md
├── monitoring/
│   ├── prometheus/
│   │   └── prometheus.yml
│   ├── grafana/
│   │   ├── dashboards/
│   │   │   ├── application-performance.json
│   │   │   ├── llm-cost-tracking.json
│   │   │   ├── business-metrics.json
│   │   │   └── security-audit.json
│   │   └── datasources/
│   │       └── prometheus.yml
│   └── elk/
│       └── logstash.conf
├── docker-compose.yml
├── .env.example
├── ARCHITECTURE.md              # Detailed architecture guide
├── LLM_INTEGRATION_GUIDE.md    # LLM patterns and best practices
├── COST_OPTIMIZATION.md         # Cost reduction strategies
├── SECURITY.md                  # Security implementation details
└── README.md
```

## 🔐 Security Features

### Authentication & Authorization
- JWT-based authentication with refresh tokens
- Role-based access control (RBAC)
- API key management for 3PL integrations
- Secure session handling

### Input Validation & Sanitization
```javascript
// Prevents SQL injection and prompt injection
app.use(validateInput);
app.use(sanitizePrompts);
```

### PII Protection
```javascript
// Automatically masks sensitive data before LLM calls
const maskedPrompt = piiMasker.mask(userQuery);
// Example: "Show orders for john.doe@example.com" 
//       → "Show orders for [EMAIL_REDACTED]"
```

### Audit Logging
Every LLM interaction is logged:
- User ID and IP address
- Original prompt and masked prompt
- Response summary
- Cost and tokens used
- Timestamp and duration

## 💰 Cost Optimization

### Intelligent Model Selection
```javascript
// Automatically routes to cheapest suitable model
const modelSelector = {
  simpleQuery: 'gpt-3.5-turbo',      // $0.0015/1K tokens
  complexAnalysis: 'gpt-4-turbo',    // $0.01/1K tokens
  embedding: 'text-embedding-3-small' // $0.00002/1K tokens
};
```

### Semantic Caching
```javascript
// 70% cache hit rate = 70% cost reduction
const cachedResponse = await semanticCache.get(query);
if (cachedResponse) return cachedResponse; // No API call!
```

### Token Management
- Prompt compression reduces tokens by ~30%
- Context window optimization
- Response truncation for summaries
- Batch processing for bulk operations

### Cost Dashboard
Real-time monitoring:
- Total spend per day/week/month
- Cost per feature (search, generation, analysis)
- Cost per user
- Projected monthly spend
- Budget alerts

## 📈 Performance Monitoring

### Prometheus Metrics
```javascript
// Custom metrics tracked
- llm_api_calls_total
- llm_response_time_seconds
- llm_tokens_used_total
- llm_cost_usd_total
- cache_hit_rate
- query_latency_seconds
- error_rate_total
```

### Grafana Dashboards

1. **Application Performance**
   - Request throughput
   - Response times (p50, p95, p99)
   - Error rates
   - Cache hit rates

2. **LLM Cost Tracking**
   - Real-time cost meters
   - Cost breakdown by feature
   - Token usage trends
   - Model distribution

3. **Business Metrics**
   - Order volume
   - Revenue trends
   - Shipment status distribution
   - Customer satisfaction scores

4. **Security Audit**
   - Failed authentication attempts
   - Rate limit violations
   - PII masking events
   - Suspicious query patterns

## 🚀 Deployment

### Local Development
```bash
docker-compose up --build
```

### Production (Kubernetes)
```bash
kubectl apply -f k8s/
```

### Environment Variables
```env
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/logistics
REDIS_URL=redis://localhost:6379

# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_ORG_ID=org-...

# Security
JWT_SECRET=your-secret-key
ENCRYPTION_KEY=your-encryption-key

# Monitoring
PROMETHEUS_PORT=9090
GRAFANA_PORT=3030

# Cost Limits
DAILY_COST_LIMIT_USD=100
MONTHLY_COST_LIMIT_USD=2000
```

## 📚 API Documentation

### LLM-Powered Endpoints

```http
POST /api/llm/query
Content-Type: application/json

{
  "query": "Show me all delayed shipments to California this month",
  "context": "orders",
  "maxCost": 0.05
}
```

```http
POST /api/llm/analyze
Content-Type: application/json

{
  "type": "anomaly_detection",
  "data": { "shipmentId": "SHP-12345" }
}
```

```http
POST /api/llm/generate
Content-Type: application/json

{
  "type": "invoice_summary",
  "invoiceId": "INV-67890"
}
```

Full API documentation available at: http://localhost:5000/api-docs

## 🎨 Frontend Features

### Built with Modern Stack
- **React 18**: Latest React with concurrent features
- **Material-UI 5**: Professional component library
- **React Query**: Powerful data synchronization
- **Zustand**: Lightweight state management
- **Recharts**: Beautiful data visualization
- **React Router 6**: Client-side routing

### Pages & Features

#### Dashboard
- Real-time metrics cards (Orders, Shipments, Revenue, LLM Cost)
- Budget monitoring with visual alerts
- Interactive charts (PieChart, BarChart)
- Quick navigation to all sections

#### Order Management
- Searchable order list with status filters
- Color-coded status chips (pending, confirmed, shipped, delivered, cancelled)
- Priority indicators (urgent, high)
- Detailed order view with line items
- Customer and shipping information

#### Shipment Tracking
- Real-time tracking with status updates
- Carrier information (FedEx, UPS, DHL, USPS, etc.)
- Anomaly detection indicators
- Material-UI Timeline for tracking events
- Current location and estimated delivery

#### Invoice Management
- Searchable invoice list with overdue highlighting
- Payment status tracking with color coding
- AI-generated invoice summaries
- Detailed financial breakdown
- Payment history tracking

#### Analytics Dashboard
- Revenue trends with AreaChart
- Order status distribution (PieChart)
- Performance metrics (delivery rate, collection rate)
- Revenue breakdown by status
- Key business indicators

#### LLM Playground
- Interactive prompt interface
- Example prompts to get started
- Real-time budget status display
- Response rendering with Markdown support
- Metadata display (model used, cost, tokens, cache status)

#### Cost Monitoring
- LLM cost breakdown by feature and model
- Budget utilization with progress bars
- Cache hit rate tracking
- Detailed cost table with optimization metrics
- Cost optimization recommendations

### UI/UX Features
- **Responsive Design**: Works on mobile, tablet, and desktop
- **Real-time Updates**: Auto-refresh every 30 seconds
- **Toast Notifications**: Success/error feedback
- **Loading States**: Skeletons and spinners
- **Error Handling**: Graceful error messages
- **Dark Mode Ready**: Theme customization support

## 🎓 Learning Resources

- **ARCHITECTURE.md** - System design and component interactions
- **LLM_INTEGRATION_GUIDE.md** - LLM patterns and implementation details
- **COST_OPTIMIZATION.md** - Strategies to reduce LLM costs by 80%
- **SECURITY.md** - Security best practices and threat mitigation
- **MONITORING.md** - Observability setup and dashboard guide

## 🤝 Contributing

This is a demonstration project for the Medium article: **"Integrating Large Language Models into Enterprise Applications: Security, Cost Optimization, and Performance Patterns"**

## 📄 License

MIT License - Feel free to use this as a template for your enterprise applications

## 🔗 Related Resources

- [OpenAI API Documentation](https://platform.openai.com/docs)
- [PostgreSQL Best Practices](https://wiki.postgresql.org/wiki/Performance_Optimization)
- [Prometheus Monitoring](https://prometheus.io/docs/)
- [OpenTelemetry Tracing](https://opentelemetry.io/docs/)

---

**Built with ❤️ to demonstrate enterprise-grade LLM integration patterns**
