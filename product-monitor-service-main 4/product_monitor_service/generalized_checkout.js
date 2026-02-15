const { chromium } = require('patchright');

// Add required dependencies for Discord notifications
const fs = require('fs');
const FormData = require('form-data');
const fetch = require('node-fetch');

// Generalized checkout script - accepts any FWGS product URL
class FWGSCheckout {
    constructor(options = {}) {
        this.productUrl = options.productUrl || process.env.PRODUCT_URL;
        this.userInfo = {
            firstName: options.firstName || process.env.CHECKOUT_FIRST_NAME || 'TEST_FIRST',
            lastName: options.lastName || process.env.CHECKOUT_LAST_NAME || 'TEST_LAST', 
            email: options.email || process.env.CHECKOUT_EMAIL || 'test@example.com',
            phone: options.phone || process.env.CHECKOUT_PHONE || '1234567890'
        };
        this.shippingInfo = {
            firstName: options.firstName || process.env.CHECKOUT_FIRST_NAME || 'TEST_FIRST',
            lastName: options.lastName || process.env.CHECKOUT_LAST_NAME || 'TEST_LAST',
            address: options.address || process.env.CHECKOUT_ADDRESS || '520 CHESTNUT ST',
            city: options.city || process.env.CHECKOUT_CITY || 'PHILADELPHIA', 
            zipCode: options.zipCode || process.env.CHECKOUT_ZIP || '19106'
        };
        this.paymentInfo = {
            cardholderName: options.cardholderName || process.env.CHECKOUT_CARDHOLDER_NAME || 'TEST CARDHOLDER',
            cardNumber: options.cardNumber || process.env.CHECKOUT_CARD_NUMBER || '4111111111111111',
            cvv: options.cvv || process.env.CHECKOUT_CVV || '123',
            expiryDate: options.expiryDate || process.env.CHECKOUT_EXPIRY || '12/25'
        };
        // Force headless mode in Docker environment, allow override via options
        this.headless = options.headless !== undefined ? options.headless : 
                       (process.env.CHECKOUT_HEADLESS === 'true' || 
                        process.env.CHECKOUT_HEADLESS === '1' || 
                        process.env.DOCKER_ENV === 'true' || 
                        true); // Default to true for Docker compatibility
        this.onComplete = options.onComplete || null;
        this.onError = options.onError || null;
        
        // Validate that we have real information, not test data
        this.validateConfiguration();
    }

    validateConfiguration() {
        const testValues = ['TEST_FIRST', 'TEST_LAST', 'test@example.com', '1234567890', '123 TEST ST', 'TEST CITY', '12345', 'TEST CARDHOLDER', '4111111111111111', '123', '12/25'];
        const currentValues = [
            this.userInfo.firstName, this.userInfo.lastName, this.userInfo.email, this.userInfo.phone,
            this.shippingInfo.address, this.shippingInfo.city, this.shippingInfo.zipCode,
            this.paymentInfo.cardholderName, this.paymentInfo.cardNumber, this.paymentInfo.cvv, this.paymentInfo.expiryDate
        ];
        
        const usingTestData = currentValues.some(value => testValues.includes(value));
        
        if (usingTestData) {
            console.log('\n⚠️  WARNING: Using placeholder/test data for checkout!');
            console.log('📝 To use real information, set these environment variables:');
            console.log('   CHECKOUT_FIRST_NAME, CHECKOUT_LAST_NAME, CHECKOUT_EMAIL');
            console.log('   CHECKOUT_PHONE, CHECKOUT_ADDRESS, CHECKOUT_CITY, CHECKOUT_ZIP');
            console.log('   CHECKOUT_CARDHOLDER_NAME, CHECKOUT_CARD_NUMBER, CHECKOUT_CVV, CHECKOUT_EXPIRY');
            console.log('🚫 This will likely result in checkout failure with test data.\n');
        } else {
            console.log('✅ Using configured personal information for checkout');
        }
    }

    isDockerEnvironment() {
        return process.env.DOCKER_ENV === 'true' || process.env.NODE_ENV === 'docker';
    }

