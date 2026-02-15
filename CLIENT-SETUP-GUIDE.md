# 🔧 CRITICAL SETUP GUIDE - READ CAREFULLY

**⚠️ STOP! You MUST complete these steps BEFORE running `docker compose up` or nothing will work!**

**🔔 IMPORTANT FOR TEST CHECKOUT:** The Discord webhook must be set in the `product-monitor-service-main 4/.env` file, NOT the root `.env` file! See Step 2 below.

---

## 🎯 WHAT YOU NEED TO DO (2 Simple Steps)

### STEP 1: Create Main Project .env File

**Location:** Main project folder (where `compose.yaml` is)

1. **Find the file called `.env.docker`** in your main project folder
2. **Copy all its contents** (Ctrl+A, Ctrl+C)  
3. **Create a NEW file called `.env`** (no .docker at the end)
4. **Paste everything into the new `.env` file**
5. **Save the file**

**✅ Result:** You should now have BOTH `.env.docker` (original) AND `.env` (your copy) in the main folder

---

### STEP 2: Edit Your Personal Settings

**Location:** `product-monitor-service-main 4` folder (subfolder inside your project)

1. **Open the `.env` file** that's already in this folder (use Notepad, TextEdit, VS Code, etc.)
2. **Find these lines and replace with YOUR real information:**

```bash
# Replace this fake Discord webhook with YOUR webhook URL
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/YOUR_REAL_WEBHOOK_HERE

# Replace with YOUR email and app password
EMAIL_USERNAME=your-real-email@gmail.com
EMAIL_PASSWORD=your-gmail-app-password
EMAIL_FROM=FWGS Bot <your-real-email@gmail.com>
EMAIL_TO=your-real-email@gmail.com

# Replace with YOUR checkout information
CHECKOUT_FIRST_NAME=YourActualFirstName
CHECKOUT_LAST_NAME=YourActualLastName
CHECKOUT_EMAIL=your-real-email@gmail.com
CHECKOUT_PHONE=5551234567
CHECKOUT_ADDRESS=123 Your Real Address
CHECKOUT_CITY=Your Real City  
CHECKOUT_ZIP=12345
CHECKOUT_CARDHOLDER_NAME=Your Real Full Name
CHECKOUT_CARD_NUMBER=4111111111111111
CHECKOUT_CARD_EXPIRY_MONTH=12
CHECKOUT_CARD_EXPIRY_YEAR=25
CHECKOUT_CARD_CVV=123
```

3. **Save the file**

---

## 🚀 NOW You Can Run Docker

**Only after completing BOTH steps above:**

```bash
docker compose up --build
```

## 🎉 Access Your System

- **Dashboard**: http://localhost:8080
- **Test everything** using the "Test Notifications" and "Test Checkout" buttons

---

## 🚨 TROUBLESHOOTING

**❌ "Test buttons don't work"** → You skipped Step 2. Go back and put your REAL information in the `.env` file.

**❌ "Containers won't start"** → You skipped Step 1. Make sure you have `.env` (not `.env.example`) in the main folder.

**❌ "Database errors"** → Run `docker compose down` then `docker compose up --build` to rebuild everything.

---

## 📞 Need Help?

1. **Double-check:** Do you have `.env` in BOTH locations (main folder AND product-monitor-service folder)?
2. **Double-check:** Did you replace ALL the fake values with your real Discord webhook, email, and card info?
3. **Contact your developer** if you're still stuck after checking both items above.