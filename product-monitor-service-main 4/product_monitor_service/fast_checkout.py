#!/usr/bin/env python3
"""
Ultra-fast checkout webhook server.
Single-purpose lightweight server that accepts HTTP requests to trigger instant checkout.
Designed for speed - checkout starts in <1 second from notification click.
"""

import logging
import threading
import time
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
from typing import Dict, Optional
import json

from . import config, db, autocheckout
from .scraper import Product

logger = logging.getLogger(__name__)

class FastCheckoutHandler(BaseHTTPRequestHandler):
    """Ultra-lightweight HTTP handler for instant checkout triggers."""
    
    def log_message(self, format, *args):
        """Override to use Python logging instead of stderr."""
        logger.info(f"{self.address_string()} - {format % args}")
    
    def do_GET(self):
        """Handle GET requests for checkout triggers."""
        try:
            # Parse URL and query parameters
            parsed = urlparse(self.path)
            params = parse_qs(parsed.query)
            
            if parsed.path == "/checkout":
                # Support both 'id' and 'pid' parameters for compatibility
                product_id = params.get('id', [None])[0] or params.get('pid', [None])[0]
                if product_id:
                    success = self._trigger_checkout(product_id)
                    self._send_response(success, product_id)
                else:
                    self._send_error("Missing product ID (use ?id= or ?pid= parameter)")
                    
            elif parsed.path == "/checkout-url":
                product_url = params.get('url', [None])[0]
                if product_url:
                    success = self._trigger_checkout_by_url(product_url)
                    self._send_response(success, f"URL: {product_url}")
                else:
                    self._send_error("Missing product URL")
                    
            elif parsed.path == "/status":
                self._send_status()
                
            elif parsed.path == "/" or parsed.path == "/health":
                self._send_health()
                
            else:
                self._send_404()
                
        except Exception as e:
            logger.exception("Error handling request")
            self._send_error(f"Server error: {str(e)}")

    def do_OPTIONS(self):
        """Respond to CORS preflight requests."""
        # CORS response for browser requests (including mobile/Cloudflare tunnel)
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
        self.send_header('Access-Control-Max-Age', '86400')
        self.end_headers()
    
    def _trigger_checkout(self, product_id: str) -> bool:
        """Trigger checkout for a specific product ID."""
        logger.info("🚀 Fast checkout requested for product ID: %s", product_id)
        
        # For test checkout (product ID 000004291), use safe test data
        if product_id == "000004291":
            return self._trigger_test_checkout()
        
        # Get product from database for real checkouts
        products = db.get_all_products()
        product = products.get(product_id)
        
        if not product:
            logger.warning("Product %s not found in database", product_id)
            return False
        
        # Trigger manual checkout immediately
        success = autocheckout.try_manual_checkout(product, force=True)
        
        if success:
            logger.info("✅ Fast checkout started for %s (%s)", product.name, product_id)
        else:
            logger.warning("❌ Fast checkout failed for %s", product_id)
            
        return success
    
    def _trigger_test_checkout(self) -> bool:
        """Trigger a safe test checkout with hardcoded test data."""
        logger.info("🧪 Test checkout requested - using safe test data")
        
        try:
            # Import here to avoid circular imports
            import os
            import subprocess
            from pathlib import Path
            
            # Create test product
            from .db import Product
            test_product = Product(
                id="000004291",
                name="Jack Daniel's Old No 7 Black Label Tennessee Whiskey",
                price=99.99,
                image_url="",
                page_url="https://www.finewineandgoodspirits.com/jack-daniels-old-no-7-black-label-tennessee-whiskey/product/000004291",
                quantity=1
            )
            
            # Set up test environment variables
            test_env = os.environ.copy()
            test_env.update({
                "CHECKOUT_FIRST_NAME": "John",
                "CHECKOUT_LAST_NAME": "Doe", 
                "CHECKOUT_EMAIL": "john@example.com",
                "CHECKOUT_PHONE": "555-123-4567",
                "CHECKOUT_ADDRESS": "123 Main St",
                "CHECKOUT_CITY": "Philadelphia",
                "CHECKOUT_ZIP": "19127",
                "CHECKOUT_CARDHOLDER_NAME": "John Doe",
                "CHECKOUT_CARD_NUMBER": "4111111111111111",
                "CHECKOUT_CVV": "123",
                "CHECKOUT_EXPIRY": "12/27",
                "CHECKOUT_HEADLESS": "true",  # Keep headless for Docker compatibility
                "AUTO_CHECKOUT_DRY_RUN": "true",  # Force dry run for test
                "CHECKOUT_DEBUG": "true",  # Enable detailed logging
                "CHECKOUT_TYPE": "TEST",  # Mark as test checkout
                "PRODUCT_URL": test_product.page_url,
                # Pass Discord webhook for notifications
                "DISCORD_WEBHOOK_URL": os.getenv("DISCORD_WEBHOOK_URL", ""),
            })
            
            # Find the checkout script
            script_path = Path(__file__).resolve().parent / "generalized_checkout.js"
            if not script_path.exists():
                logger.error("❌ Test checkout script not found: %s", script_path)
                return False
            
            # Check if node is available
            node_cmd = os.getenv("AUTO_CHECKOUT_NODE", "node")
            try:
                subprocess.run([node_cmd, "--version"], capture_output=True, timeout=2, check=True)
            except (subprocess.TimeoutExpired, subprocess.CalledProcessError, FileNotFoundError) as e:
                logger.error("❌ Node.js not available or not working: %s (tried: %s)", e, node_cmd)
                return False
            
            # Run checkout and stream logs to our logger for visibility
            logger.info("🚀 Starting test checkout with safe test data...")
            logger.info("   Note: Test checkout runs independently and won't be blocked by auto-checkout")
            try:
                proc = subprocess.Popen(
                    [node_cmd, str(script_path), test_product.page_url],
                    cwd=str(script_path.parent),
                    env=test_env,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    bufsize=1,
                )
            except Exception as e:
                logger.error("❌ Failed to start test checkout process: %s", e, exc_info=True)
                return False

            # Stream output asynchronously without blocking request for too long
            def _stream_logs():
                try:
                    for line in proc.stdout:  # type: ignore
                        logger.info("[test-checkout] %s", line.rstrip())
                except Exception:
                    pass

            threading.Thread(target=_stream_logs, daemon=True).start()

            logger.info("✅ Test checkout launched (PID %s)", proc.pid)
            return True
            
        except Exception as e:
            logger.error("❌ Test checkout failed: %s", e, exc_info=True)
            return False
    
    def _trigger_checkout_by_url(self, product_url: str) -> bool:
        """Trigger checkout for a specific product URL."""
        logger.info("🚀 Fast checkout requested for URL: %s", product_url)
        
        # Create minimal product object for URL-based checkout
        product = Product(
            id="fast_url_checkout",
            name="Fast URL Checkout",
            price=0.0,
            image_url="",
            page_url=product_url,
            quantity=1
        )
        
        success = autocheckout.try_manual_checkout(product, force=True)
        
        if success:
            logger.info("✅ Fast URL checkout started for %s", product_url)
        else:
            logger.warning("❌ Fast URL checkout failed for %s", product_url)
            
        return success
    
    def _send_response(self, success: bool, product_info: str):
        """Send JSON response compatible with frontend expectations."""
        import json
        if success:
            # Send JSON response for compatibility with frontend
            response_data = {
                "ok": True,
                "pid": product_info if product_info.startswith("00000") else None,
                "url": product_info if product_info.startswith("http") else None,
                "spawned": True,
                "test": product_info == "000004291"
            }
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
            self.end_headers()
            self.wfile.write(json.dumps(response_data).encode())
            logger.info("✅ Fast checkout triggered for %s - JSON response sent", product_info)
        else:
            # Send JSON error response
            response_data = {
                "ok": False,
                "error": f"Checkout failed: {product_info}"
            }
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
            self.end_headers()
            self.wfile.write(json.dumps(response_data).encode())
            logger.warning("❌ Fast checkout failed for %s", product_info)
    
    def _send_error(self, message: str):
        """Send error response."""
        html = f"""
        <html><head><title>Error</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
            <h1 style="color: red;">❌ Error</h1>
            <p>{message}</p>
        </body></html>
        """
        self.send_response(400)
        self.send_header('Content-type', 'text/html')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
        self.end_headers()
        self.wfile.write(html.encode())
    
    def _send_status(self):
        """Send server status as JSON."""
        try:
            products = db.get_all_products()
            available_count = sum(1 for p in products.values() if p.quantity and p.quantity > 0)
            
            status = {
                "status": "running",
                "total_products": len(products),
                "available_products": available_count,
                "auto_checkout_enabled": config.AUTO_CHECKOUT_ENABLED,
                "timestamp": time.time()
            }
            
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
            self.end_headers()
            self.wfile.write(json.dumps(status).encode())
            
        except Exception as e:
            self._send_error(f"Status error: {str(e)}")
    
    def _send_health(self):
        """Send simple health check."""
        html = """
        <html><head><title>Fast Checkout Server</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
            <h1 style="color: green;">🚀 Fast Checkout Server</h1>
            <p>Server is running and ready for instant checkout requests.</p>
            <p><strong>Endpoints:</strong></p>
            <ul style="text-align: left; display: inline-block;">
                <li><code>/checkout?id=PRODUCT_ID</code> - Checkout by product ID</li>
                <li><code>/checkout-url?url=PRODUCT_URL</code> - Checkout by product URL</li>
                <li><code>/status</code> - Server status (JSON)</li>
                <li><code>/health</code> - This page</li>
            </ul>
        </body></html>
        """
        self.send_response(200)
        self.send_header('Content-type', 'text/html')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
        self.end_headers()
        self.wfile.write(html.encode())
    
    def _send_404(self):
        """Send 404 response."""
        self.send_response(404)
        self.send_header('Content-type', 'text/html')
        self.end_headers()
        self.wfile.write(b"<h1>404 Not Found</h1>")


