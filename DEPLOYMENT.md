# 🚀 Enterprise Discord Bot - Deployment Guide

This comprehensive guide covers deploying the enterprise-grade Discord bot in various environments.

---

## 📋 Prerequisites

### **System Requirements**
- **Node.js** v18 or higher
- **PostgreSQL** v12 or higher
- **Redis** v6 or higher (recommended)
- **Docker** & **Docker Compose** (for containerized deployment)
- **PM2** (for process management, optional)

### **Discord Requirements**
- Discord bot token with proper intents
- Server permissions for bot functionality
- OAuth2 URL for bot invitation

---

## 🐳 Docker Deployment (Recommended)

### **Quick Start**

```bash
# Clone the repository
git clone <repository-url>
cd enterprise-discord-bot

# Copy environment file
cp .env.example .env

# Edit .env with your configuration
nano .env

# Start with Docker Compose
docker-compose up -d
```

### **Environment Variables**

Create a `.env` file with the following:

```env
# Discord Configuration
BOT_TOKEN=your_discord_bot_token_here
CLIENT_ID=your_discord_client_id_here

# Database Configuration
DATABASE_URL=postgresql://postgres:your_password@db:5432/discord_bot
REDIS_URL=redis://redis:6379

# Security
JWT_SECRET=your_jwt_secret_here_at_least_32_characters

# Application
NODE_ENV=production
PORT=3000

# Feature Toggles
ENABLE_MODERATION=true
ENABLE_TICKETS=true
ENABLE_LEVELS=true
ENABLE_AUTOMOD=true
ENABLE_WELCOME=true
ENABLE_VERIFICATION=true
ENABLE_ROLES=true
ENABLE_GIVEAWAYS=true
ENABLE_DASHBOARD=true
```

### **Docker Compose Services**

The included `docker-compose.yml` provides:

- **Bot Service**: Main application
- **PostgreSQL**: Database server
- **Redis**: Cache server
- **Dashboard**: Web interface (optional)
- **Prometheus**: Metrics collection (optional)
- **Grafana**: Visualization dashboard (optional)

### **Starting Specific Services**

```bash
# Start core services only
docker-compose up -d bot db redis

# Start with monitoring
docker-compose --profile monitoring up -d

# Start with dashboard
docker-compose --profile dashboard up -d

# Start everything
docker-compose up -d
```

---

## 🖥️ Manual Deployment

### **1. System Setup**

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PostgreSQL
sudo apt install postgresql postgresql-contrib -y
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Install Redis
sudo apt install redis-server -y
sudo systemctl start redis-server
sudo systemctl enable redis-server
```

### **2. Database Setup**

```bash
# Switch to postgres user
sudo -u postgres psql

# Create database and user
CREATE DATABASE discord_bot;
CREATE USER bot_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE discord_bot TO bot_user;
\q
```

### **3. Application Setup**

```bash
# Clone and install
git clone <repository-url>
cd enterprise-discord-bot
npm install

# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Build application
npm run build
```

### **4. Environment Configuration**

```bash
# Create environment file
cp .env.example .env
nano .env
```

Update with your actual values.

### **5. Start Application**

```bash
# Using PM2 (recommended)
npm install -g pm2
pm2 start dist/index.js --name "discord-bot"
pm2 save
pm2 startup

# Or directly
npm start
```

---

## ☁️ Cloud Deployment

### **Heroku**

```bash
# Install Heroku CLI
npm install -g heroku

# Login to Heroku
heroku login

# Create app
heroku create your-bot-name

# Set environment variables
heroku config:set BOT_TOKEN=your_token
heroku config:set DATABASE_URL=your_db_url
heroku config:set REDIS_URL=your_redis_url

# Deploy
git push heroku main

# Scale dynos
heroku ps:scale web=1
```

### **DigitalOcean App Platform**

1. Create a new app
2. Connect your GitHub repository
3. Set environment variables
4. Add PostgreSQL and Redis components
5. Deploy

### **AWS ECS (Advanced)**

1. Create ECR repository
2. Build and push Docker image
3. Create ECS cluster and task definition
4. Set up Application Load Balancer
5. Deploy service

---

## 🔧 Configuration Management

### **Production Environment Variables**

```env
NODE_ENV=production
LOG_LEVEL=info
LOG_FILE_PATH=./logs
LOG_MAX_SIZE=20m
LOG_MAX_FILES=14d

# Security
BCRYPT_ROUNDS=12
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Database
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=10

# Redis
REDIS_KEY_PREFIX=discord-bot:
REDIS_RETRY_DELAY_ON_FAILOVER=100
REDIS_MAX_RETRIES_PER_REQUEST=3
```

### **Development Environment**

```env
NODE_ENV=development
LOG_LEVEL=debug
DEBUG_MODE=true

# Use local database
DATABASE_URL=postgresql://localhost:5432/discord_bot_dev
REDIS_URL=redis://localhost:6379
```

---

## 📊 Monitoring & Logging

### **Health Checks**

The bot provides built-in health checks:

```bash
# Check health status
curl http://localhost:3000/health

# Get metrics
curl http://localhost:3000/metrics

