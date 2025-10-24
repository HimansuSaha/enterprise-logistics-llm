# 🚀 Complete Deployment Guide

## Quick Start (5 minutes)

### Prerequisites
- Docker and Docker Compose installed
- Node.js 18+ (for local development)
- PostgreSQL 15+ (if not using Docker)
- OpenAI API key

### Step 1: Clone and Setup

```bash
# Clone the repository
cd enterprise-logistics-llm

# Copy environment file
cp .env.example .env

# Edit .env and add your OpenAI API key
# Required variables:
# - OPENAI_API_KEY=sk-your-key-here
# - DATABASE_URL=postgresql://postgres:postgres@postgres:5432/logistics_db
# - REDIS_URL=redis://redis:6379
```

### Step 2: Start All Services

```bash
# Build and start all containers
docker-compose up --build -d

# Wait for containers to be healthy (30-60 seconds)
docker-compose ps
```

### Step 3: Initialize Database

```bash
# Run migrations
docker-compose exec backend npm run db:migrate

# Seed sample data (optional but recommended)
docker-compose exec backend npm run db:seed
```

### Step 4: Verify Deployment

Open in your browser:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **Grafana**: http://localhost:3030 (admin/admin)
- **Prometheus**: http://localhost:9090
- **PgAdmin**: http://localhost:5050 (admin@admin.com/admin)

### Step 5: Test the Application

```bash
# Health check
curl http://localhost:5000/health

# Create a test order
curl -X POST http://localhost:5000/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": 1,
    "items": [
      {
        "sku": "LAPTOP-001",
        "product_name": "Business Laptop",
        "quantity": 2,
        "unit_price": 1200.00
      }
    ],
    "shipping_address": {
      "street": "123 Main St",
      "city": "San Francisco",
      "state": "CA",
      "zip": "94102",
      "country": "USA"
    },
    "priority": "high"
  }'

# Test LLM integration
curl -X POST http://localhost:5000/api/llm/query \
  -H "Content-Type: application/json" \
  -d '{
    "query": "Show me all pending orders",
    "feature": "semantic_search"
  }'
```

## 📦 Services Overview

| Service | Port | Purpose | Health Check |
|---------|------|---------|--------------|
| Frontend | 3000 | React UI | http://localhost:3000 |
| Backend | 5000 | API Server | http://localhost:5000/health |
| PostgreSQL | 5432 | Database | `docker-compose exec postgres pg_isready` |
| Redis | 6379 | Cache | `docker-compose exec redis redis-cli ping` |
| Prometheus | 9090 | Metrics | http://localhost:9090/-/healthy |
| Grafana | 3030 | Dashboards | http://localhost:3030/api/health |
| PgAdmin | 5050 | DB Admin | http://localhost:5050 |

## 🐳 Docker Commands

### View Logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f postgres
```

### Restart Services
```bash
# Restart all
docker-compose restart

# Restart specific service
docker-compose restart backend
```

### Stop and Clean Up
```bash
# Stop all services
docker-compose down

# Stop and remove volumes (WARNING: deletes data)
docker-compose down -v

# Stop and remove images
docker-compose down --rmi all
```

### Rebuild After Code Changes
```bash
# Rebuild and restart
docker-compose up --build -d

# Rebuild specific service
docker-compose up --build -d backend
```

## 💻 Local Development (Without Docker)

### Backend

```bash
cd backend

# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with your database credentials and OpenAI API key

# Run migrations
npm run db:migrate

# Seed data
npm run db:seed

# Start development server
npm run dev
```

Backend will run on http://localhost:5000

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm start
```

Frontend will run on http://localhost:3000 and proxy API requests to http://localhost:5000

### Database

```bash
# Create database
createdb logistics_db

# Run migrations manually
psql -d logistics_db -f database/migrations/001_create_customers.sql
psql -d logistics_db -f database/migrations/002_create_orders.sql
# ... repeat for all migrations

# Run seeds
psql -d logistics_db -f database/seed/001_customers.seed.sql
psql -d logistics_db -f database/seed/002_3pl_partners.seed.sql
```

## 🔧 Configuration

### Environment Variables