class FastCheckoutServer:
    """Ultra-lightweight server for instant checkout triggers."""
    
    def __init__(self, host: str = "0.0.0.0", port: int = 3001):
        self.host = host
        self.port = port
        self.server: Optional[HTTPServer] = None
        self.server_thread: Optional[threading.Thread] = None
        self.running = False
    
    def start(self) -> str:
        """Start the server and return the base URL."""
        if self.running:
            return f"http://{self.host}:{self.port}"
        
        try:
            self.server = HTTPServer((self.host, self.port), FastCheckoutHandler)
            self.server_thread = threading.Thread(target=self.server.serve_forever, daemon=True)
            self.server_thread.start()
            self.running = True
            
            base_url = f"http://{self.host}:{self.port}"
            logger.info("🚀 Fast checkout server started at %s", base_url)
            logger.info("   Checkout links will be: %s/checkout?id=PRODUCT_ID", base_url)
            return base_url
            
        except Exception as e:
            logger.error("Failed to start fast checkout server: %s", e)
            return ""
    
    def stop(self):
        """Stop the server."""
        if self.server and self.running:
            self.server.shutdown()
            self.server.server_close()
            self.running = False
            logger.info("Fast checkout server stopped")
    
    def get_checkout_url(self, product_id: str) -> str:
        """Get direct checkout URL for a product."""
        if not self.running:
            return ""
        return f"http://{self.host}:{self.port}/checkout?id={product_id}"
    
    def get_checkout_url_by_url(self, product_url: str) -> str:
        """Get direct checkout URL for a product URL."""
        if not self.running:
            return ""
        from urllib.parse import quote
        return f"http://{self.host}:{self.port}/checkout-url?url={quote(product_url)}"


# Global server instance
_server_instance: Optional[FastCheckoutServer] = None

def get_server() -> FastCheckoutServer:
    """Get or create the global server instance."""
    global _server_instance
    if _server_instance is None:
        _server_instance = FastCheckoutServer()
    return _server_instance

def start_server() -> str:
    """Start the fast checkout server."""
    return get_server().start()

def stop_server():
    """Stop the fast checkout server."""
    server = get_server()
    server.stop()

def get_checkout_url(product_id: str) -> str:
    """Get direct checkout URL for a product."""
    return get_server().get_checkout_url(product_id)

def get_checkout_url_by_url(product_url: str) -> str:
    """Get direct checkout URL for a product URL."""
    return get_server().get_checkout_url_by_url(product_url)


if __name__ == "__main__":
    # Standalone server mode
    import sys
    logging.basicConfig(level=logging.INFO)
    
    server = FastCheckoutServer()
    base_url = server.start()
    
    if base_url:
        print(f"🚀 Fast checkout server running at {base_url}")
        print("   Press Ctrl+C to stop")
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            print("\n👋 Stopping server...")
            server.stop()
    else:
        print("❌ Failed to start server")
        sys.exit(1)
