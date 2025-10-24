# ✅ Quick Start Checklist

Use this checklist to get the application running in 5 minutes!

## Prerequisites Check

- [ ] Docker installed: `docker --version`
- [ ] Docker Compose installed: `docker-compose --version`
- [ ] OpenAI API key obtained from https://platform.openai.com/api-keys
- [ ] At least 4GB RAM available for Docker
- [ ] Ports available: 3000, 5000, 5432, 6379, 9090, 3030, 5050

## Setup Steps

### 1. Initial Setup
- [ ] Navigate to project directory: `cd enterprise-logistics-llm`
- [ ] Copy environment file: `cp .env.example .env`
- [ ] Edit `.env` and add your OpenAI API key
- [ ] Verify `.env` has `OPENAI_API_KEY=sk-...`

### 2. Start Services
- [ ] Build and start all containers: `docker-compose up --build -d`
- [ ] Wait 30-60 seconds for all services to be healthy
- [ ] Check service status: `docker-compose ps`
- [ ] All services should show "healthy" status

### 3. Initialize Database
- [ ] Run migrations: `docker-compose exec backend npm run db:migrate`
- [ ] Seed sample data: `docker-compose exec backend npm run db:seed`
- [ ] Verify migrations: `docker-compose exec backend npm run db:migrate:status`

### 4. Verify Deployment

#### Backend Health
- [ ] API health: `curl http://localhost:5000/health`
  - Should return: `{"status":"ok","timestamp":"..."}`
- [ ] API ready: `curl http://localhost:5000/ready`
- [ ] Metrics endpoint: `curl http://localhost:5000/metrics`

#### Frontend
- [ ] Open browser: http://localhost:3000
- [ ] Dashboard page loads
- [ ] No console errors in browser DevTools

#### Database
- [ ] PostgreSQL ready: `docker-compose exec postgres pg_isready`
- [ ] Should return: `postgres:5432 - accepting connections`

#### Redis
- [ ] Redis ready: `docker-compose exec redis redis-cli ping`
- [ ] Should return: `PONG`

#### Monitoring
- [ ] Grafana: http://localhost:3030 (login: admin/admin)
- [ ] Prometheus: http://localhost:9090
- [ ] PgAdmin: http://localhost:5050 (login: admin@admin.com/admin)

### 5. Test Core Features

#### Create Order
- [ ] Open frontend: http://localhost:3000
- [ ] Click "Orders" in sidebar
- [ ] Click "Create Order" button
- [ ] Fill in form and submit
- [ ] Order appears in list

#### View Dashboard
- [ ] Navigate to Dashboard
- [ ] See stat cards with numbers
- [ ] Charts render correctly
- [ ] LLM metrics displayed

#### Test LLM Integration
- [ ] Navigate to "LLM Playground"
- [ ] Click an example prompt
- [ ] Click "Send Query"
- [ ] See AI-generated response
- [ ] Check cost and token metadata

#### Test API Directly
```bash
# Create order via API
curl -X POST http://localhost:5000/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": 1,
    "items": [{
      "sku": "TEST-001",
      "product_name": "Test Product",
      "quantity": 1,
      "unit_price": 100.00
    }],
    "shipping_address": {
      "street": "123 Test St",
      "city": "San Francisco",
      "state": "CA",
      "zip": "94102",
      "country": "USA"
    }
  }'
```
- [ ] Command returns order JSON
- [ ] Status code: 201 Created

```bash
# Test LLM query
curl -X POST http://localhost:5000/api/llm/query \
  -H "Content-Type: application/json" \
  -d '{
    "query": "Show me all pending orders",
    "feature": "semantic_search"
  }'
```
- [ ] Command returns LLM response
- [ ] Status code: 200 OK

### 6. Verify Monitoring

#### Prometheus
- [ ] Open: http://localhost:9090
- [ ] Go to Status → Targets
- [ ] "logistics-backend" target is UP
- [ ] Query: `llm_requests_total`
- [ ] See metrics data

#### Grafana
- [ ] Open: http://localhost:3030
- [ ] Login with admin/admin
- [ ] Go to Dashboards
- [ ] Import dashboard: `monitoring/grafana/dashboards/llm-cost-dashboard.json`
- [ ] Dashboard shows LLM metrics

## Troubleshooting

### Services Not Starting
```bash
# Check logs
docker-compose logs -f

# Common fixes:
docker-compose down -v  # Remove volumes
docker-compose up --build -d  # Rebuild
```

### Database Connection Issues
```bash
# Check database logs
docker-compose logs postgres

# Verify connection
docker-compose exec backend node -e "const {Pool}=require('pg');const pool=new Pool({connectionString:process.env.DATABASE_URL});pool.query('SELECT NOW()').then(r=>console.log(r.rows)).catch(console.error)"
```

### OpenAI API Errors
```bash
# Verify API key
docker-compose exec backend node -e "console.log(process.env.OPENAI_API_KEY)"

# Test API key
curl https://api.openai.com/v1/models \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### Port Conflicts
```bash
# Find process using port
lsof -i :5000  # macOS/Linux
netstat -ano | findstr :5000  # Windows

# Kill process or change port in .env
```

### Frontend Can't Connect to Backend
- [ ] Verify backend is running: `curl http://localhost:5000/health`
- [ ] Check proxy in `frontend/package.json`: `"proxy": "http://localhost:5000"`
- [ ] Clear browser cache
- [ ] Restart frontend: `docker-compose restart frontend`

## Success Indicators

✅ **Your deployment is successful when:**
1. All containers show "healthy" in `docker-compose ps`
2. Frontend loads at http://localhost:3000
3. API responds at http://localhost:5000/health
4. Dashboard shows sample data
5. Orders can be created
6. LLM queries return responses
7. Grafana dashboards display metrics
8. No errors in `docker-compose logs`

## Quick Commands Reference

```bash
# Start everything
docker-compose up --build -d

# Stop everything
docker-compose down

# View logs
docker-compose logs -f [service_name]

# Restart service
docker-compose restart [service_name]

# Run migrations
docker-compose exec backend npm run db:migrate

# Seed data
docker-compose exec backend npm run db:seed

# Backend shell
docker-compose exec backend sh

# Database shell
docker-compose exec postgres psql -U postgres -d logistics_db

# Redis shell
docker-compose exec redis redis-cli

# Clean everything (WARNING: deletes data)
docker-compose down -v --rmi all
```

## Next Steps

After successful deployment:

1. **Explore the Application**
   - [ ] Create some orders
   - [ ] Track shipments
   - [ ] Generate invoices
   - [ ] Test LLM features
   - [ ] Review analytics

2. **Customize Configuration**
   - [ ] Adjust LLM budget limits in `.env`
   - [ ] Configure rate limits
   - [ ] Set up email notifications (optional)
   - [ ] Add custom branding to frontend

3. **Review Documentation**
   - [ ] Read `GETTING_STARTED.md` for detailed guide
   - [ ] Review `DEPLOYMENT_README.md` for production deployment
   - [ ] Check `MEDIUM_ARTICLE_LLM_INTEGRATION.md` for technical deep-dive

4. **Monitor Performance**
   - [ ] Watch Grafana dashboards
   - [ ] Track LLM costs
   - [ ] Review API latencies
   - [ ] Monitor cache hit rates

## Support

If you encounter issues:
1. Check the troubleshooting section above
2. Review logs: `docker-compose logs -f`
3. Verify all prerequisites are met
4. Check the documentation in project root

---

**Time to complete**: ~5 minutes  
**Difficulty**: Easy  
**Prerequisites**: Docker, OpenAI API key

🎉 **Enjoy your enterprise logistics platform!**