**Backend (.env)**
```env
# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/logistics_db
REDIS_URL=redis://localhost:6379

# OpenAI
OPENAI_API_KEY=sk-your-key-here
OPENAI_ORG_ID=org-your-org-id (optional)

# Server
PORT=5000
NODE_ENV=development

# Security
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRATION=24h

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# LLM Cost Management
LLM_DAILY_BUDGET_USD=10.00
LLM_MONTHLY_BUDGET_USD=250.00
LLM_ALERT_THRESHOLD_PERCENT=80

# Monitoring
PROMETHEUS_PORT=9090
METRICS_ENABLED=true

# Cache
REDIS_CACHE_TTL=3600
REDIS_SESSION_TTL=86400
```

**Frontend (.env)**
```env
# API Configuration
REACT_APP_API_URL=http://localhost:5000

# Feature Flags
REACT_APP_ENABLE_ANALYTICS=true
REACT_APP_ENABLE_LLM_PLAYGROUND=true
```

### Database Connection

```javascript
// backend/src/config/database.js
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
```

### Redis Configuration

```javascript
// backend/src/config/redis.js
const redisClient = createClient({
  url: process.env.REDIS_URL,
  socket: {
    reconnectStrategy: (retries) => {
      if (retries > 10) return new Error('Max retries reached');
      return retries * 100;
    }
  }
});
```

## 📊 Monitoring Setup

### Grafana Dashboards

1. **Access Grafana**: http://localhost:3030
2. **Login**: admin/admin (change on first login)
3. **Import Dashboard**: 
   - Go to Dashboards → Import
   - Upload `monitoring/grafana/dashboards/llm-cost-dashboard.json`

### Prometheus Metrics

Access Prometheus at http://localhost:9090 and query:

```promql
# LLM cost per hour
rate(llm_cost_usd_total[1h])

# Cache hit rate
llm_cache_hits / (llm_cache_hits + llm_cache_misses)

# Request latency p95
histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))

# Error rate
rate(http_request_total{status_code=~"5.."}[5m])
```

### Custom Metrics

The application exposes metrics at http://localhost:5000/metrics:

- `llm_requests_total{feature, model}` - Total LLM requests
- `llm_cost_usd_total{feature, model}` - Total LLM cost
- `llm_response_time_seconds{feature, model}` - Response time histogram
- `llm_tokens_used_total{feature, model, type}` - Token usage
- `llm_cache_hit_rate` - Cache hit rate gauge
- `orders_created_total` - Total orders created
- `shipments_created_total` - Total shipments created
- `invoices_generated_total` - Total invoices generated

## 🔐 Security Checklist

Before deploying to production:

- [ ] Change all default passwords
- [ ] Generate strong JWT secret
- [ ] Enable HTTPS/TLS
- [ ] Configure CORS properly
- [ ] Set up rate limiting
- [ ] Enable audit logging
- [ ] Configure firewall rules
- [ ] Set up backup strategy
- [ ] Enable database encryption at rest
- [ ] Configure secrets management (AWS Secrets Manager, Vault, etc.)
- [ ] Set up monitoring alerts
- [ ] Enable container scanning
- [ ] Configure network policies
- [ ] Set up WAF (Web Application Firewall)
- [ ] Enable DDoS protection

### Secure OpenAI API Key

**DO NOT commit API keys to version control!**

```bash
# Using environment variables
export OPENAI_API_KEY=sk-your-key-here

# Using AWS Secrets Manager
aws secretsmanager get-secret-value --secret-id openai-api-key

# Using HashiCorp Vault
vault kv get secret/openai-api-key
```

## 🚀 Production Deployment

### AWS ECS/Fargate

```bash
# Build and push images
docker build -t your-registry/logistics-backend:latest ./backend
docker push your-registry/logistics-backend:latest

docker build -t your-registry/logistics-frontend:latest ./frontend
docker push your-registry/logistics-frontend:latest

# Deploy using AWS CLI or CDK
aws ecs update-service --cluster logistics-cluster --service backend --force-new-deployment
aws ecs update-service --cluster logistics-cluster --service frontend --force-new-deployment
```

### Kubernetes

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: logistics-backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: logistics-backend
  template:
    metadata:
      labels:
        app: logistics-backend
    spec:
      containers:
      - name: backend
        image: your-registry/logistics-backend:latest
        ports:
        - containerPort: 5000
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: logistics-secrets
              key: database-url
        - name: OPENAI_API_KEY
          valueFrom:
            secretKeyRef:
              name: logistics-secrets
              key: openai-api-key
        resources:
          requests:
            memory: "512Mi"
            cpu: "500m"
          limits:
            memory: "1Gi"
            cpu: "1000m"
        livenessProbe:
          httpGet:
            path: /health
            port: 5000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /ready
            port: 5000
          initialDelaySeconds: 5
          periodSeconds: 5
