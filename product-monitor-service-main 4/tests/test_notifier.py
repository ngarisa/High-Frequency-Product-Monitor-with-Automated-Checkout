from types import SimpleNamespace

import pytest

import product_monitor_service.notifier as notifier
from product_monitor_service.scraper import Product


def test_send_notifications(monkeypatch):
    calls = []

    def dummy_post(session, url, **kwargs):
        # Record call details
        calls.append((url, kwargs.get("json")))
        # Return a dummy response object with raise_for_status doing nothing
        return SimpleNamespace(status_code=204, json=lambda: {})

    # Patch notifier._post to dummy_post
    monkeypatch.setattr(notifier, "_post", dummy_post)
    # Provide dummy session to avoid session creation overhead
    dummy_session = SimpleNamespace()
    products = [
        Product(
            id="00001",
            name="Test Whiskey",
            price=12.34,
            image_url="http://img",
            page_url="http://product",
            quantity=5,
        ),
        Product(
            id="00002",
            name="Another",
            price=9.99,
            image_url="",
            page_url="http://product2",
            quantity=0,
        ),
    ]

    webhook = "https://discord.com/api/webhooks/test"
    notifier.send_notifications(products, webhook_url=webhook, session=dummy_session)

    # Ensure two calls were made
    assert len(calls) == 2
    # Check that each payload contains embeds with the correct structure
    for (url, payload), product in zip(calls, products):
        assert url == webhook
        embeds = payload.get("embeds")
        assert embeds and isinstance(embeds, list)
        embed = embeds[0]
        assert embed["title"] == product.name
        assert embed["url"] == product.page_url
        # description contains price and quantity
        assert f"{product.price:.2f}" in embed["description"]


def test_send_product_event_types(monkeypatch):
    import product_monitor_service.notifier as notifier_mod
    from product_monitor_service.scraper import Product

    calls = []
    def dummy_post(session, url, **kwargs):
        calls.append(kwargs.get("json"))
        return SimpleNamespace(status_code=204, json=lambda: {})

    monkeypatch.setattr(notifier_mod, "_post", dummy_post)
    dummy_session = SimpleNamespace()
    webhook = "https://discord.com/api/webhooks/test"
    # Removed event
    prod = Product(
        id="r1",
        name="Removed Prod",
        price=5.0,
        image_url="http://img",
        page_url="http://page",
        quantity=0,
    )
    notifier_mod.send_product_event(prod, event_type="removed", webhook_url=webhook, session=dummy_session)
    # Restocked event
    prod2 = Product(
        id="s1",
        name="Stock Prod",
        price=5.0,
        image_url="http://img2",
        page_url="http://page2",
        quantity=3,
    )
    notifier_mod.send_product_event(prod2, event_type="available", webhook_url=webhook, session=dummy_session)
    assert len(calls) == 2
    # First call: removed
    embed_removed = calls[0]["embeds"][0]
    assert embed_removed["title"].startswith("Removed")
    assert "no longer" in embed_removed["description"].lower()
    # Second call: available
    embed_avail = calls[1]["embeds"][0]
    assert embed_avail["title"].startswith("Back in Stock")
    assert "available again" in embed_avail["description"].lower()