#!/usr/bin/env node

// Quick test script to run checkout with visible browser outside Docker
// This script works on Windows, macOS, and Linux
const { exec } = require('child_process');
const path = require('path');
const os = require('os');

console.log('🖥️  Platform:', os.platform());
console.log('🏠 Home directory:', os.homedir());

// Set environment variables for visible browser
process.env.CHECKOUT_HEADLESS = 'false';
process.env.CHECKOUT_FIRST_NAME = 'John';
process.env.CHECKOUT_LAST_NAME = 'Doe';
process.env.CHECKOUT_EMAIL = 'john@example.com';
process.env.CHECKOUT_PHONE = '555-123-4567';
process.env.CHECKOUT_ADDRESS = '123 Main St';
process.env.CHECKOUT_CITY = 'Philadelphia';
process.env.CHECKOUT_ZIP = '19127';
process.env.CHECKOUT_CARDHOLDER_NAME = 'John Doe';
process.env.CHECKOUT_CARD_NUMBER = '4111111111111111';
process.env.CHECKOUT_CVV = '123';
process.env.CHECKOUT_EXPIRY = '12/27';
process.env.AUTO_CHECKOUT_DRY_RUN = 'true';
process.env.PRODUCT_URL = 'https://www.finewineandgoodspirits.com/catalog/000004291';

// Find the checkout script
const scriptPath = path.join(__dirname, 'product-monitor-service-main 4', 'product_monitor_service', 'generalized_checkout.js');

console.log('🚀 Running test checkout with visible browser...');
console.log('📁 Script path:', scriptPath);
console.log('🌐 Product URL:', process.env.PRODUCT_URL);
console.log('👤 Test user:', `${process.env.CHECKOUT_FIRST_NAME} ${process.env.CHECKOUT_LAST_NAME}`);
console.log('🏃‍♂️ Headless mode:', process.env.CHECKOUT_HEADLESS);

// Check if script exists
const fs = require('fs');
if (!fs.existsSync(scriptPath)) {
    console.error('❌ Script not found:', scriptPath);
    console.log('📂 Available files in directory:');
    const dir = path.dirname(scriptPath);
    if (fs.existsSync(dir)) {
        fs.readdirSync(dir).forEach(file => console.log('   -', file));
    }
    process.exit(1);
}

console.log('✅ Script found, starting checkout...');

// Run the checkout script
const command = `node "${scriptPath}" "${process.env.PRODUCT_URL}"`;
console.log('💻 Command:', command);

exec(command, { cwd: path.dirname(scriptPath) }, (error, stdout, stderr) => {
    if (error) {
        console.error('❌ Error:', error.message);
        return;
    }
    if (stderr) {
        console.error('⚠️  Stderr:', stderr);
    }
    if (stdout) {
        console.log('✅ Output:', stdout);
    }
    console.log('🏁 Test checkout completed!');
});