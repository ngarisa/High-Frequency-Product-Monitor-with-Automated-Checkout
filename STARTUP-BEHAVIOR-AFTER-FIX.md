# 🚀 Startup Behavior After Coming Soon Fix

## 📊 **What Will Happen When You Start the Container**

After pushing changes and doing a nuclear rebuild, here's **EXACTLY** what will happen:

---

## 1️⃣ **Regular Product Scanner (First ~30 seconds)**

### **Behavior:**
```
🆕 FIRST SCRAPE for category N=4036262580 - will populate DB but skip notifications to avoid flood
Fetched 1983 total products (full catalog) for N=4036262580
Upserting 1983 products into the database
⏭️  Skipping notifications for first scrape - 1983 new, 0 restocked items catalogued
```

### **What This Means:**
- ✅ **NO FLOOD** of regular products
- ✅ All 1983 whiskey products added to database
- ✅ Marked as "seen" to prevent future notifications
- ✅ Only NEW items added AFTER startup will trigger notifications

### **Discord Notifications:**
- ❌ **NONE** from regular scanner on first startup

---

## 2️⃣ **Release Page Scanner (First ~5 seconds)**

### **Behavior:**
```
Starting release scanner (interval=60s) at https://www.finewineandgoodspirits.com/new-whiskey-releases/151
Release scanner: found 12 cards
```

### **What Will Happen:**
For each release card that hasn't been seen before:

#### **Case A: Live Product (has stock)**
```
🔍 Release item 'Kentucky Owl Confiscated' is LIVE (qty=100) - treating as regular product
```

**Discord Notification:**
```
Title: New Product: Kentucky Owl Confiscated
Description:
  Price: $199.99
  Available quantity: 100
  
  🤖 Auto-checkout enabled (keyword match)  ← If keywords match
  🔗 [⚡ INSTANT CHECKOUT](link)
Image: [Product image]
Link: [Product URL with "Add to Cart" button]
```

**Email Notification (if enabled):**
- ✅ Sent with checkout link
- ✅ Product details and image

#### **Case B: Not Live (truly "Coming Soon" or announced)**
```
📢 New Release: Angels Envy Bottled In Bond
Status: Coming Soon
```

**Discord Notification:**
```
Title: New Release Posted
Description:
  Status: Coming Soon  ← Shows actual status
  A new whiskey release has been announced.
  [View Release Page]
Image: [Release card image]
Link: [Release page URL]
```

**Email Notification (if enabled):**
- ✅ Sent as release announcement
- ❌ NO checkout link (not available yet)

### **Expected Discord Notifications:**
- ✅ **YES** - You will get notifications for ALL unseen release cards
- ✅ Cards are marked as seen after first notification
- ✅ Mix of "New Product" (live) and "New Release Posted" (announced)

---

## 3️⃣ **Coming Soon Monitor (First ~10-15 seconds)** ⭐ **NEW!**

### **Behavior:**
```
Starting Coming Soon monitor (interval=300s)
📋 First run will send ALL coming soon items to Discord for client review
ComingSoon assembler scan kept 48 items (from 100 total records)
🆕 FIRST RUN: Sending 48 coming soon items to Discord for client review
📋 Client can search Discord for 'Coming Soon' and add desired keywords
```