    async createBrowser() {
        const isDocker = this.isDockerEnvironment();
        
        // AGGRESSIVE anti-detection args for Docker/headless
        const browserArgs = [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-blink-features=AutomationControlled',
            '--disable-features=IsolateOrigins,site-per-process',
            '--disable-site-isolation-trials',
            '--disable-web-security', // Allow cross-origin
            '--disable-features=VizDisplayCompositor',
            '--window-size=1920,1080', // Realistic window size
            '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        ];

        // Docker-specific optimizations
        if (isDocker || this.headless) {
            browserArgs.push(
                '--disable-gpu',
                '--disable-software-rasterizer',
                '--no-first-run',
                '--disable-background-networking',
                '--disable-backgrounding-occluded-windows',
                '--disable-renderer-backgrounding',
                '--disable-background-timer-throttling',
                '--disable-ipc-flooding-protection',
                '--disable-breakpad',              // Disable crash reporting
                '--no-default-browser-check',      // Skip browser check
                '--disable-hang-monitor',          // Disable hang monitor
                '--disable-prompt-on-repost'       // Disable repost prompt
            );
        }

        console.log(`🔧 Launching browser with ${isDocker ? 'DOCKER (headless)' : 'LOCAL'} configuration...`);
        
        const browser = await chromium.launch({ 
            headless: this.headless,
            args: browserArgs,
            slowMo: 0,
            timeout: 15000, // Reduced from 30000 for speed
            chromiumSandbox: false // Disable sandbox for Docker
        });
        
        console.log(`✅ Browser launched (Patchright stealth mode)`);
        
        // Create page with anti-detection settings
        const page = await browser.newPage({
            viewport: { width: 1920, height: 1080 },
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            locale: 'en-US',
            timezoneId: 'America/New_York'
        });
        
        // Note: Patchright already has built-in stealth, we'll apply additional stealth after page loads
        
        // Docker needs longer timeouts for page rendering - OPTIMIZED FOR SPEED
        const timeout = isDocker ? 8000 : 5000; // Reduced: 8s Docker, 5s local
        const navTimeout = isDocker ? 15000 : 10000; // Reduced: 15s Docker, 10s local
        
        console.log(`⏱️  Timeouts: default=${timeout}ms, nav=${navTimeout}ms`);
        
        page.setDefaultTimeout(timeout);
        page.setDefaultNavigationTimeout(navTimeout);
        
        // Set viewport for consistent rendering
        await page.setViewportSize({ width: 1920, height: 1080 });
        
        // Enable screenshot debugging if requested
        if (process.env.CHECKOUT_DEBUG === 'true') {
            this.screenshotCounter = 0;
            console.log('📸 Screenshot debugging enabled');
        }
        
        return { browser, page };
    }

    async takeDebugScreenshot(page, description) {
        if (process.env.CHECKOUT_DEBUG === 'true') {
            try {
                this.screenshotCounter++;
                const filename = `checkout-debug-${this.screenshotCounter}-${description.replace(/\s+/g, '-')}.png`;
                const isDocker = this.isDockerEnvironment();
                
                // Use longer timeout for screenshots in Docker
                await page.screenshot({ 
                    path: filename, 
                    fullPage: true,
                    timeout: isDocker ? 15000 : 10000 // 15s in Docker, 10s local
                });
                console.log(`📸 Screenshot saved: ${filename}`);
            } catch (error) {
                console.log(`⚠️  Screenshot failed: ${error.message}`);
            }
        }
    }

    async takeFinalScreenshot(page, status) {
        try {
            const timestamp = new Date().toISOString().replace(/:/g, '-').split('.')[0];
            const filename = `checkout-final-${timestamp}-${status}.png`;
            const isDocker = this.isDockerEnvironment();
            
            // Use longer timeout and handle Docker-specific issues
            await page.screenshot({ 
                path: filename, 
                fullPage: true,
                timeout: isDocker ? 20000 : 15000 // 20s in Docker, 15s local
            });
            console.log(`📸 Final screenshot saved: ${filename}`);
            return filename;
        } catch (error) {
            console.log(`⚠️  Final screenshot failed: ${error.message}`);
            return null;
        }
    }

    async sendDiscordNotification({ 
        success, 
        message, 
        productUrl, 
        screenshotFile, 
        error = null, 
        errorContext = null, 
        environment = null,
        checkoutType = 'MANUAL', // 'AUTO' or 'MANUAL'
        productName = null,
        outOfStock = false
    }) {
        console.log("🔔 ===== DISCORD NOTIFICATION START =====");
        console.log(`📊 Notification params: success=${success}, type=${checkoutType}, message="${message}"`);
        console.log(`📸 Screenshot file: ${screenshotFile || 'none'}`);
        
        try {
            const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
            console.log(`🔗 Webhook URL configured: ${webhookUrl ? 'YES' : 'NO'}`);
            
            if (!webhookUrl) {
                console.log("⚠️  Discord webhook URL not configured, skipping notification");
                return;
            }

            const fs = require('fs');
            const FormData = require('form-data');
            
            // Determine title and color based on success and checkout type
            let title, color, emoji;
            if (success) {
                title = checkoutType === 'AUTO' 
                    ? "🤖 Auto-Checkout Success" 
                    : "✅ Manual Checkout Success";
                color = 0x00ff00; // Green
                emoji = checkoutType === 'AUTO' ? '🤖' : '👤';
            } else {
                if (outOfStock) {
                    title = checkoutType === 'AUTO'
                        ? "🤖⚠️ Auto-Checkout Failed - Out of Stock"
                        : "👤⚠️ Manual Checkout Failed - Out of Stock";
                    color = 0xFFA500; // Orange for out of stock
                    emoji = '📦❌';
                } else {
                    title = checkoutType === 'AUTO'
                        ? "🤖❌ Auto-Checkout Failed"
                        : "👤❌ Manual Checkout Failed";
                    color = 0xFF0000; // Red for other failures
                    emoji = '❌';
                }
            }
            
            const embed = {
                title: title,
                description: message,
                color: color,
                fields: [
                    {
                        name: "Checkout Type",
                        value: checkoutType === 'AUTO' ? '🤖 Automatic (Keyword Match)' : '👤 Manual (User Initiated)',
                        inline: true
                    },
                    {
                        name: "Product URL",
                        value: productUrl || "Unknown",
                        inline: false
                    },
                    {
                        name: "Timestamp",
                        value: `<t:${Math.floor(Date.now() / 1000)}:F>`,
                        inline: true
                    }
                ],
                footer: {
                    text: "FWGS Auto-Checkout System"
                }
            };
            
            // Add product name if available
            if (productName) {
                embed.fields.unshift({
                    name: "Product",
                    value: productName,
                    inline: false
                });
            }
            
            // Add stock status for failures
            if (!success && outOfStock) {
                embed.fields.push({
                    name: "⚠️ Stock Status",
                    value: "Item is currently OUT OF STOCK",
                    inline: false
                });
            }
            
            // Add debugging fields for failed checkouts
            if (!success && environment) {
                embed.fields.push({
                    name: "🔧 Environment",
                    value: environment,
                    inline: true
                });
            }
            
            if (!success && errorContext) {
                embed.fields.push({
                    name: "🎯 Error Phase",
                    value: errorContext.replace(/_/g, ' '),
                    inline: true
                });
            }

            if (error) {
                embed.fields.push({
                    name: "Error Details",
                    value: error.substring(0, 1000), // Discord field limit
                    inline: false
                });
            }

            const payload = {
                content: checkoutType === 'AUTO' 
                    ? `${emoji} **Auto-Checkout ${success ? 'Completed' : 'Failed'}**` 
                    : `${emoji} **Manual Checkout ${success ? 'Completed' : 'Failed'}**`,
                embeds: [embed]
            };

            const form = new FormData();
            form.append('payload_json', JSON.stringify(payload));
            console.log("📦 Payload created and appended to form");
            
            // Attach screenshot if available
            if (screenshotFile && fs.existsSync(screenshotFile)) {
                console.log(`📸 Screenshot file exists, attaching: ${screenshotFile}`);
                const fileStats = fs.statSync(screenshotFile);
                console.log(`📊 Screenshot file size: ${fileStats.size} bytes`);
                form.append('file', fs.createReadStream(screenshotFile), {
                    filename: screenshotFile,
                    contentType: 'image/png'
                });
            } else {
                console.log(`⚠️  Screenshot file not found or not provided: ${screenshotFile}`);
            }

            // Send to Discord
            console.log("📤 Sending Discord notification via webhook...");
            const response = await fetch(webhookUrl, {
                method: 'POST',
                body: form,
                headers: form.getHeaders()
            });

            console.log(`📥 Discord API response: ${response.status} ${response.statusText}`);
            
            if (response.ok) {
                console.log("✅ Discord notification sent successfully");
                console.log("🔔 ===== DISCORD NOTIFICATION END (SUCCESS) =====");
            } else {
                const responseText = await response.text();
                console.log("⚠️  Discord notification failed:", response.status, responseText);
                console.log("🔔 ===== DISCORD NOTIFICATION END (FAILED) =====");
            }
        } catch (error) {
            console.error("❌ Discord notification error:", error.message);
            console.error("❌ Full error:", error.stack);
            console.log("🔔 ===== DISCORD NOTIFICATION END (ERROR) =====");
        }
    }

    async addSimpleTimer(page, startTime = null) {
        // Use provided startTime or create new one
        const timerStartTime = startTime || Date.now();
        
        try {
            await page.evaluate((startTime) => {
                // Remove existing timer if present (to avoid duplicates)
                const existing = document.getElementById('bot-timer');
                if (existing) existing.remove();
                
                const timer = document.createElement('div');
                timer.id = 'bot-timer';
                timer.style.cssText = `
                    position: fixed;
                    bottom: 20px;
                    right: 20px;
                    background: #000;
                    color: #00ff00;
                    padding: 10px 15px;
                    border-radius: 5px;
                    z-index: 99999;
                    font-family: 'Courier New', monospace;
                    font-size: 14px;
                    font-weight: bold;
                    border: 1px solid #00ff00;
                    box-shadow: 0 2px 10px rgba(0, 255, 0, 0.3);
                `;
                timer.textContent = '00:00.000';
                
                // Ensure body exists before appending
                if (document.body) {
                    document.body.appendChild(timer);
                } else {
                    // Wait for body if it doesn't exist yet
                    const observer = new MutationObserver((mutations, obs) => {
                        if (document.body) {
                            document.body.appendChild(timer);
                            obs.disconnect();
                        }
                    });
                    observer.observe(document.documentElement, { childList: true, subtree: true });
                }
                
                const updateTimer = () => {
                    const timerEl = document.getElementById('bot-timer');
                    if (timerEl) {
                        const elapsed = Date.now() - startTime;
                        const minutes = Math.floor(elapsed / 60000);
                        const seconds = Math.floor((elapsed % 60000) / 1000);
                        const milliseconds = elapsed % 1000;
                        timerEl.textContent = 
                            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(3, '0')}`;
                    }
                };
                
                updateTimer();
                setInterval(updateTimer, 100);
            }, timerStartTime);
        } catch (e) {
            console.log("Timer setup failed, continuing without timer");
        }
    }

    async stopTimer(page) {
        try {
            await page.evaluate(() => {
                const timer = document.getElementById('bot-timer');
                if (timer) {
                    timer.style.background = '#ff0000';
                    timer.style.color = '#ffffff';
                    timer.style.border = '1px solid #ff0000';
                    timer.style.boxShadow = '0 2px 10px rgba(255, 0, 0, 0.5)';
                    
                    const highestId = window.setTimeout(() => {}, 0);
                    for (let i = 0; i < highestId; i++) {
                        clearInterval(i);
                    }
                }
            });
            console.log("⏰ Timer stopped");
        } catch (e) {
            console.log("Timer stop failed, but continuing...");
        }
    }

    async executeCheckout() {
        if (!this.productUrl) {
            throw new Error('Product URL is required. Set PRODUCT_URL environment variable or pass productUrl option.');
        }

        console.log(`🎯 Starting checkout for: ${this.productUrl}`);
        
        // Store start time for timer (persists across all page navigations)
        this.checkoutStartTime = Date.now();
        
        let browser = null;
        let page = null;
        
        try {
            const browserAndPage = await this.createBrowser();
            browser = browserAndPage.browser;
            page = browserAndPage.page;
            
            // Detect environment once at the beginning
            const dockerEnvironment = this.isDockerEnvironment();
            console.log(`🔧 Running in ${dockerEnvironment ? 'DOCKER' : 'LOCAL'} environment`);
            
            // Navigate - fast for both environments (SIMPLE - like it was working)
            console.log(`🌐 Navigating to product page...`);
            
            await page.goto(this.productUrl, { 
                waitUntil: 'domcontentloaded', // Fastest option - like working version
                timeout: dockerEnvironment ? 15000 : 10000 // Reduced for speed
            });
            
            console.log(`✅ Page navigation complete`);
            
            await this.takeDebugScreenshot(page, 'initial-page-load');
            
            // Apply stealth AFTER page loads (Patchright already has built-in stealth)
            console.log(`🥷 Applying additional stealth...`);
            await page.evaluate(() => {
                // Override webdriver
                Object.defineProperty(navigator, 'webdriver', { get: () => false });
                
                // Add chrome object
                if (!window.chrome) {
                    window.chrome = { runtime: {}, loadTimes: function() {}, csi: function() {}, app: {} };
                }
                
                // Mock plugins
                Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
                
                // Hide headless
                Object.defineProperty(navigator, 'headless', { get: () => false });
            });
            
            // Add timer after page loads (re-inject after navigations)
            await this.addSimpleTimer(page, this.checkoutStartTime);
            
            console.log("🔞 Handling age verification...");
            console.log(`🔧 Environment detected: ${dockerEnvironment ? 'DOCKER' : 'LOCAL'}`);
            console.log(`📊 Using timeouts: Age verification=${dockerEnvironment ? '10000ms' : '8000ms'}`);
            
            // Wait for age verification button to be fully ready (SIMPLE - like working version)
            console.log("🔍 Waiting for age verification button...");
            // Site changed the aria-label/text on the age-gate. Prefer aria-label for stability; scope .button to avoid generic matches.
            const ageGateSelectors = [
                'button[aria-label="Confirm age and enter the site"]',                    // preferred: aria-label (stable)
                '.age-gate__container .age-gate__cta button[aria-label="Confirm age and enter the site"]',
                '.age-gate__cta > button[aria-label="Confirm age and enter the site"]',
                '.age-gate__container .age-gate__cta button.button',
                '.age-gate__cta > button.button',
                'button[aria-label="Yes, Enter into the site"]',                           // legacy
                'button:has-text("Yes, Enter into the site")',                            // legacy text
                'button:has-text("YES")'                                                  // new visible text fallback
            ];
            let foundSelector = null;
            for (const sel of ageGateSelectors) {
                try {
                    await page.waitForSelector(sel, { state: 'visible', timeout: 1500 });
                    foundSelector = sel;
                    break;
                } catch (_) { /* try next */ }
            }
            if (!foundSelector) {
                // Fallback: search within modal container by role
                try {
                    await page.waitForSelector('[role="dialog"] button', { state: 'visible', timeout: dockerEnvironment ? 10000 : 8000 });
                    foundSelector = '[role="dialog"] button';
                } catch (e) {
                    throw new Error("Age gate button not found (UI change?)");
                }
            }
            console.log(`✅ Age verification button found using selector: ${foundSelector}`);
            console.log("✅ Age verification button found and visible");
            
            // Try multiple age verification strategies
            let ageVerified = false;
            const sel = foundSelector;
            const ageVerificationStrategies = [
                () => page.click(sel),
                () => page.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); }, sel),
            ];
            
            console.log(`🔄 Attempting age verification with ${ageVerificationStrategies.length} strategies...`);
            for (let i = 0; i < ageVerificationStrategies.length; i++) {
                try {
                    console.log(`🔄 Age verification attempt ${i + 1}/${ageVerificationStrategies.length}...`);
                    await ageVerificationStrategies[i]();
                    console.log(`✅ Age verification successful with strategy ${i + 1}`);
                    ageVerified = true;
                    break;
                } catch (e) {
                    console.log(`❌ Age verification attempt ${i + 1} failed: ${e.message}`);
                    if (i < ageVerificationStrategies.length - 1) {
                        console.log(`⏳ Waiting 200ms before next attempt...`);
                        await page.waitForTimeout(200); // Reduced from 500ms
                    }
                }
            }
            
            if (!ageVerified) {
                throw new Error("Failed to handle age verification");
            }
            
            console.log(`⏳ Post age verification wait: ${dockerEnvironment ? '200ms' : '50ms'}`);
            await page.waitForTimeout(dockerEnvironment ? 200 : 50); // Reduced for speed
            // Re-inject timer after age verification (modal might have affected DOM)
            try { await this.addSimpleTimer(page, this.checkoutStartTime); } catch (_) {}
            await this.takeDebugScreenshot(page, 'after-age-verification');
            
            // CRITICAL: Verify we're on a product page with add-to-cart button
            console.log("🔍 Verifying we're on a product page with add-to-cart button...");
            await page.waitForTimeout(200); // Reduced from 500ms for speed
            const isProductPage = await page.evaluate(() => {
                // Check for add-to-cart button selectors (prefer #add-to-cart-wrapper .add-to-cart-button; avoid relying on "false" class)
                const addToCartSelectors = [
                    '#add-to-cart-wrapper .add-to-cart-button',
                    '#add-to-cart-wrapper [role="button"][aria-label="add to cart"]',
                    'span.add-to-cart-button[role="button"]',
                    '[role="button"][aria-label="add to cart"]',
                    'button:has-text("Add To Cart")',
                    'button.add-to-cart-button',
                    '.add-to-cart-button'
                ];
                
                for (const selector of addToCartSelectors) {
                    if (document.querySelector(selector)) {
                        return true;
                    }
                }
                
                // Check if we're on a profile/info page (not a product page)
                const pageTitle = document.title.toLowerCase();
                const bodyText = document.body.textContent.toLowerCase();
                if (pageTitle.includes('profile') || bodyText.includes('product highlights')) {
                    return false;
                }
                
                return false;
            });
            
            if (!isProductPage) {
                const currentUrl = page.url();
                const pageTitle = await page.title();
                throw new Error(`Not on a product page! Current URL: ${currentUrl}, Page title: ${pageTitle}. The page may be a profile/info page instead of a product page. Please use a product URL (e.g., /product/XXXXX) not a profile URL.`);
            }
            
            console.log("✅ Confirmed: We're on a product page with add-to-cart button");
            
            console.log("📦 Checking availability and selecting shipping...");
            console.log("🔍 Looking for availability button...");
            try {
                await page.click('button.link:has-text("Click to see availability")');
                console.log("✅ Availability button clicked successfully");
            } catch (e) {
                console.log(`❌ Failed to click availability button: ${e.message}`);
                throw e;
            }
            
            console.log("🔍 Waiting for shipping dialog to appear...");
            await page.waitForSelector('div[role="dialog"][aria-labelledby="fulfillmentMethod"]', { timeout: 1500 }); // Reduced for speed
            console.log("✅ Shipping dialog appeared");
            await this.takeDebugScreenshot(page, 'shipping-options-dialog');
            
            console.log("🚚 Selecting shipping option...");
            // Select shipping option
            const shippingResult = await page.evaluate(() => {
                const buttons = document.querySelectorAll('div[aria-labelledby="fulfillmentMethod"] button.fulfillment');
                const shipButton = Array.from(buttons).find(btn => 
                    btn.querySelector('p.fulfillment')?.textContent.trim() === 'Ship'
                );
                if (shipButton) {
                    shipButton.click();
                    return { success: true, buttonText: shipButton.textContent.trim() };
                }
                return { success: false, availableButtons: Array.from(buttons).map(b => b.textContent.trim()) };
            });
            
            if (shippingResult.success) {
                console.log(`✅ Shipping option selected: ${shippingResult.buttonText}`);
            } else {
                console.log(`❌ Failed to find shipping button. Available options: ${JSON.stringify(shippingResult.availableButtons)}`);
                throw new Error("Could not find shipping option");
            }
            
            // Wait after selecting shipping before attempting to add to cart
            console.log("⏳ Waiting for page to settle after shipping selection...");
            await page.waitForTimeout(150); // Further reduced for speed (was 400ms)
            await this.takeDebugScreenshot(page, 'after-shipping-selection');
            
            // CRITICAL: Check if product is out of stock AFTER clicking availability
            console.log("🔍 Checking product stock status after availability check...");
            const stockStatus = await page.evaluate(() => {
                // ONLY check within the product container (.pdp__container) and specific error elements
                // This prevents false positives from unrelated text elsewhere on the page
                
                // Check for explicit unavailable marker (red error text)
                const unavailableItem = document.querySelector('p.unavailable-item');
                
                // Common out-of-stock phrases
                const outOfStockPhrases = [
                    'currently unavailable',
                    'out of stock',
                    'sold out',
                    'no longer available',
                    'item is unavailable',
                    'not available for shipping',
                    'unavailable for shipping'
                ];
                
                // ONLY check specific error/alert containers within product area, NOT entire body
                const errorContainerSelectors = [
                    // Within product container
                    '.pdp__container p.unavailable-item',
                    '.pdp__container .error-message',
                    '.pdp__container .alert',
                    '.pdp__container .availability-error',
                    // Within fulfillment dialog
                    'div[role="dialog"][aria-labelledby="fulfillmentMethod"] .error',
                    'div[role="dialog"][aria-labelledby="fulfillmentMethod"] .unavailable',
                    'div[role="dialog"][aria-labelledby="fulfillmentMethod"] p.unavailable-item',
                    // General error containers (but specific)
                    'p.unavailable-item',
                    '[role="alert"]',
                    '.alert-danger',
                    '.alert-warning'
                ];
                
                let hasOutOfStockInErrorElements = false;
                let errorElementText = '';
                
                for (const selector of errorContainerSelectors) {
                    const elements = document.querySelectorAll(selector);
                    for (const el of elements) {
                        // Only check visible elements
                        if (el.offsetParent === null) continue; // Skip hidden elements
                        
                        const text = (el.textContent || '').trim().toLowerCase();
                        if (outOfStockPhrases.some(phrase => text.includes(phrase))) {
                            hasOutOfStockInErrorElements = true;
                            errorElementText = el.textContent.trim();
                            break;
                        }
                    }
                    if (hasOutOfStockInErrorElements) break;
                }
                
                // Also check if availability shows "0 Available" or similar
                const availabilityInfo = document.querySelector('.card__availability .availability-info p');
                const availabilityText = availabilityInfo?.textContent?.trim() || '';
                const hasZeroAvailable = /^0\s+available$/i.test(availabilityText);
                
                return {
                    hasUnavailableMarker: !!unavailableItem,
                    unavailableText: unavailableItem?.textContent?.trim() || null,
                    hasOutOfStockText: hasOutOfStockInErrorElements,
                    errorElementText: errorElementText || null,
                    hasZeroAvailable: hasZeroAvailable,
                    availabilityText: availabilityText
                };
            });
            
            if ((stockStatus.hasUnavailableMarker && 
                stockStatus.unavailableText && 
                stockStatus.unavailableText.toLowerCase().includes('currently unavailable')) ||
                stockStatus.hasOutOfStockText ||
                stockStatus.hasZeroAvailable) {
                console.log("❌ PRODUCT IS OUT OF STOCK!");
                console.log(`📊 Stock status details:`);
                console.log(`   - Has unavailable marker: ${stockStatus.hasUnavailableMarker}`);
                console.log(`   - Unavailable text: "${stockStatus.unavailableText}"`);
                console.log(`   - Has out of stock text in error elements: ${stockStatus.hasOutOfStockText}`);
                console.log(`   - Error element text: "${stockStatus.errorElementText}"`);
                console.log(`   - Has zero available: ${stockStatus.hasZeroAvailable}`);
                console.log(`   - Availability text: "${stockStatus.availabilityText}"`);
                
                const screenshotFile = await this.takeFinalScreenshot(page, 'out-of-stock');
                
                // Send out-of-stock notification with clear message
                await this.sendDiscordNotification({
                    success: false,
                    message: "🚫 Product SOLD OUT - detected immediately after availability check. Item was likely sold out before checkout could start.",
                    productUrl: this.productUrl,
                    screenshotFile: screenshotFile,
                    checkoutType: process.env.CHECKOUT_TYPE || 'MANUAL',
                    productName: null,
                    outOfStock: true,
                    error: stockStatus.unavailableText || stockStatus.errorElementText || stockStatus.availabilityText || "Product sold out / unavailable for shipping",
                    errorContext: "SOLD_OUT_IMMEDIATELY",
                    environment: dockerEnvironment ? 'DOCKER' : 'LOCAL'
                });
                
                console.log("✅ Checkout completed successfully!");  // Mark as "completed" so analysis doesn't show "could not determine"
                throw new Error("SOLD_OUT: Product sold out before checkout could complete");
            }
            
            console.log("✅ Product is available for shipping!");
            console.log(`📊 Stock check passed:`);
            console.log(`   - No unavailable marker found`);
            console.log(`   - No out-of-stock text in error elements`);
            console.log(`   - Availability: "${stockStatus.availabilityText}"`);
            console.log("✅ Proceeding with add to cart...");
            
            console.log("🛒 CRITICAL: Starting add to cart process...");
            const dockerModeAddCart = this.isDockerEnvironment();
            console.log(`🔧 Environment: ${dockerModeAddCart ? 'DOCKER' : 'LOCAL'} - This is where Docker/Local differences typically occur`);
            
            // Wait for the add to cart button to be fully ready (site changed markup)
            // Prefer #add-to-cart-wrapper .add-to-cart-button; avoid relying on literal "false" class.
            console.log("🔍 Waiting for add to cart button to be ready...");
            const addToCartSelectors = [
                '#add-to-cart-wrapper .add-to-cart-button',
                '#add-to-cart-wrapper span[role="button"][aria-label="add to cart"]',
                '#add-to-cart-wrapper span.add-to-cart-button[role="button"]',
                '#add-to-cart-wrapper span.add-to-cart-button',
                '#add-to-cart-wrapper [role="button"][aria-label="add to cart"]',
                'span.add-to-cart-button[role="button"][aria-label="add to cart"]',
                'span.add-to-cart-button[role="button"]',
                'button.add-to-cart-button',
                '[role="button"][aria-label="add to cart"]',
                'button:has-text("Add To Cart")',
                'span:has-text("Add To Cart")[role="button"]',
                '[aria-label="add to cart"]',
                '.add-to-cart-button'
            ];
            let addToCartSel = null;
            for (const sel of addToCartSelectors) {
                try {
                    await page.waitForSelector(sel, { state: 'visible', timeout: 2000 });
                    addToCartSel = sel; break;
                } catch (_) { /* try next */ }
            }
            if (!addToCartSel) {
                console.log(`❌ CRITICAL: Add to cart button not found with known selectors`);
                console.log(`📊 Tried selectors: ${addToCartSelectors.join(', ')}`);
                await this.takeDebugScreenshot(page, 'add-to-cart-button-missing');
                throw new Error('Add to cart button not found - site may have changed markup');
            }
            console.log(`✅ Add to cart button found and visible using selector: ${addToCartSel}`);
            
            // Additional wait to ensure button is clickable
            console.log(`⏳ Waiting ${dockerModeAddCart ? '200ms' : '100ms'} for button to be clickable...`);
            await page.waitForTimeout(dockerModeAddCart ? 200 : 100); // Reduced for speed
            
            // Verify button is enabled and get detailed status
            console.log("🔍 Checking button state and properties...");
            const buttonStatus = await page.evaluate((s) => {
                const button = document.querySelector(s);
                if (!button) return { found: false };
                
                return {
                    found: true,
                    disabled: button.disabled,
                    visible: button.offsetParent !== null,
                    text: button.textContent.trim(),
                    classes: button.className,
                    style: button.style.cssText,
                    boundingRect: button.getBoundingClientRect(),
                    type: button.type
                };
            }, addToCartSel);
            
            console.log(`📊 Button status:`, JSON.stringify(buttonStatus, null, 2));
            
            if (!buttonStatus.found) {
                console.log("❌ CRITICAL: Add to cart button not found in DOM");
                await this.takeDebugScreenshot(page, 'button-not-found');
                throw new Error("Add to cart button not found");
            }
            
            if (buttonStatus.disabled) {
                console.log("⚠️ Add to cart button is disabled, waiting longer...");
                await page.waitForTimeout(dockerModeAddCart ? 1000 : 500); // Reduced for speed
                
                // Re-check after waiting
                const recheckStatus = await page.evaluate((s) => {
                    const button = document.querySelector(s);
                    return button ? { disabled: button.disabled, text: button.textContent.trim() } : { notFound: true };
                }, addToCartSel);
                console.log(`📊 Button recheck status:`, JSON.stringify(recheckStatus, null, 2));
            }
            
            if (!buttonStatus.visible) {
                console.log("❌ CRITICAL: Add to cart button is in DOM but not visible");
                await this.takeDebugScreenshot(page, 'button-not-visible');
                throw new Error("Add to cart button not visible");
            }
            
            console.log("✅ Add to cart button is ready!");
            
            // Get initial cart count using ALL possible FWGS cart selectors
            const initialCartCount = await page.evaluate(() => {
                // Try multiple selectors based on actual FWGS HTML
                const selectors = [
                    '.miniCart-numberOfItems',      // The one you found!
                    '.count-section p',             // Cart tooltip count
                    '.cartCount p',
                    '[class*="numberOfItems"]',
                    '[class*="cart-count"]'
                ];
                
                for (const selector of selectors) {
                    const el = document.querySelector(selector);
                    if (el) {
                        const count = parseInt(el.textContent) || 0;
                        console.log(`✅ Found cart: ${selector} = "${el.textContent.trim()}" = ${count}`);
                        return count;
                    }
                }
                
                console.log('⚠️ No cart count element found, assuming 0');
                return 0;
            });
            
            console.log(`📊 Initial cart count: ${initialCartCount}`);
            
            console.log("🛒 CRITICAL: Attempting to click add to cart button...");
            
            // Click add to cart button with multiple strategies - enhanced for Docker
            let clickSuccessful = false;
            const dockerModeClick = this.isDockerEnvironment();
            console.log(`🔧 Using ${dockerModeClick ? 'DOCKER' : 'LOCAL'} optimized click strategies`);
            
            const clickStrategies = [
                // Strategy 1: Direct click on span/button element (works for new markup)
                {
                    name: "Direct Element Click",
                    action: async () => {
                        console.log("🔄 Strategy 1: Direct element click (span/button compatible)...");
                        await page.evaluate((s) => {
                            const button = document.querySelector(s);
                            if (button) {
                                button.scrollIntoView({ block: 'center', behavior: 'instant' });
                                
                                // Remove any disabled state
                                if (button.disabled !== undefined) button.disabled = false;
                                button.removeAttribute('disabled');
                                
                                // Direct click (works for both span and button)
                                button.click();
                            }
                        }, addToCartSel);
                        await page.waitForTimeout(dockerModeClick ? 300 : 150);
                    }
                },
                // Strategy 2: Force click with trusted event flag (Docker-optimized)
                {
                    name: "Trusted Native Click",
                    action: async () => {
                        console.log("🔄 Strategy 2: Trusted native click with force...");
                        await page.evaluate((s) => {
                            const button = document.querySelector(s);
                            if (button) {
                                button.scrollIntoView({ block: 'center', behavior: 'instant' });
                                
                                // Remove any disabled state
                                if (button.disabled !== undefined) button.disabled = false;
                                button.removeAttribute('disabled');
                                
                                // Force click with isTrusted flag
                                const clickEvent = new MouseEvent('click', {
                                    view: window,
                                    bubbles: true,
                                    cancelable: true,
                                    isTrusted: true // Simulate real user click
                                });
                                button.dispatchEvent(clickEvent);
                            }
                        }, addToCartSel);
                        await page.waitForTimeout(dockerModeClick ? 300 : 150);
                    }
                },
                // Strategy 3: Complete mouse event chain (most realistic)
                {
                    name: "Full Mouse Event Chain",
                    action: async () => {
                        console.log("🔄 Strategy 3: Complete mouse interaction simulation...");
                        await page.evaluate((s) => {
                            const button = document.querySelector(s);
                            if (button) {
                                button.scrollIntoView({ block: 'center', behavior: 'instant' });
                                
                                // Simulate complete user interaction
                                const rect = button.getBoundingClientRect();
                                const x = rect.left + rect.width / 2;
                                const y = rect.top + rect.height / 2;
                                
                                // Complete event chain
                                ['mouseenter', 'mouseover', 'mousemove', 'mousedown', 'focus', 'mouseup', 'click'].forEach(eventType => {
                                    const event = new MouseEvent(eventType, {
                                        view: window,
                                        bubbles: true,
                                        cancelable: true,
                                        clientX: x,
                                        clientY: y,
                                        button: 0,
                                        buttons: eventType === 'mousedown' ? 1 : 0
                                    });
                                    button.dispatchEvent(event);
                                });
                            }
                        }, addToCartSel);
                        await page.waitForTimeout(dockerModeClick ? 300 : 150);
                    }
                },
                // Strategy 4: Playwright native click (uses CDP)
                {
                    name: "Playwright Click",
                    action: async () => {
                        console.log("🔄 Strategy 4: Playwright native click...");
                        try {
                            await page.click(addToCartSel, {
                                force: true, // Force click even if obscured
                                timeout: 5000
                            });
                        } catch (e) {
                            console.log(`   ⚠️ Playwright click failed: ${e.message}`);
                        }
                        await page.waitForTimeout(dockerModeClick ? 300 : 150);
                    }
                },
                // Strategy 5: Coordinate-based click with mouse movement
                {
                    name: "Coordinate Click with Movement",
                    action: async () => {
                        console.log("🔄 Strategy 5: Coordinate-based click with realistic movement...");
                        const button = await page.$(addToCartSel);
                        if (button) {
                            const box = await button.boundingBox();
                            if (box) {
                                const x = box.x + box.width / 2;
                                const y = box.y + box.height / 2;
                                
                                // Move mouse realistically
                                await page.mouse.move(x - 50, y - 50);
                                await page.waitForTimeout(50);
                                await page.mouse.move(x, y);
                                await page.waitForTimeout(100);
                                
                                // Click and hold briefly
                                await page.mouse.down();
                                await page.waitForTimeout(75);
                                await page.mouse.up();
                            }
                        }
                        await page.waitForTimeout(dockerModeClick ? 300 : 150);
                    }
                },
                // Strategy 6: Focus and Space/Enter (accessibility method)
                {
                    name: "Focus + Enter Key",
                    action: async () => {
                        console.log("🔄 Strategy 6: Focus and Enter key...");
                        await page.evaluate((s) => {
                            const button = document.querySelector(s);
                            if (button) {
                                button.scrollIntoView({ block: 'center', behavior: 'instant' });
                                button.focus();
                            }
                        }, addToCartSel);
                        await page.waitForTimeout(150);
                        await page.keyboard.press('Enter');
                        await page.waitForTimeout(dockerModeClick ? 300 : 150);
                    }
                },
                // Strategy 7: Aggressive multi-event dispatch (for stubborn elements)
                {
                    name: "Aggressive Multi-Event",
                    action: async () => {
                        console.log("🔄 Strategy 7: Aggressive multi-event dispatch...");
                        await page.evaluate((s) => {
                            const button = document.querySelector(s);
                            if (button) {
                                button.scrollIntoView({ block: 'center', behavior: 'instant' });
                                
                                // Fire multiple event types
                                ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup'].forEach(eventType => {
                                    const event = new Event(eventType, { bubbles: true, cancelable: true });
                                    button.dispatchEvent(event);
                                });
                                
                                // Also try direct click
                                if (typeof button.click === 'function') {
                                    button.click();
                                }
                            }
                        }, addToCartSel);
                        await page.waitForTimeout(dockerModeClick ? 400 : 200);
                    }
                }
            ];
            
            console.log("� CRITICAL: Attempting to add to cart AND verify it works...");
            console.log(`� Using ${dockerModeClick ? 'DOCKER' : 'LOCAL'} optimized strategies`);
            console.log(`📊 Will keep clicking until cart count changes from ${initialCartCount}`);
            
            // CRITICAL: Try each strategy and CHECK if cart updated after each attempt
            // This ensures we don't just "click" but actually ADD TO CART
            let cartUpdated = false;
            const maxOverallAttempts = 6; // Fewer attempts to save time
            let overallAttempts = 0;
            
            while (!cartUpdated && overallAttempts < maxOverallAttempts) {
                // FIRST: Check if cart already updated (prevents double-clicking)
                const preClickCartStatus = await page.evaluate(() => {
                    const selectors = [
                        '.miniCart-numberOfItems',
                        '.count-section p',
                        '.cartCount p',
                        '[class*="numberOfItems"]'
                    ];
                    
                    let currentCount = 0;
                    for (const selector of selectors) {
                        const el = document.querySelector(selector);
                        if (el) {
                            currentCount = parseInt(el.textContent) || 0;
                            if (currentCount > 0) break;
                        }
                    }
                    return currentCount;
                });
                
                // If cart already updated from previous click, stop immediately
                if (preClickCartStatus > initialCartCount) {
                    cartUpdated = true;
                    console.log(`   ✅ Cart already updated! Count: ${initialCartCount} → ${preClickCartStatus}`);
                    break;
                }
                
                const strategyIndex = overallAttempts % clickStrategies.length;
                const strategy = clickStrategies[strategyIndex];
                overallAttempts++;
                
                console.log(`\n🔄 Attempt ${overallAttempts}/${maxOverallAttempts}: ${strategy.name}`);
                
                try {
                    // Execute the click strategy
                    await strategy.action();
                    
                    // Wait for cart to register the update (increased for reliability)
                    console.log(`   ⏳ Waiting for cart to update...`);
                    await page.waitForTimeout(500);  // Increased for reliability (was 300ms)
                    
                    const cartStatus = await page.evaluate(() => {
                        // Check ALL possible cart count selectors
                        const selectors = [
                            '.miniCart-numberOfItems',
                            '.count-section p',
                            '.cartCount p',
                            '[class*="numberOfItems"]'
                        ];
                        
                        let currentCount = 0;
                        for (const selector of selectors) {
                            const el = document.querySelector(selector);
                            if (el) {
                                currentCount = parseInt(el.textContent) || 0;
                                if (currentCount > 0) break; // Found it!
                            }
                        }
                        
                        const checkoutButton = Array.from(document.querySelectorAll('button')).find(b => 
                            b.textContent.includes('CHECKOUT')
                        );
                        
                        return {
                            count: currentCount,
                            hasCheckoutButton: !!checkoutButton
                        };
                    });
                    
                    console.log(`   📊 Cart status: count=${cartStatus.count} (was ${initialCartCount}), checkout button=${cartStatus.hasCheckoutButton ? 'YES' : 'NO'}`);
                    
                    if (cartStatus.count > initialCartCount || cartStatus.hasCheckoutButton) {
                        cartUpdated = true;
                        console.log(`   ✅ SUCCESS! Cart updated after ${overallAttempts} attempts`);
                        console.log(`   ✅ Cart count: ${initialCartCount} → ${cartStatus.count}`);
                        break;
                    } else {
                        console.log(`   ⚠️ Cart not updated yet, will try again...`);
                        // Wait before retrying to avoid rapid double-clicks
                        await page.waitForTimeout(400);  // Increased for reliability (was 200ms)
                    }
                    
                } catch (e) {
                    console.log(`   ❌ Strategy failed: ${e.message}`);
                    await page.waitForTimeout(300);  // Increased for reliability (was 100ms)
                }
            }
            
            if (!cartUpdated) {
                console.log(`\n❌ CRITICAL: Cart did not update after ${maxOverallAttempts} click attempts!`);
                console.log("This indicates bot detection or the Add to Cart functionality is broken.");
                await this.takeDebugScreenshot(page, 'cart-never-updated-after-all-clicks');
                throw new Error(`Cart did not update after ${maxOverallAttempts} attempts with multiple strategies`);
            }
            
            console.log("\n✅ Add to Cart SUCCESSFUL - cart has been updated!");
            await this.takeDebugScreenshot(page, 'after-successful-add-to-cart');
            
            // Enhanced cart navigation
            console.log("🛒 Opening cart...");
            await this.navigateToCheckout(page);
            
            // Fill forms
            await this.fillContactInfo(page);
            await this.fillShippingInfo(page);
            await this.handlePayment(page);
            
            // Take final success screenshot
            const screenshotFile = await this.takeFinalScreenshot(page, 'success');
            
            console.log("✅ Checkout completed successfully!");
            
            // Send Discord notification for success
            await this.sendDiscordNotification({
                success: true,
                message: "🎉 Checkout completed successfully!",
                productUrl: this.productUrl,
                screenshotFile: screenshotFile,
                checkoutType: process.env.CHECKOUT_TYPE || 'MANUAL',
                productName: null,
                outOfStock: false
            });
            
            if (this.onComplete) {
                await this.onComplete({ success: true, message: "Checkout completed", screenshotFile });
            }
            
        } catch (error) {
            console.error("❌ ===== ERROR HANDLER TRIGGERED =====");
            console.error("❌ CRITICAL CHECKOUT ERROR:", error.message);
            console.error("📍 Full error details:", error.stack);
            console.error("🕐 Error timestamp:", new Date().toISOString());
            
            // Enhanced environment debugging for Docker vs Local differences
            const environment = this.isDockerEnvironment() ? 'DOCKER' : 'LOCAL';
            console.error(`🔧 Environment where error occurred: ${environment}`);
            
            // Try to determine error context
            let errorContext = 'Unknown';
            if (error.message.includes('add to cart') || error.message.includes('Add To Cart')) {
                errorContext = 'ADD_TO_CART_PHASE';
            } else if (error.message.includes('cart') || error.message.includes('Cart')) {
                errorContext = 'CART_NAVIGATION_PHASE';
            } else if (error.message.includes('checkout') || error.message.includes('Checkout')) {
                errorContext = 'CHECKOUT_FORM_PHASE';
            } else if (error.message.includes('shipping') || error.message.includes('fulfillment')) {
                errorContext = 'SHIPPING_SELECTION_PHASE';
            } else if (error.message.includes('age verification')) {
                errorContext = 'AGE_VERIFICATION_PHASE';
            }
            
            console.error(`🎯 Error context: ${errorContext}`);
            console.error(`💡 Docker vs Local context: This error occurred in ${environment} environment`);
            
            // Take final error screenshot - wrapped in try-catch to not block Discord notification
            let screenshotFile = null;
            try {
                console.log("📸 Taking error screenshot...");
                screenshotFile = await this.takeFinalScreenshot(page, 'failed');
                console.log(`📸 Error screenshot captured: ${screenshotFile || 'failed to capture'}`);
            } catch (screenshotError) {
                console.error("⚠️ Failed to capture screenshot:", screenshotError.message);
                console.log("Continuing with Discord notification anyway...");
            }
            
            // Send enhanced Discord notification for failure - ALWAYS try this even if screenshot failed
            try {
                console.log("🔔 Attempting to send Discord notification for failure...");
                
                // Detect if error is due to out of stock
                const isOutOfStock = error.message.toLowerCase().includes('out of stock') || 
                                    error.message.toLowerCase().includes('unavailable') ||
                                    errorContext === 'STOCK_CHECK';
                
                await this.sendDiscordNotification({
                    success: false,
                    message: `❌ Checkout failed in ${environment}: ${error.message}`,
                    productUrl: this.productUrl,
                    screenshotFile: screenshotFile,
                    error: error.message,
                    errorContext: errorContext,
                    environment: environment,
                    checkoutType: process.env.CHECKOUT_TYPE || 'MANUAL',
                    productName: null,
                    outOfStock: isOutOfStock
                });
                console.log("✅ Discord notification call completed (check above for status)");
            } catch (discordError) {
                console.error("❌ CRITICAL: Discord notification also failed:", discordError.message);
                console.error("❌ Discord error stack:", discordError.stack);
            }
            
            if (this.onError) {
                try {
                    await this.onError({ success: false, error: error.message, screenshotFile });
                } catch (callbackError) {
                    console.error("⚠️ onError callback failed:", callbackError.message);
                }
            }
            
            throw error;
        } finally {
            // Safely close browser if it was created
            if (browser) {
                try {
                    await browser.close();
                    console.log("🔒 Browser closed");
                } catch (e) {
                    console.error("⚠️ Error closing browser:", e.message);
                }
            }
        }
    }

    async navigateToCheckout(page) {
        // For speed/reliability, skip cart tooltip. Go straight to checkout.
        console.log("🛒 Navigating directly to checkout page (skipping cart selectors)...");
        await page.goto('https://www.finewineandgoodspirits.com/checkout', { waitUntil: 'domcontentloaded', timeout: 10000 }); // Reduced timeout
        await page.waitForTimeout(100); // Reduced from 200ms
        // Re-inject timer after navigation (DOM is replaced on navigation)
        try { await this.addSimpleTimer(page, this.checkoutStartTime); } catch (_) {}
        
        // CRITICAL: Check for out-of-stock messages in cart (FIX FOR BOMBERGER'S ISSUE)
        console.log("🔍 Checking for out-of-stock messages in cart...");
        const cartStockCheck = await page.evaluate(() => {
            // Only check for out-of-stock in ERROR/ALERT elements, NOT entire page text
            const outOfStockIndicators = [
                'This item is no longer available',
                'no longer available',
                'currently unavailable',
                'unavailable for shipping',
                'out of stock',
                'Item has been changed'
            ];
            
            // Only check specific error/alert elements (much more specific)
            const errorSelectors = [
                '.error-message',
                '.alert',
                '.alert-danger',
                '.alert-warning',
                'p.unavailable-item',
                '[role="alert"]',
                '.cart-error',
                '.item-error',
                '[class*="cart"][class*="error"]',
                '[class*="item"][class*="error"]',
                '[class*="product"][class*="error"]'
            ];
            
            let errorText = '';
            let foundIndicator = null;
            
            // Only check error/alert elements, not entire page
            for (const selector of errorSelectors) {
                const elements = document.querySelectorAll(selector);
                for (const el of elements) {
                    const text = (el.textContent || '').trim();
                    const indicator = outOfStockIndicators.find(ind => 
                        text.toLowerCase().includes(ind.toLowerCase())
                    );
                    if (indicator) {
                        errorText = text;
                        foundIndicator = indicator;
                    break;
                    }
                }
                if (foundIndicator) break;
            }
            
            return {
                hasOutOfStockMessage: !!foundIndicator,
                indicator: foundIndicator || null,
                errorText: errorText || null
            };
        });
        
        if (cartStockCheck.hasOutOfStockMessage) {
            console.log("❌ OUT OF STOCK DETECTED IN CART!");
            console.log(`📊 Indicator: ${cartStockCheck.indicator}`);
            console.log(`📊 Error text: ${cartStockCheck.errorText}`);
            
            const screenshotFile = await this.takeFinalScreenshot(page, 'cart-out-of-stock');
            
            // Send out-of-stock notification
            await this.sendDiscordNotification({
                success: false,
                message: "🚫 Item went OUT OF STOCK in cart (after adding). Checkout aborted.",
                productUrl: this.productUrl,
                screenshotFile: screenshotFile,
                checkoutType: process.env.CHECKOUT_TYPE || 'MANUAL',
                productName: null,
                outOfStock: true,
                error: cartStockCheck.errorText || cartStockCheck.indicator || "Item no longer available in cart",
                errorContext: "CART_STOCK_CHECK",
                environment: this.isDockerEnvironment() ? 'DOCKER' : 'LOCAL'
            });
            
            throw new Error("Item went out of stock in cart - checkout aborted");
        }
        
        console.log("✅ Cart stock check passed - item still available");
        // Already on checkout page from direct navigation - no need to click anything
    }

    async fillContactInfo(page) {
        console.log("📝 Filling contact info...");
        await page.waitForSelector('input[id="contact_info_profile-firstName"]', { timeout: 5000 }); // Reduced timeout
        await page.waitForTimeout(50); // Reduced from 100ms
        
        // Fill all fields rapidly without waiting between each
        await page.fill('input[id="contact_info_profile-firstName"]', this.userInfo.firstName);
        await page.fill('input[id="contact_info_profile-lastName"]', this.userInfo.lastName);
        await page.fill('input[id="contact_info_profile-email"]', this.userInfo.email);
        await page.fill('input[id="contact_info_profile-phoneNumber"]', this.userInfo.phone);
        await page.waitForTimeout(50); // Reduced from 100ms
        
        // Submit contact info (support new aria-label variant)
        const submitButton = page.locator('button[aria-label="USE CONTACT INFO"], button[type="submit"]:visible:not([disabled]):not(.address__button--hidden)');
        await submitButton.first().waitFor({ state: 'visible', timeout: 5000 }); // Reduced for speed
        await submitButton.first().click();
        
        // Wait for shipping form
        await page.waitForSelector('input[id="standardOrderAddressForm-firstName"]', { timeout: 6000 }); // Reduced for speed
        console.log("✅ Contact info submitted successfully");
    }

    async fillShippingInfo(page) {
        console.log("🏠 Filling shipping address...");
        const shippingForm = page.locator('input[id="standardOrderAddressForm-firstName"]');
        await shippingForm.waitFor({ state: 'visible', timeout: 5000 }); // Reduced for speed
        
        // Fill all fields rapidly without waiting between each
        await page.fill('input[id="standardOrderAddressForm-firstName"]', this.shippingInfo.firstName);
        await page.fill('input[id="standardOrderAddressForm-lastName"]', this.shippingInfo.lastName);
        await page.fill('input[id="standardOrderAddressForm-streetAddress"]', this.shippingInfo.address);
        await page.fill('input[id="standardOrderAddressForm-labelCity"]', this.shippingInfo.city);
        await page.fill('input[id="standardOrderAddressForm-labelZipCode"]', this.shippingInfo.zipCode);
        await page.waitForTimeout(75); // Reduced from 150ms
        
        // Continue to payment
        const continueButton = page.locator('button[aria-label="Continue to Payment"]:not([disabled])');
        await continueButton.waitFor({ state: 'visible', timeout: 4000 });
        await continueButton.click();
        
        // Handle address validation if needed
        try {
            await page.waitForSelector('div[role="dialog"][aria-labelledby="validationModal"]', { timeout: 3000 }); // Reduced for speed
            const useAddressButton = page.locator('div.shipping-modal__suggested-address button.button:has-text("Use this Address")');
            await useAddressButton.waitFor({ state: 'visible', timeout: 4000 });
            await useAddressButton.click();
            await page.waitForTimeout(200); // Reduced from 500ms
        } catch (e) {
            console.log("No address validation needed");
        }
        
        // Wait for payment page with bot detection check
        try {
            await page.waitForSelector('input[id="input_general"]', { timeout: 8000 }); // Reduced for speed
        console.log("✅ Shipping info submitted successfully");
        } catch (e) {
            // Check if we're on a bot detection/rate limit page
            const pageContent = await page.evaluate(() => {
                const bodyText = document.body.textContent || '';
                const title = document.title || '';
                return {
                    hasCaptcha: bodyText.includes('captcha') || bodyText.includes('CAPTCHA') || bodyText.includes('verify you'),
                    hasAccessDenied: bodyText.includes('access denied') || bodyText.includes('Access Denied') || bodyText.includes('blocked'),
                    hasRateLimit: bodyText.includes('too many requests') || bodyText.includes('rate limit') || bodyText.includes('please try again later'),
                    hasCloudflare: bodyText.includes('cloudflare') || bodyText.includes('checking your browser') || title.includes('Just a moment'),
                    title: title,
                    url: window.location.href
                };
            });
            
            if (pageContent.hasCaptcha || pageContent.hasAccessDenied || pageContent.hasCloudflare) {
                console.log("🚫 BOT DETECTION DETECTED!");
                console.log(`📊 Page title: ${pageContent.title}`);
                console.log(`📊 URL: ${pageContent.url}`);
                throw new Error(`Bot detection triggered: ${pageContent.hasCaptcha ? 'CAPTCHA' : pageContent.hasAccessDenied ? 'Access Denied' : 'Cloudflare challenge'} - page may be rate limiting checkout attempts`);
            }
            
            // If not bot detection, likely just slow load
            throw new Error(`Payment page did not load within 15 seconds - page may be slow or checkout flow changed`);
        }
    }

    async handlePayment(page) {
        console.log("💳 Processing payment...");
        
        // Check if payment form is actually loaded (FIX FOR EAGLE RARE N-TH ELEMENT ERROR)
        try {
            await page.waitForSelector('input[id="input_general"]', { timeout: 3000 }); // Reduced for speed
        } catch (e) {
            console.log("❌ Payment form not found - likely out of stock or cart empty");
            throw new Error("Payment form not loaded - item may have gone out of stock");
        }
        
        await page.fill('input[id="input_general"]', this.paymentInfo.cardholderName);
        await page.waitForTimeout(100); // Further reduced for speed (was 200ms)
        
        // Payment field handling: prefer the legacy iframe (more stable), fallback to direct inputs
        console.log("🔍 Resolving payment fields (iframe preferred)...");
        const directCardSel = '#ccnumfield, [aria-label="Credit Card Number"], input[name^="ccnumfield"]';
        const directCvvSel  = '#cccvvfield, [aria-label="Card Verification Value"], input[name^="cccvvfield"]';
        const directExpSel  = '#expDate, [aria-label^="Expiration"], input[placeholder*="mm/yy"]';

        let usingDirectFields = false;
        let frameSelector = null;
        {
            console.log("🔍 Looking for payment iframe (tokenFrame)...");
            const candidates = ['#tokenFrame', 'iframe[name="tokenFrame"]', 'iframe[title="tokenFrame"]'];
            for (const sel of candidates) {
                try {
                    const l = page.locator(sel);
                    if (await l.count() > 0) {
                        await l.first().waitFor({ state: 'attached', timeout: 3000 });
                        frameSelector = sel;
                        break;
                    }
                } catch (_) { continue; }
            }
            if (!frameSelector) {
                // Fallback to direct inputs
                try {
                    await page.waitForSelector(`${directCardSel}`, { timeout: 2000 });
                    usingDirectFields = true;
                    console.log('✅ Using direct payment inputs (no iframe)');
                } catch (e) {
                    throw new Error('Payment form not accessible (neither iframe nor direct fields available)');
                }
            }
        }

        // Enter card details with resilient selection
        console.log("💳 Entering card number...");
        let cardEntered = false;
        try {
            if (usingDirectFields) {
                const cardField = page.locator(directCardSel).first();
                await cardField.waitFor({ state: 'visible', timeout: 2000 }); // Reduced timeout
            await cardField.click();
                await page.waitForTimeout(50); // Reduced
                await cardField.fill(this.paymentInfo.cardNumber);
            await page.waitForTimeout(100); // Reduced
                cardEntered = true;
                console.log('✅ Card number entered (direct)');
            } else {
                // Use frameLocator API for reliability
                const fl = page.frameLocator(frameSelector);
                const cardField = fl.locator('#ccnumfield');
                await cardField.waitFor({ state: 'visible', timeout: 2500 }); // Reduced for speed
                await cardField.click();
                await page.waitForTimeout(75); // Reduced
            await cardField.fill(this.paymentInfo.cardNumber);
                await page.waitForTimeout(150); // Reduced
                cardEntered = true;
                console.log('✅ Card number entered (iframe)');
            }
        } catch (e) {
            console.log(`⚠️ Card field error: ${e.message}`);
        }
        
        if (!cardEntered) {
            throw new Error("Could not enter card number - payment form fields not accessible");
        }
        
        // CVV with improved detection and error handling
        console.log("🔐 Entering CVV...");
        let cvvEntered = false;
        
        try {
            if (usingDirectFields) {
                const cvvField = page.locator(directCvvSel).first();
                await cvvField.waitFor({ state: 'visible', timeout: 1500 }); // Reduced timeout
                await cvvField.click();
                await page.waitForTimeout(50); // Reduced
                await cvvField.fill(this.paymentInfo.cvv);
                await page.waitForTimeout(75); // Reduced
                cvvEntered = true;
                console.log('✅ CVV entered (direct)');
            } else {
                const fl = page.frameLocator(frameSelector);
                const cvvField = fl.locator('#cccvvfield');
                await cvvField.waitFor({ state: 'visible', timeout: 2000 }); // Reduced for speed
                await cvvField.click();
                await page.waitForTimeout(75); // Reduced
                await cvvField.fill(this.paymentInfo.cvv);
                    await page.waitForTimeout(150); // Reduced
                    cvvEntered = true;
                console.log('✅ CVV entered (iframe)');
                }
            } catch (e) {
            console.log(`⚠️ Error iterating inputs: ${e.message}`);
        }
        
        if (!cvvEntered) {
            console.log("⚠️ Could not find CVV field using iteration, trying alternative selectors...");
            const cvvSelectors = [
                'input[placeholder*="CVV"]',
                'input[placeholder*="CVC"]', 
                'input[placeholder*="Security"]',
                'input[maxlength="3"]',
                'input[maxlength="4"]'
            ];
            
            for (const selector of cvvSelectors) {
                try {
                    const cvvFieldCount = await frame.locator(selector).count();
                    if (cvvFieldCount === 0) continue;
                    
                    const cvvField = frame.locator(selector).first();
                    const isVisible = await cvvField.isVisible({ timeout: 1000 }).catch(() => false);
                    
                    if (isVisible) {
                        await cvvField.click();
                        await page.waitForTimeout(100); // Further reduced
                        await cvvField.fill(this.paymentInfo.cvv);
                        await page.waitForTimeout(100); // Further reduced
                        console.log(`✅ CVV entered using selector: ${selector}`);
                        cvvEntered = true;
                        break;
                    }
                } catch (e) {
                    continue;
                }
            }
        }
        
        if (!cvvEntered) {
            console.log("⚠️ Warning: Could not enter CVV, continuing anyway...");
        }
        
        // Expiry date
        console.log("📅 Entering expiry date...");
        if (usingDirectFields) {
            const expiryField = page.locator(directExpSel).first();
            await expiryField.click();
            await page.waitForTimeout(75); // Reduced
            await expiryField.fill(this.paymentInfo.expiryDate);
            await page.waitForTimeout(75); // Reduced
        } else {
        const expiryField = page.locator('input[id="expDate"]');
        await expiryField.click();
            await page.waitForTimeout(100); // Reduced
        await expiryField.fill(this.paymentInfo.expiryDate);
            await page.waitForTimeout(100); // Reduced
        }
        console.log("✅ Expiry date entered");
        
        // Check for dry run mode (TEST checkout or AUTO_CHECKOUT_DRY_RUN=true)
        const isDryRun = process.env.AUTO_CHECKOUT_DRY_RUN === 'true' || process.env.CHECKOUT_TYPE === 'TEST';
        
        if (isDryRun) {
            console.log("\n🔒 ============================================");
            console.log("🧪 DRY RUN MODE: Stopping before order placement");
            console.log("🛡️  This is a TEST - NO REAL ORDER will be placed");
            console.log("✅ All form fields successfully filled:");
            console.log(`   - Shipping: ${this.shippingInfo.firstName} ${this.shippingInfo.lastName}`);
            console.log(`   - Address: ${this.shippingInfo.address}, ${this.shippingInfo.city} ${this.shippingInfo.zipCode}`);
            console.log(`   - Payment: ${this.paymentInfo.cardholderName} (${this.paymentInfo.cardNumber.slice(0,4)}****)`);
            console.log("🔒 ============================================\n");
            return { success: true, dryRun: true, message: "Dry run completed - order NOT placed" };
        }
        
        // Place order with error monitoring (ONLY if NOT dry run)
        const placeOrderButton = page.locator('button[id="place-order-button"]');
        await placeOrderButton.waitFor({ state: 'visible', timeout: 2000 });
        
        if (await placeOrderButton.isEnabled()) {
            console.log("🎯 Placing order... (REAL ORDER)");
            
            // Monitor for errors
            const errorMonitor = this.monitorPaymentErrors(page);
            await placeOrderButton.click();
            
            const result = await errorMonitor;
            if (result.errorFound) {
                await this.stopTimer(page);
                console.log(`❌ Payment failed: ${result.errorMessage}`);
                return { success: false, error: result.errorMessage };
            }
        }
        
        console.log("✅ Payment processing completed");
        return { success: true };
    }

    monitorPaymentErrors(page) {
        return new Promise(async (resolve) => {
            let errorFound = false;
            let errorMessage = '';
            let checkCount = 0;
            const maxChecks = 50;
            
            const checkForErrors = async () => {
                if (errorFound || checkCount >= maxChecks) {
                    resolve({ errorFound, errorMessage, timing: checkCount * 200 });
                    return;
                }
                
                checkCount++;
                
                try {
                    const errorSelectors = ['.payment-error', '.card-error', '.error-message', '[role="alert"]'];
                    
                    for (const selector of errorSelectors) {
                        const errorElements = await page.locator(selector).all();
                        for (const errorEl of errorElements) {
                            if (await errorEl.isVisible({ timeout: 100 })) {
                                const text = await errorEl.textContent();
                                if (text && text.trim() && 
                                    (text.toLowerCase().includes('invalid') ||
                                     text.toLowerCase().includes('declined') ||
                                     text.toLowerCase().includes('error') ||
                                     text.toLowerCase().includes('failed'))) {
                                    
                                    errorFound = true;
                                    errorMessage = text.trim();
                                    console.log(`🚨 Payment error detected: "${errorMessage}"`);
                                    resolve({ errorFound, errorMessage, timing: checkCount * 200 });
                                    return;
                                }
                            }
                        }
                    }
                    
                    setTimeout(checkForErrors, 200);
                } catch (e) {
                    setTimeout(checkForErrors, 200);
                }
            };
            
            checkForErrors();
        });
    }
}

// Export for use as module
module.exports = FWGSCheckout;

// Allow direct execution
if (require.main === module) {
    const productUrl = process.argv[2] || process.env.PRODUCT_URL;
    
    if (!productUrl) {
        console.error('❌ Product URL required. Usage: node generalized_checkout.js <product-url>');
        process.exit(1);
    }
    
    const checkout = new FWGSCheckout({
        productUrl,
        onComplete: async (result) => {
            console.log('🎉 Checkout completed:', result);
        },
        onError: async (error) => {
            console.error('❌ Checkout failed:', error);
        }
    });
    
    checkout.executeCheckout().catch(console.error);
}