# 🚀 Enterprise Discord Bot - Quick Start Guide

## ⚠️ **SECURITY WARNING - READ FIRST!**

Your credentials were exposed in the previous message! You MUST:

1. **Regenerate Discord Bot Token** immediately
2. **Change Database Password** immediately  
3. **Change Redis Password** immediately
4. **Never share credentials publicly again**

---

## 📋 **Prerequisites**

- Node.js 18+ installed
- PostgreSQL database (Supabase works)
- Redis cache (Upstash works)
- Discord bot application created

---

## 🔧 **Step 1: Secure Your Credentials**

### **Discord Bot Token**
1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Select your application → Bot
3. Click "Reset Token" → Copy new token
4. Replace `YOUR_NEW_BOT_TOKEN_HERE` in `.env`

### **Database Connection**
1. Go to your Supabase dashboard
2. Go to Settings → Database
3. Reset your database password
4. Update `DATABASE_URL` in `.env`

### **Redis Connection**
1. Go to your Upstash dashboard
2. Reset your Redis password
3. Update `REDIS_URL` in `.env`

### **JWT Secret**
Generate a new secure JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Replace `JWT_SECRET` in `.env`

---

## 🚀 **Step 2: Install & Setup**

```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma client
npm run db:generate

# 3. Run database migrations
npm run db:migrate

# 4. Build the application
npm run build

# 5. Start the bot
npm start
```

---

## 🐳 **Step 3: Docker Deployment (Recommended)**

```bash
# 1. Make sure .env is configured
cat .env

# 2. Start with Docker Compose
docker-compose up -d

# 3. Check logs
docker-compose logs -f bot

# 4. Check health status
curl http://localhost:3000/health
```

---

## 🔍 **Step 4: Verify Installation**

### **Check Bot Status**
```bash
# Check if bot is running
docker-compose ps

# Check logs
docker-compose logs bot

# Check health endpoint
curl http://localhost:3000/health
```

### **Discord Bot Test**
1. Invite bot to your server using this URL:
   ```
   https://discord.com/oauth2/authorize?client_id=1483420072583237683&permissions=8&scope=bot%20applications.commands
   ```

2. Test basic commands:
   - `/ping` - Check bot latency
   - `/help` - Show available commands
   - `/stats` - Show bot statistics

---

## 📊 **Step 5: Monitor & Manage**

### **Access Dashboard**
Once running, access:
- **Bot API**: http://localhost:3000
- **Health Checks**: http://localhost:3000/health
- **Metrics**: http://localhost:3000/metrics
- **Documentation**: http://localhost:3000/docs

### **View Logs**
```bash
# Real-time logs
docker-compose logs -f bot

# Specific time range
docker-compose logs --since="2024-12-20T00:00:00" bot

# Last 100 lines
docker-compose logs --tail=100 bot
```

### **Database Management**
```bash
# Open Prisma Studio
npm run db:studio

# View database schema
cat prisma/schema.prisma

# Reset database (if needed)
npm run db:reset
```

---

## 🔧 **Configuration Options**

### **Feature Toggles**
Enable/disable features in `.env`:
```env
ENABLE_MODERATION=true    # Moderation commands
ENABLE_TICKETS=true       # Ticket system
ENABLE_LEVELS=true        # XP and leveling
ENABLE_AUTOMOD=true      # Auto-moderation
ENABLE_WELCOME=true       # Welcome messages
ENABLE_VERIFICATION=true  # User verification
ENABLE_ROLES=true        # Role management
ENABLE_GIVEAWAYS=true    # Giveaway system
ENABLE_DASHBOARD=true     # Web dashboard
```

### **Logging Levels**
```env
LOG_LEVEL=error    # Only errors
LOG_LEVEL=warn     # Warnings and errors
LOG_LEVEL=info     # Info, warnings, errors
LOG_LEVEL=debug    # Everything (development only)
```

### **Rate Limiting**
```env
RATE_LIMIT_MAX_REQUESTS=100  # Requests per window
RATE_LIMIT_WINDOW_MS=900000    # 15 minutes
```

---

## 🛠️ **Troubleshooting**

### **Bot Won't Start**
```bash
# Check environment variables
cat .env

# Check Node.js version
node --version

# Check logs
docker-compose logs bot
```

### **Database Connection Issues**
```bash
# Test database connection
npm run db:health

# Check database URL format
echo $DATABASE_URL

# Reset database
npm run db:reset
```

### **Redis Connection Issues**
```bash
# Test Redis connection
npm run cache:health

# Check Redis URL
echo $REDIS_URL

# Clear Redis cache
npm run cache:clear
```

### **Permission Issues**
Make sure your bot has these Discord permissions:
- **View Channels**
- **Send Messages** 
- **Embed Links**
- **Attach Files**
- **Read Message History**
- **Manage Messages**
- **Manage Channels**
- **Manage Roles**
- **Kick Members**
- **Ban Members**
- **Use Application Commands**

---

## 📚 **Next Steps**

1. **Configure Modules**: Set up moderation, tickets, etc.
2. **Customize Commands**: Add server-specific commands
3. **Set Up Monitoring**: Configure alerts and notifications
4. **Deploy to Production**: Use cloud hosting for 24/7 uptime
5. **Add Custom Features**: Extend with your own modules

---

## 🆘 **Need Help?**

- **Documentation**: Read `DEPLOYMENT.md` for detailed setup
- **Issues**: Check logs first, then report bugs
- **Security**: If you suspect compromise, regenerate all credentials
- **Community**: Join Discord support server for help

---

## ✅ **Checklist Before Going Live**

- [ ] All credentials regenerated and secured
- [ ] `.env` file properly configured
- [ ] Database migrations completed successfully
- [ ] Bot starts without errors
- [ ] Basic commands work in Discord
- [ ] Health checks pass
- [ ] Logs are being written correctly
- [ ] Rate limiting is working
- [ ] All intended features are enabled

---

**🎉 Your enterprise bot is ready! Once you've secured your credentials, you'll have a world-class Discord bot running in minutes.**
