# tests_local/test_discord_send.py
from types import SimpleNamespace
import product_monitor_service.notifier as notifier
from product_monitor_service.scraper import Product

# Build a dummy Product (match class signature in scraper.Product)
p = Product(id="test1", name="Unit Test", price=1.23, image_url="", page_url="https://example.com", quantity=1)
notifier.send_product_event(p, event_type="new", webhook_url="https://discord.com/api/webhooks/1402750785632211015/EzqS3HX9zaaAEyTlvAgQrxjbRxTsIPiUyVKSTxkz2tkpuG21iLA5O8W4K0smdJcl3Yvl")