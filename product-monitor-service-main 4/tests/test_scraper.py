import importlib
from types import SimpleNamespace

import pytest

import product_monitor_service.scraper as scraper


class DummyResponse:
    def __init__(self, json_data):
        self._json = json_data
        self.status_code = 200

    def json(self):
        return self._json

    def raise_for_status(self):
        # Simulate no error
        pass


def test_build_products_creates_objects():
    items = [
        {
            "repositoryId": "00001",
            "displayName": "Test Whiskey",
            "listPrice": 10.5,
            "salePrice": None,
            "primaryMediumImageURL": "/ccstore/v1/images/?img.jpg",
            "route": "/product/test-whiskey/00001",
        },
        {
            "repositoryId": "00002",
            "displayName": "Sale Whiskey",
            "listPrice": 20.0,
            "salePrice": 15.0,
            "primaryLargeImageURL": "/ccstore/v1/images/?img2.jpg",
            "route": "/product/sale-whiskey/00002",
        },
    ]
    stock = {"00001": 5, "00002": 0}
    products = scraper.build_products(items, stock, base_url="https://site.example")
    assert len(products) == 2
    p1, p2 = products
    # Check that salePrice is ignored when None
    assert p1.price == 10.5
    assert p1.quantity == 5
    assert p1.image_url == "https://site.example/ccstore/v1/images/?img.jpg"
    # Check sale price used when present
    assert p2.price == 15.0
    assert p2.quantity == 0
    assert p2.page_url == "https://site.example/product/sale-whiskey/00002"


def test_fetch_stock_quantities(monkeypatch):
    # Prepare a dummy _get that captures params and returns predetermined JSON
    captured_params = {}

    def dummy_get(session, url, **kwargs):
        nonlocal captured_params
        captured_params = kwargs.get("params", {})
        # Build response: simulate orderable quantities for each id
        products = captured_params["products"].split(",")
        items = []
        inv_status = {}
        for pid in products:
            inv_status[pid] = 10  # constant quantity
        items.append({"productSkuInventoryStatus": inv_status})
        return DummyResponse({"items": items})

    # Patch scraper._get
    monkeypatch.setattr(scraper, "_get", dummy_get)
    # Use small chunk size to verify chunking
    quantities = scraper.fetch_stock_quantities(
        ["a", "b", "c"], base_url="https://example.com", chunk_size=2
    )
    # All products should have quantity 10
    assert quantities == {"a": 10, "b": 10, "c": 10}
    # Last captured params should reflect the final chunk ("c")
    assert captured_params["products"] == "c"


def test_fetch_all_product_items_assembler(monkeypatch):
    """Ensure fetch_all_product_items parses assembler records correctly."""
    import product_monitor_service.scraper as scraper_mod

    # Define a dummy assembler response with two records
    dummy_response_data = {
        "results": {
            "records": [
                {
                    "attributes": {
                        "repositoryId": "111",
                        "displayName": "Whiskey One",
                        "listPrice": 30.0,
                        "salePrice": 25.0,
                        "primaryMediumImageURL": "/ccstore/v1/images/w1.jpg",
                        "route": "/product/w1",
                    }
                },
                {
                    "attributes": {
                        "product.repositoryId": "222",
                        "product.displayName": "Whiskey Two",
                        "sku.listPrice": 40.0,
                        "sku.salePrice": None,
                        "sku.primaryLargeImageURL": "/ccstore/v1/images/w2.jpg",
                        "sku.route": "/product/w2",
                    }
                },
            ]
        }
    }

    class DummyResp:
        def __init__(self, data):
            self._data = data
            self.status_code = 200
        def json(self):
            return self._data
        def raise_for_status(self):
            pass

    # Monkeypatch _get to return the dummy response on the first call
    calls = []
    def dummy_get(session, url, **kwargs):
        calls.append((url, kwargs.get("params")))
        return DummyResp(dummy_response_data)

    monkeypatch.setattr(scraper_mod, "_get", dummy_get)

    items = scraper_mod.fetch_all_product_items(category_id="151", base_url="https://example.com")
    # Should parse two items
    assert len(items) == 2
    ids = [item["repositoryId"] for item in items]
    assert ids == ["111", "222"]
    # Price parsing
    assert items[0]["salePrice"] == 25.0
    assert items[1]["listPrice"] == 40.0