```

Deploy:
```bash
kubectl apply -f k8s/
kubectl rollout status deployment/logistics-backend
```

## 🧪 Testing

### Backend Tests

```bash
cd backend

# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run integration tests
npm run test:integration

# Test specific endpoint
curl -X POST http://localhost:5000/api/orders/123/cancel
```

### Frontend Tests

```bash
cd frontend

# Run all tests
npm test

# Run with coverage
npm run test:coverage

# E2E tests (if configured)
npm run test:e2e
```

### Load Testing

```bash
# Install k6
brew install k6  # macOS
# or download from https://k6.io

# Run load test
k6 run load-tests/orders.js

# Run with VUs (Virtual Users)
k6 run --vus 100 --duration 30s load-tests/api-endpoints.js
```

## 📈 Scaling

### Horizontal Scaling

```bash
# Docker Compose (limited)
docker-compose up --scale backend=3

# Kubernetes
kubectl scale deployment logistics-backend --replicas=5
```

### Database Optimization

```sql
-- Add indexes for frequently queried columns
CREATE INDEX idx_orders_customer_id ON orders(customer_id);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_shipments_status ON shipments(status);

-- Enable query optimization
ANALYZE orders;
ANALYZE shipments;
ANALYZE invoices;
```

### Redis Cache Optimization

```javascript
// Increase cache TTL for stable data
await redis.setEx('customer:123', 3600, JSON.stringify(customer));

// Use Redis clustering for high availability
const cluster = new Redis.Cluster([
  { host: 'redis-1', port: 6379 },
  { host: 'redis-2', port: 6379 },
  { host: 'redis-3', port: 6379 },
]);
```

## 🐛 Troubleshooting

### Backend won't start

```bash
# Check logs
docker-compose logs backend

# Common issues:
# 1. Database connection - verify DATABASE_URL
# 2. Redis connection - verify REDIS_URL
# 3. Missing migrations - run npm run db:migrate
# 4. Port conflict - change PORT in .env
```

### Frontend can't connect to API

```bash
# Verify backend is running
curl http://localhost:5000/health

# Check proxy configuration in frontend/package.json
"proxy": "http://localhost:5000"

# Verify CORS settings in backend
cors({
  origin: 'http://localhost:3000',
  credentials: true
})
```

### Database migration fails

```bash
# Check migration status
docker-compose exec backend npm run db:migrate:status

# Rollback last migration
docker-compose exec backend npm run db:migrate:down

# Re-run migration
docker-compose exec backend npm run db:migrate
```

### LLM requests failing

```bash
# Verify OpenAI API key
curl https://api.openai.com/v1/models \
  -H "Authorization: Bearer $OPENAI_API_KEY"

# Check budget limits
curl http://localhost:5000/api/llm/budget-status

# View LLM error logs
docker-compose logs backend | grep "LLM_ERROR"
```

### High costs

```bash
# Check current spend
curl http://localhost:5000/api/llm/cost-analytics

# Review cache hit rate (target: >70%)
# If low, increase cache TTL or improve semantic matching

# Review model selection
# Ensure simple queries use gpt-3.5-turbo, not gpt-4

# Enable cost alerts
export LLM_ALERT_THRESHOLD_PERCENT=80
```

## 📚 Additional Resources

- **Backend README**: `backend/README.md`
- **Frontend README**: `frontend/README.md`
- **Database Schema**: `database/migrations/`
- **API Documentation**: http://localhost:5000/api-docs
- **Monitoring Guide**: `monitoring/README.md`
- **Medium Article**: `MEDIUM_ARTICLE_LLM_INTEGRATION.md`

## 🆘 Support

For issues and questions:

1. Check the troubleshooting section above
2. Review application logs: `docker-compose logs -f`
3. Check monitoring dashboards for anomalies
4. Review the Medium article for detailed explanations

## 🎉 Success Metrics

Your deployment is successful when:

- ✅ All services are healthy in `docker-compose ps`
- ✅ Frontend loads at http://localhost:3000
- ✅ API responds at http://localhost:5000/health
- ✅ Database has sample data
- ✅ LLM queries return responses
- ✅ Grafana dashboards show metrics
- ✅ Cache hit rate is >50%
- ✅ All API endpoints return 200 OK

---

**Happy Deploying! 🚀**
