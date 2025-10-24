# Deployment Checklist & Production Guide

## Pre-Deployment Checklist

### Security
- [ ] Change all default passwords
- [ ] Generate strong JWT_SECRET (minimum 32 characters)
- [ ] Configure OPENAI_API_KEY securely (use secrets manager)
- [ ] Set up SSL/TLS certificates
- [ ] Configure firewall rules
- [ ] Enable rate limiting
- [ ] Set up PII masking
- [ ] Configure audit logging
- [ ] Review CORS settings
- [ ] Disable debug logging in production

### Database
- [ ] Create production PostgreSQL database
- [ ] Run all migrations in sequence
- [ ] Load seed data (customers, 3PL partners)
- [ ] Create database backups
- [ ] Set up automated backup schedule
- [ ] Configure connection pooling
- [ ] Create read replicas (if needed)
- [ ] Set up monitoring

### Application
- [ ] Set NODE_ENV=production
- [ ] Configure production environment variables
- [ ] Set up log rotation
- [ ] Configure error tracking (Sentry, etc.)
- [ ] Set up health check endpoints
- [ ] Configure CDN for static assets
- [ ] Enable compression
- [ ] Set up session management

### Monitoring
- [ ] Configure Prometheus scraping
- [ ] Set up Grafana dashboards
- [ ] Configure alert rules
- [ ] Set up notification channels (email, Slack)
- [ ] Enable application performance monitoring
- [ ] Set up log aggregation (ELK, Datadog)
- [ ] Configure uptime monitoring

### LLM Configuration
- [ ] Set budget limits (daily, monthly)
- [ ] Configure alert thresholds
- [ ] Test cache warming
- [ ] Verify PII masking
- [ ] Test prompt injection prevention
- [ ] Configure model selection thresholds

## Deployment Steps

### Step 1: Prepare Infrastructure

#### AWS (Example)

```bash
# Create VPC
aws ec2 create-vpc --cidr-block 10.0.0.0/16

# Create RDS PostgreSQL instance
aws rds create-db-instance \
  --db-instance-identifier logistics-postgres \
  --db-instance-class db.t3.medium \
  --engine postgres \
  --engine-version 15.3 \
  --master-username postgres \
  --master-user-password <secure-password> \
  --allocated-storage 100 \
  --storage-type gp3 \
  --vpc-security-group-ids sg-xxx \
  --db-subnet-group-name logistics-subnet

# Create ElastiCache Redis
aws elasticache create-cache-cluster \
  --cache-cluster-id logistics-redis \
  --engine redis \
  --engine-version 7.0 \
  --cache-node-type cache.t3.medium \
  --num-cache-nodes 1 \
  --security-group-ids sg-xxx
```

### Step 2: Deploy Application

#### Using Docker Compose

```bash
# On production server
git clone <repository>
cd enterprise-logistics-llm

# Set environment variables
export OPENAI_API_KEY=sk-...
export JWT_SECRET=<64-char-secret>

# Start services
docker-compose -f docker-compose.prod.yml up -d

# Check health
curl https://api.logistics.com/health
```

#### Using Kubernetes

```bash
# Create namespace
kubectl create namespace logistics

# Create secrets
kubectl create secret generic logistics-secrets \
  --from-literal=jwt-secret=<secret> \
  --from-literal=openai-api-key=<key> \
  --from-literal=db-password=<password> \
  -n logistics

# Apply manifests
kubectl apply -f kubernetes/ -n logistics

# Check deployment
kubectl get pods -n logistics
kubectl get services -n logistics
```

### Step 3: Database Setup

```bash
# Connect to production database
psql $DATABASE_URL

# Run migrations
\i database/migrations/001_create_customers.sql
\i database/migrations/002_create_orders.sql
\i database/migrations/003_create_shipments.sql
\i database/migrations/004_create_invoices.sql
\i database/migrations/005_create_3pl_partners.sql
\i database/migrations/006_create_llm_interactions.sql
\i database/migrations/007_create_audit_logs.sql
\i database/migrations/008_create_monitoring_tables.sql
\i database/migrations/009_create_indexes.sql

# Load seed data
\i database/seed/001_customers.seed.sql
\i database/seed/002_3pl_partners.seed.sql

# Verify
SELECT COUNT(*) FROM customers;
SELECT COUNT(*) FROM logistics_partners;
```

### Step 4: Configure Monitoring

```bash
# Import Grafana dashboards
curl -X POST https://grafana.logistics.com/api/dashboards/db \
  -H "Authorization: Bearer <grafana-token>" \
  -H "Content-Type: application/json" \
  -d @monitoring/grafana/dashboards/llm-cost-dashboard.json

# Test Prometheus targets
curl https://prometheus.logistics.com/api/v1/targets

# Set up alerts
kubectl apply -f monitoring/alerts.yml
```

### Step 5: Smoke Tests