# Get system alerts
curl http://localhost:3000/api/v1/alerts
```

### **Log Management**

Logs are automatically rotated and stored in `/app/logs`:

- `bot-YYYY-MM-DD.log` - General application logs
- `error-YYYY-MM-DD.log` - Error logs
- `exceptions-YYYY-MM-DD.log` - Uncaught exceptions
- `rejections-YYYY-MM-DD.log` - Promise rejections

### **Monitoring Setup**

For comprehensive monitoring:

```bash
# Enable monitoring profile
docker-compose --profile monitoring up -d

# Access Grafana
# URL: http://localhost:3001
# Username: admin
# Password: admin (or your configured password)
```

---

## 🔒 Security Best Practices

### **Environment Security**

1. **Never commit `.env` files** to version control
2. **Use strong secrets** for JWT and database passwords
3. **Rotate secrets regularly**
4. **Use environment-specific configurations**

### **Network Security**

```yaml
# Docker Compose security
services:
  bot:
    networks:
      - internal
    expose:
      - "3000"
    # No direct port exposure in production

networks:
  internal:
    driver: bridge
    internal: true
```

### **Database Security**

```sql
-- Create read-only user for analytics
CREATE USER analytics_user WITH PASSWORD 'readonly_password';
GRANT CONNECT ON DATABASE discord_bot TO analytics_user;
GRANT USAGE ON SCHEMA public TO analytics_user;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO analytics_user;
```

---

## 🔄 CI/CD Pipeline

### **GitHub Actions**

```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm test
      - run: npm run lint
      - run: npm run build

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Deploy to production
        run: |
          docker build -t your-bot .
          docker push your-registry/your-bot:latest
```

---

## 📈 Scaling Strategies

### **Horizontal Scaling**

```yaml
# docker-compose.scale.yml
version: '3.8'
services:
  bot:
    image: your-bot:latest
    deploy:
      replicas: 3
    environment:
      - INSTANCE_ID=${HOSTNAME}
```

### **Database Scaling**

```sql
-- Enable connection pooling
ALTER SYSTEM SET max_connections = 200;
ALTER SYSTEM SET shared_buffers = '256MB';
ALTER SYSTEM SET effective_cache_size = '1GB';
```

### **Redis Clustering**

```env
REDIS_URL=redis://redis-1:6379,redis://2:6379,redis-3:6379
REDIS_CLUSTER_ENABLED=true
```

---

## 🛠️ Troubleshooting

### **Common Issues**

#### **Bot Won't Start**

```bash
# Check logs
docker-compose logs bot

# Check environment
docker-compose exec bot env | grep BOT_TOKEN

# Test database connection
docker-compose exec bot npm run db:health
```

#### **Database Connection Issues**

```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Test connection
psql -h localhost -U bot_user -d discord_bot

# Check logs
sudo tail -f /var/log/postgresql/postgresql.log
```

#### **Redis Connection Issues**

```bash
# Check Redis status
sudo systemctl status redis-server

# Test connection
redis-cli ping

# Check logs
sudo tail -f /var/log/redis/redis-server.log
```

#### **Memory Issues**

```bash
# Check memory usage
docker stats

# Monitor Node.js process
docker-compose exec bot node --inspect=0.0.0.0:9229 dist/index.js
```

### **Performance Optimization**

```bash
# Enable monitoring
docker-compose --profile monitoring up -d

# Check response times
curl -w "@curl-format.txt" -o /dev/null -s http://localhost:3000/health

# Profile memory
docker-compose exec bot node --prof dist/index.js
```

---

## 📋 Maintenance

### **Regular Tasks**

1. **Daily**: Check logs and alerts
2. **Weekly**: Update dependencies, review metrics
3. **Monthly**: Database maintenance, security updates
4. **Quarterly**: Architecture review, performance tuning

### **Backup Strategy**

```bash
# Database backup
pg_dump -h localhost -U bot_user discord_bot > backup_$(date +%Y%m%d).sql

# Redis backup
redis-cli --rdb backup_$(date +%Y%m%d).rdb

# Application backup
tar -czf app_backup_$(date +%Y%m%d).tar.gz dist/ .env logs/
```

### **Update Process**

```bash
# Pull latest changes
git pull origin main

# Update dependencies
npm ci

# Run migrations
npm run db:migrate

# Rebuild
npm run build

# Restart service
pm2 restart discord-bot
```

---

## 🆘 Support

### **Getting Help**

1. **Check logs**: Always check application logs first
2. **Health checks**: Use `/health` endpoint to verify status
3. **Documentation**: Review this guide and inline code comments
4. **Community**: Join our Discord support server
5. **Issues**: Report bugs via GitHub Issues

### **Emergency Procedures**

```bash
# Quick restart
pm2 restart discord-bot

# Emergency stop
pm2 stop discord-bot

# Full reset
pm2 delete discord-bot
npm run build
pm2 start dist/index.js --name "discord-bot"
```

---

## 📚 Additional Resources

- [Discord.js Documentation](https://discord.js.org/)
- [Prisma Documentation](https://www.prisma.io/docs/)
- [Redis Documentation](https://redis.io/documentation)
- [Docker Documentation](https://docs.docker.com/)
- [Node.js Best Practices](https://nodejs.org/en/docs/guides/best-practices/)

---

**Last Updated**: December 2024  
**Version**: 3.0.0
