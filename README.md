# FWGS Product Monitor & Auto-Checkout System

A comprehensive automated monitoring and purchasing system for Fine Wine & Good Spirits (FWGS) products, featuring dual-mode checkout capabilities and real-time notifications.

## 🏗️ System Architecture

This project consists of three main components:

- **Frontend UI** (React/Vite) - Control panel and monitoring dashboard
- **Backend API** (FastAPI) - Orchestration and notification management  
- **Product Monitor Service** (Python) - Core monitoring and checkout automation

## 🚀 Dual Checkout Modes

### ⚡ **Automatic Mode (Instant Purchase)**
When keywords match detected products, the system immediately triggers browser automation for instant purchase:

1. **📊 Continuous Monitoring**: Scrapes FWGS catalog every X minutes
2. **🎯 Keyword Detection**: Matches products against your configured keywords (`macallan`, `blanton`, `pappy`, etc.)
3. **🤖 Instant Checkout**: Browser automation launches immediately and completes purchase
4. **📧 Post-Purchase Notifications**: Discord + Email notifications sent after successful purchase

### 📱 **Manual Mode (User-Triggered)**  
For all products (including non-keywords), users receive notifications with fast-checkout links:

1. **🔔 Product Detection**: New/restocked products found
2. **📧 Email Notification**: Contains fast checkout link: `http://localhost:3001/checkout?id=PRODUCT_ID`
3. **💬 Discord Notification**: Same fast checkout link embedded
4. **👆 One-Click Purchase**: User clicks link → Browser pops up → Automated checkout completes in seconds

## 🔧 Production Configuration

### **Environment Setup (.env)**
```bash
# Core Settings
CATEGORY_ID=4036262580
SCRAPE_INTERVAL_MINUTES=5

# Auto-Checkout Configuration  
AUTO_CHECKOUT_ENABLED=true
AUTO_CHECKOUT_DRY_RUN=false  # Set to false for REAL purchases
AUTO_CHECKOUT_KEYWORDS="macallan,blanton,pappy,weller"

# Payment Information (Used by both auto & manual checkout)
CHECKOUT_FIRST_NAME="John"
CHECKOUT_LAST_NAME="Doe"
CHECKOUT_EMAIL="john@example.com"
CHECKOUT_CARD_NUMBER="4111111111111111"  # Replace with real card
CHECKOUT_CVV="123"
CHECKOUT_EXPIRY="12/27"
CHECKOUT_ADDRESS="123 Main St"
CHECKOUT_CITY="Philadelphia"
CHECKOUT_ZIP="19106"

# Notifications
DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/..."
EMAIL_ENABLED=true
EMAIL_SMTP_HOST="smtp.gmail.com"
EMAIL_USERNAME="your@gmail.com"
EMAIL_PASSWORD="app_password"

# Browser Automation
CHECKOUT_HEADLESS=false  # Set true for production, false to see browser
```

## 🐳 Containerized Deployment

### **Frontend Container**
```bash
# Build and run React frontend
docker build -t fwgs-frontend .
docker run -p 8080:80 fwgs-frontend
```

### **Backend API Container**
```bash
# Build and run FastAPI backend
cd backend
docker build -t fwgs-backend .
docker run -p 8000:8000 \
  -e DASHBOARD_API_KEY=your-api-key \
  -e PYTHONPATH=/app/product-monitor-service \
  fwgs-backend
```

### **Product Monitor Service Container**
```bash
# Build and run monitoring service
cd product-monitor-service-main\ 4
docker build -t fwgs-monitor .
docker run -d \
  -v $(pwd)/.env:/app/.env \
  -v $(pwd)/monitor.db:/app/monitor.db \
  fwgs-monitor
```

### **Fast Checkout Server Container**
```bash
# Run fast checkout server for manual triggers
docker run -d -p 3001:3001 \
  -e CHECKOUT_HEADLESS=true \
  -v $(pwd)/.env:/app/.env \
  fwgs-monitor python -m product_monitor_service.fast_checkout
```

### **Docker Compose (Recommended)**
```yaml
version: '3.8'
services:
  frontend:
    build: .
    ports:
      - "8080:80"
    depends_on:
      - backend

  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - DASHBOARD_API_KEY=demo-api-key
      - PYTHONPATH=/app/product-monitor-service
    depends_on:
      - monitor

  monitor:
    build: ./product-monitor-service-main\ 4
    volumes:
      - ./.env:/app/.env
      - ./monitor.db:/app/monitor.db
    restart: unless-stopped

  checkout-server:
    build: ./product-monitor-service-main\ 4
    ports:
      - "3001:3001"
    volumes:
      - ./.env:/app/.env
    command: python -m product_monitor_service.fast_checkout
    restart: unless-stopped
```

## ⚙️ Frontend Settings Integration

### **✅ Fully Functional Settings Management**

**Payment Configuration**: 
- Frontend settings panel allows users to input payment details
- Information is securely stored and encrypted via backend API
- Payment data automatically used by both auto and manual checkout processes

**Keywords Management**:
- Add/remove include/exclude keywords via UI
- Real-time keyword matching statistics
- Export/import keyword lists
- Keywords sync with monitoring service for auto-checkout triggers

**Notification Settings**:
- Discord webhook configuration
- Email SMTP settings  
- Test notification buttons (working!)
- Notification preferences and templates

**Monitor Configuration**:
- Scrape intervals and categories
- Price caps and inventory thresholds
- Dry-run vs production modes
- Geographic and store filtering

## 🔥 Key Features

- **⚡ Sub-25-second checkout** from keyword detection to purchase completion
- **🎯 Smart keyword matching** with include/exclude patterns
- **🔒 Secure payment storage** with encryption
- **📧 Dual notification channels** (Discord + Email)
- **👀 Visible browser mode** for testing and verification
- **🛡️ Dry-run mode** for safe testing
- **📊 Real-time monitoring dashboard**
- **🔄 Automatic retry logic** for failed purchases
- **💾 Complete transaction logging**

## Project info

**URL**: https://lovable.dev/projects/e6a9928a-c7b9-498d-b946-f48ba65d5711

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/e6a9928a-c7b9-498d-b946-f48ba65d5711) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/e6a9928a-c7b9-498d-b946-f48ba65d5711) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
