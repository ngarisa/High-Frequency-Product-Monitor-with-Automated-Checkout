# 🎯 Coming Soon → Available Transition Scanner

## ✅ **YES! I've implemented the Coming Soon → Available scanner!**

### **🚀 What It Does:**
- **Monitors coming soon items** for availability transitions
- **Detects when "Coming Soon" becomes "Add to Cart"** 
- **Triggers auto-checkout within 2-5 seconds** of availability
- **Checks keywords** and only auto-checkouts matching items

### **⚙️ Configuration:**
```bash
# Enable the coming soon transition scanner
ENABLE_COMING_SOON_TRANSITION_SCANNER=true

# Set scan interval (default: 3 seconds)
COMING_SOON_TRANSITION_INTERVAL_SECONDS=3
```

### **🔍 How It Works:**

#### **1. High-Frequency Monitoring:**
- **Scans every 3 seconds** (configurable)
- **Monitors all tracked coming soon items**
- **Checks stock quantities** for each item

#### **2. Transition Detection:**
- **Detects when quantity > 0** (item becomes available)
- **Logs transition:** `🎯 COMING SOON → AVAILABLE: Product 12345 now has quantity 5`
- **Processes immediately** for keyword matches

#### **3. Auto-Checkout Trigger:**
- **Checks keywords** against product name/URL/ID
- **Respects exclude keywords** (blocks if found)
- **Triggers auto-checkout** if keywords match
- **Sends notifications** (Discord + email)

### **📊 Complete Scanner Coverage:**

| Scanner | Speed | Coverage | Use Case |
|---------|-------|----------|----------|
| **Coming Soon Transition** | **3 seconds** | Coming soon → available | **Coming soon items becoming live** |
| Front Page | 2 seconds | First 120 products | New promoted products |
| Watchlist | 2-5 seconds | Specific product IDs | Known products |
| Release | 15 seconds | Release page | New releases |
| Regular | 1 minute | All 2000+ products | Comprehensive coverage |
| Keyword Product | 5 seconds | All available products | Any keyword match |

### **🎯 Perfect for Your Use Case:**

#### **Scenario:**
1. **Item announced as "Coming Soon"** → Coming Soon scanner finds it
2. **Item becomes available** → Transition scanner detects within 3 seconds
3. **Keywords match** → Auto-checkout triggered immediately
4. **Notifications sent** → Discord + email alerts

#### **Example Logs:**
```
🔍 Coming Soon Transition scanner: Starting scan (interval=3s)
Coming Soon Transition scanner: Monitoring 15 coming soon items
🎯 COMING SOON → AVAILABLE: Product 12345 now has quantity 12
🎯 KEYWORD MATCH: Canadian Royal Whiskey (coming soon → available)
✅ Coming Soon Transition: Processed Canadian Royal Whiskey (now available)
```

### **🛡️ Safety Features:**

#### **1. Duplicate Prevention:**
- **Marks items as seen** after processing
- **Prevents multiple auto-checkouts** for same item
- **Removes from coming soon tracking** after transition

#### **2. Keyword Filtering:**
- **Only processes items** that match your keywords
- **Respects exclude keywords** (blocks unwanted items)
- **Price cap protection** (respects max price setting)

#### **3. Error Handling:**
- **Continues monitoring** even if one item fails
- **Logs all transitions** for debugging
- **Graceful error recovery**

### **🚀 Setup Instructions:**

#### **1. Enable in .env:**
```bash
# Enable coming soon monitoring (finds new coming soon items)
ENABLE_COMING_SOON_MONITOR=true

# Enable transition monitoring (detects when they become available)
ENABLE_COMING_SOON_TRANSITION_SCANNER=true
COMING_SOON_TRANSITION_INTERVAL_SECONDS=3

# Configure keywords
AUTO_CHECKOUT_INCLUDE_KEYWORDS=canadian,royal,blanton
AUTO_CHECKOUT_EXCLUDE_KEYWORDS=mini,travel
AUTO_CHECKOUT_MAX_PRICE=800
```

#### **2. Rebuild and Start:**
```bash
docker compose up -d --force-recreate monitor
```

#### **3. Monitor Logs:**
```bash
docker compose logs -f monitor
```

### **📈 Expected Results:**

#### **On Startup:**
```
🎯 Coming Soon Transition scanner started - will detect when coming soon items become available!
```

#### **During Operation:**
- **3-second monitoring** of all coming soon items
- **Immediate detection** when items become available
- **Auto-checkout triggered** for keyword matches
- **Notifications sent** for successful transitions

### **🎉 Benefits:**

1. **⚡ Ultra-Fast Detection:** 3-second intervals for coming soon transitions
2. **🎯 Keyword-Aware:** Only auto-checkouts items matching your keywords
3. **🛡️ Safe:** Duplicate prevention and error handling
4. **📱 Notifications:** Discord + email alerts for all transitions
5. **🔧 Configurable:** Adjustable intervals and keywords
6. **📊 Comprehensive:** Works with all other scanners

### **🎯 Perfect Solution for:**
- **High-demand releases** that sell out quickly
- **Coming soon items** you want to auto-checkout
- **Fast transition detection** (2-5 seconds)
- **Keyword-based filtering** for specific items

**This scanner gives you the fastest possible detection of coming soon → available transitions with full auto-checkout support!** 🚀