```bash
# Health check
curl https://api.logistics.com/health

# Readiness check
curl https://api.logistics.com/ready

# Metrics
curl https://api.logistics.com/metrics

# Test authentication
TOKEN=$(curl -X POST https://api.logistics.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test"}' \
  | jq -r .token)

# Test order creation
curl -X POST https://api.logistics.com/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d @tests/fixtures/sample-order.json

# Test LLM query
curl -X POST https://api.logistics.com/api/llm/query \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Test query","feature":"general","maxTokens":100}'

# Check cost tracking
curl https://api.logistics.com/api/llm/budget-status \
  -H "Authorization: Bearer $TOKEN"
```

## Post-Deployment

### Monitoring Setup

1. **Grafana Dashboards**
   - Import LLM Cost Dashboard
   - Import API Performance Dashboard
   - Import Business Metrics Dashboard

2. **Alert Rules**
   ```yaml
   # High LLM Cost Alert
   - alert: HighLLMCost
     expr: llm_cost_usd_total > 100
     for: 1h
     labels:
       severity: warning
     annotations:
       summary: LLM costs exceeding budget
   
   # Low Cache Hit Rate
   - alert: LowCacheHitRate
     expr: llm_cache_hit_rate < 50
     for: 30m
     labels:
       severity: warning
   
   # High Error Rate
   - alert: HighErrorRate
     expr: rate(http_requests_total{status_code=~"5.."}[5m]) > 0.05
     for: 5m
     labels:
       severity: critical
   ```

3. **Log Aggregation**
   ```bash
   # Configure Filebeat for ELK
   filebeat.inputs:
   - type: log
     paths:
       - /var/log/logistics/*.log
     json.keys_under_root: true
   
   output.elasticsearch:
     hosts: ["https://elk.logistics.com:9200"]
   ```

### Backup Strategy

```bash
# Automated PostgreSQL backups
0 2 * * * pg_dump $DATABASE_URL | gzip > /backups/logistics-$(date +\%Y\%m\%d).sql.gz

# Redis persistence (already enabled with appendonly yes)
# Backup RDB and AOF files daily
0 3 * * * tar -czf /backups/redis-$(date +\%Y\%m\%d).tar.gz /var/lib/redis

# S3 sync for long-term storage
0 4 * * * aws s3 sync /backups s3://logistics-backups/ --storage-class GLACIER
```

### Scaling Considerations

1. **Horizontal Scaling**
   ```bash
   # Scale backend pods
   kubectl scale deployment logistics-backend --replicas=5 -n logistics
   
   # Auto-scaling
   kubectl autoscale deployment logistics-backend \
     --cpu-percent=70 \
     --min=3 \
     --max=10 \
     -n logistics
   ```

2. **Database Optimization**
   - Enable read replicas
   - Configure PgBouncer for connection pooling
   - Implement database sharding (if needed)

3. **Cache Optimization**
   - Redis Cluster for high availability
   - Increase memory allocation
   - Tune eviction policies

4. **LLM Optimization**
   - Implement request queuing with Bull
   - Batch similar requests
   - Use streaming for long responses

## Rollback Procedure

```bash
# Rollback to previous version
docker-compose down
git checkout <previous-tag>
docker-compose up -d

# Or with Kubernetes
kubectl rollout undo deployment/logistics-backend -n logistics
kubectl rollout status deployment/logistics-backend -n logistics

# Verify rollback
curl https://api.logistics.com/health
```

## Troubleshooting

### High Latency
```bash
# Check database performance
SELECT query, calls, mean_exec_time 
FROM pg_stat_statements 
ORDER BY mean_exec_time DESC 
LIMIT 10;

# Check slow log
tail -f /var/log/postgresql/postgresql-slow.log

# Check Redis latency
redis-cli --latency
```

### Memory Issues
```bash
# Check container memory
docker stats

# Check Node.js heap
curl https://api.logistics.com/metrics | grep nodejs_heap

# Increase memory limit in docker-compose.yml
deploy:
  resources:
    limits:
      memory: 2G
```

### High LLM Costs
```bash
# Check cost breakdown
curl https://api.logistics.com/api/llm/cost-analytics?fromDate=2025-01-01

# Check cache hit rate (should be > 70%)
curl https://api.logistics.com/metrics | grep cache_hit_rate

# Temporarily reduce budget limit
psql $DATABASE_URL -c "UPDATE llm_cost_budgets SET budget_limit_usd = 10 WHERE budget_period = 'daily'"
```

## Maintenance

### Weekly Tasks
- Review error logs
- Check cost analytics
- Verify backup completion
- Review performance metrics
- Check security alerts

### Monthly Tasks
- Update dependencies
- Review and optimize queries
- Analyze LLM usage patterns
- Review and adjust budgets
- Security audit
- Load testing

### Quarterly Tasks
- Disaster recovery drill
- Capacity planning review
- Architecture review
- Security penetration testing
- Cost optimization review

## Support Contacts

- **DevOps**: devops@logistics.com
- **Security**: security@logistics.com
- **On-Call**: +1-555-0123
- **Slack**: #logistics-prod

---

**Last Updated**: 2025-01-13
**Version**: 1.0.0
