import importlib
import sqlite3
from pathlib import Path

import pytest


def test_upsert_and_removed(tmp_path, monkeypatch):
    """Verify that upsert_products updates existing rows and mark_removed sets removed flags."""
    # Use a temporary database
    db_path = tmp_path / "events.db"
    monkeypatch.setenv("SQLITE_DB_PATH", str(db_path))
    # Reload config and db modules to pick up the new environment variable
    import product_monitor_service.config as config
    importlib.reload(config)
    import product_monitor_service.db as db
    importlib.reload(db)

    # Initialise database
    db.init_db()
    assert db_path.exists()

    # Insert two products: one in stock, one out of stock
    initial_products = [
        {
            "repositoryId": "A",
            "displayName": "Product A",
            "price": 10.0,
            "image_url": "http://example.com/a.jpg",
            "page_url": "http://example.com/a",
            "quantity": 0,
        },
        {
            "repositoryId": "B",
            "displayName": "Product B",
            "price": 20.0,
            "image_url": "http://example.com/b.jpg",
            "page_url": "http://example.com/b",
            "quantity": 5,
        },
    ]
    db.upsert_products(initial_products)

    all_products = db.get_all_products()
    assert set(all_products.keys()) == {"A", "B"}
    assert all_products["A"]["in_stock"] is False
    assert all_products["B"]["in_stock"] is True

    # Simulate a new scrape where only product A appears and is now in stock
    new_products = [
        {
            "repositoryId": "A",
            "displayName": "Product A",
            "price": 12.0,
            "image_url": "http://example.com/a-new.jpg",
            "page_url": "http://example.com/a",
            "quantity": 3,
        }
    ]
    db.upsert_products(new_products)
    # Mark removed the missing product (B)
    db.mark_removed(["B"])

    all_products = db.get_all_products()
    # A should be updated, B should be marked removed
    assert all_products["A"]["in_stock"] is True
    assert all_products["A"]["price"] == 12.0
    assert all_products["B"]["removed"] is True
    assert all_products["B"]["in_stock"] is True  # previous stock remains until cleared