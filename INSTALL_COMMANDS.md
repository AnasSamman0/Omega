# 🚀 Installation Commands for Enterprise Discord Bot

## 📋 **Step 1: Install All Dependencies**

```bash
# Install all required packages
npm install

# This will install:
# - Discord.js and related packages
# - PostgreSQL and Prisma ORM
# - Redis and caching
# - Fastify for API server
# - Winston for logging
# - Zod for validation
# - TypeScript and development tools
```

## 📋 **Step 2: Generate Prisma Client**

```bash
# Generate TypeScript types from Prisma schema
npm run db:generate

# This creates:
# - node_modules/.prisma/client/
# - TypeScript types for database models
```

## 📋 **Step 3: Run Database Migrations**

```bash
# Apply database schema changes
npm run db:migrate

# This will:
# - Create all database tables
# - Apply any pending migrations
# - Set up indexes and constraints
```

## 📋 **Step 4: Build TypeScript**

```bash
# Compile TypeScript to JavaScript
npm run build

# This creates:
# - dist/ folder with compiled JS
# - Type definitions and source maps
```

## 📋 **Step 5: Start the Bot**

```bash
# Development mode with hot reload
npm run dev

# Production mode
npm start

# Or with Docker
docker-compose up -d
```

## 🔧 **All At Once Command**

```bash
# Complete setup in one command
npm install && npm run db:generate && npm run db:migrate && npm run build && npm start
```

## 🐳 **Docker Setup Commands**

```bash
# Build Docker image
npm run docker:build

# Run with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f bot

# Stop services
docker-compose down

# Rebuild and restart
docker-compose down && docker-compose up -d --build
```

## 🗄️ **Database Commands**

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Push schema changes
npm run db:push

# Open Prisma Studio
npm run db:studio

# Reset database
npm run db:reset

# Seed database
npm run db:seed
```

## 🔍 **Development Commands**

```bash
# Watch TypeScript compilation
npm run dev:ts

# Lint code
npm run lint

# Fix linting issues
npm run lint:fix

# Format code
npm run format

# Run tests
npm run test
```

## 📊 **Monitoring Commands**

```bash
# Check health status
curl http://localhost:3000/health

# View metrics
curl http://localhost:3000/metrics

# View analytics
curl http://localhost:3000/api/v1/stats

# Check system alerts
curl http://localhost:3000/api/v1/alerts
```

## 🛠️ **Troubleshooting Commands**

```bash
# Check Node.js version
node --version

# Check npm version
npm --version

# Clear npm cache
npm cache clean --force

# Delete node_modules and reinstall
rm -rf node_modules package-lock.json
npm install

# Check TypeScript compilation
npx tsc --noEmit

# Check Prisma schema
npx prisma validate

# Test database connection
npx prisma db pull
```

## 📝 **Environment Setup**

```bash
# Copy environment template
cp .env.example .env

# Edit environment variables
nano .env

# Validate environment
npm run validate:env
```

## 🔄 **Development Workflow**

```bash
# 1. Make changes to TypeScript files
# 2. Watch for compilation errors
npm run dev:ts

# 3. Run tests
npm test

# 4. Lint and format
npm run lint:fix
npm run format

# 5. Build and test
npm run build
npm start
```

## 🚀 **Production Deployment**

```bash
# 1. Set production environment
export NODE_ENV=production

# 2. Install production dependencies
npm ci --only=production

# 3. Build for production
npm run build

# 4. Start with PM2
pm2 start dist/index.js --name "discord-bot"

# 5. Save PM2 configuration
pm2 save
pm2 startup
```

## 📋 **Quick Setup Script**

Save this as `setup.sh` and run it:

```bash
#!/bin/bash

echo "🚀 Setting up Enterprise Discord Bot..."

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Generate Prisma client
echo "🗄️ Generating Prisma client..."
npm run db:generate

# Run migrations
echo "🗄️ Running database migrations..."
npm run db:migrate

# Build TypeScript
echo "🔨 Building TypeScript..."
npm run build

# Start the bot
echo "🤖 Starting bot..."
npm start

echo "✅ Setup complete! Bot is now running."
```

Make it executable:
```bash
chmod +x setup.sh
./setup.sh
```

## 🎯 **Verification Commands**

```bash
# Verify installation
npm ls

# Check if dependencies are installed
npm list discord.js
npm list @prisma/client
npm list fastify

# Verify build
ls -la dist/

# Check if bot starts
timeout 10s npm start || echo "❌ Bot failed to start"
```

---

**🎉 All dependencies are now properly installed and configured! Your enterprise bot is ready to run.**