### **What Will Happen:**
For EACH coming soon item (Tullamore Dew, Angels Envy, Jack Daniel's Heritage, etc.):

**Discord Notification:**
```
Title: Coming Soon: Tullamore Dew Irish Whiskey 2x750 mL Multipack
Description:
  Expected price: $54.99
  Watch this page for when it goes live.
  
  👤 Manual checkout available  ← Only if URL is valid
  🔗 [⚡ INSTANT CHECKOUT](link)
Image: /file/v5618001651590806153/general/image-coming-soon.jpg
Link: https://www.finewineandgoodspirits.com/tullamore-dew-irish-whiskey-2x750-ml-multipack/product/100036440
```

**When you click the link:**
```html
<button type="button" class="add-to-cart-button button full-width false" disabled="">
  Coming Soon
</button>
```
(Disabled button - can't actually purchase yet)

**Email Notification (if enabled):**
- ✅ Sent for each coming soon item
- ✅ Product name, price, image, link
- ❌ NO checkout link (disabled button)

### **Expected Discord Notifications:**
- ✅ **YES - FLOOD OF ~48 ITEMS** (intentional!)
- ✅ All have "Coming Soon:" prefix
- ✅ All have images (or placeholder)
- ✅ All have links to product pages
- ✅ Product pages show disabled "Coming Soon" button

---

## 📈 **Total Startup Notifications Summary**

### **Regular Scanner:**
- Discord: **0 notifications** (flood prevention)
- Email: **0 emails**

### **Release Scanner:**
- Discord: **~12 notifications** (mix of live products and announcements)
  - Live products: "New Product: ..." with checkout links
  - Announced: "New Release Posted" with status
- Email: **~12 emails** (if enabled)

### **Coming Soon Monitor:**
- Discord: **~48 notifications** 🔔 (INTENTIONAL FLOOD!)
  - All: "Coming Soon: ..." with disabled button
- Email: **~48 emails** (if enabled)

### **TOTAL:**
- Discord: **~60 notifications**
- Email: **~60 emails** (if enabled)

---

## 🎯 **What You Should See in Discord**

### **Immediate Flood (first 30 seconds):**
```
📢 Coming Soon: Tullamore Dew Irish Whiskey 2x750 mL Multipack
📢 Coming Soon: Angels Envy Bottled In Bond Straight Bourbon
📢 Coming Soon: Jack Daniel's Heritage Barrel Single Barrel Tennessee Whiskey
... (45 more coming soon items)

📢 New Release Posted: Kentucky Owl Confiscated
📢 New Product: Blanton's Single Barrel  ← If live with stock
📢 New Release Posted: Pappy Van Winkle 23 Year
... (9 more release items)
```

### **After First Startup:**
- ✅ Regular products: Only NEW items added after startup
- ✅ Release scanner: Only NEW release cards
- ✅ Coming soon: Only NEW coming soon items added by FWGS

---

## 🔍 **How to Verify Each Scanner**

### **1. Regular Scanner (No Flood)**
```powershell
docker logs monitor 2>&1 | Select-String "FIRST SCRAPE"
```
**Expected:**
```
🆕 FIRST SCRAPE for category N=4036262580 - will populate DB but skip notifications
⏭️  Skipping notifications for first scrape - 1983 new, 0 restocked items catalogued
```

### **2. Release Scanner (Live Detection)**
```powershell
docker logs monitor 2>&1 | Select-String "Release item.*LIVE"
```
**Expected:**
```
🔍 Release item 'Kentucky Owl' is LIVE (qty=100) - treating as regular product
```

### **3. Coming Soon Monitor (Flood)**
```powershell
docker logs monitor 2>&1 | Select-String "FIRST RUN.*coming soon"
```
**Expected:**
```
🆕 FIRST RUN: Sending 48 coming soon items to Discord for client review
```

---

## 📝 **Coming Soon Notification Details**

### **Includes:**
- ✅ **Title:** "Coming Soon: [Product Name]"
- ✅ **Price:** Expected price (if available)
- ✅ **Image:** Product image OR placeholder (`image-coming-soon.jpg`)
- ✅ **Link:** Direct URL to product page
- ✅ **Message:** "Watch this page for when it goes live."

### **Does NOT Include:**
- ❌ Auto-checkout trigger (product not available)
- ❌ Active "Add to Cart" button (disabled)
- ❌ Quantity (always 0)

### **When Clicked:**
- User goes to FWGS product page
- Sees product details
- Sees **disabled** "Coming Soon" button
- **CANNOT** purchase yet

---

## 🚦 **Timeline of Events**

```
T+0s:   Container starts
T+5s:   Release scanner starts, scans 12 cards
T+5s:   → Sends 12 Discord notifications (mix of live + announced)
T+10s:  Coming soon monitor starts
T+10s:  → Fetches 48 coming soon items from API
T+15s:  → Sends 48 Discord notifications (all "Coming Soon: ...")
T+30s:  Regular scanner completes first scrape
T+30s:  → NO notifications (flood prevention)
T+60s:  Release scanner second run (only new items)
T+300s: Coming soon monitor second run (only new items)
```

---

## ✅ **Client Workflow After Startup**

### **Step 1: Review Coming Soon Flood**
```
1. Open Discord
2. Search: "Coming Soon"
3. See ~48 upcoming products
4. Identify desired products (e.g., "Tullamore Dew", "Angels Envy")
```

### **Step 2: Add Keywords**
```
1. Go to UI → Keywords tab
2. Add: "tullamore, angels envy, jack daniel heritage"
3. Click "Apply Settings to Container"
4. Run: docker compose up -d --force-recreate monitor
```

### **Step 3: Auto-Checkout Ready**
```
When FWGS makes "Tullamore Dew" live:
  → Regular scanner detects it (new product)
  → Keywords match
  → Auto-checkout triggers! 🎉
  → Discord: "🤖 Auto-checkout enabled"
  → Order placed automatically
```

---

## 🎉 **Summary**

**What you'll see:**
- ✅ ~48 Coming Soon notifications (FLOOD - expected!)
- ✅ ~12 Release notifications (mix of live + announced)
- ✅ 0 Regular product notifications (flood prevention)

**What you should do:**
- ✅ Search "Coming Soon" in Discord
- ✅ Review upcoming products
- ✅ Add desired keywords
- ✅ Wait for auto-checkout magic! ✨

**This is ALL working as intended!** 🎯


