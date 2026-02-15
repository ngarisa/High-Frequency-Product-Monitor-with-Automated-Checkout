import os
import importlib
import sqlite3
from pathlib import Path

import pytest


def test_db_persistence(tmp_path, monkeypatch):
    """Test that the database records seen products correctly."""
    # Set a temporary database path via environment variable before importing
    db_path = tmp_path / "test.db"
    monkeypatch.setenv("SQLITE_DB_PATH", str(db_path))
    # Reload config and db modules so they pick up new env var
    import product_monitor_service.config as config
    importlib.reload(config)
    import product_monitor_service.db as db
    importlib.reload(db)

    # Initialise DB
    db.init_db()
    assert db_path.exists()

    # Initially, has_seen should be False
    assert not db.has_seen("abc123")

    # Mark a product as seen
    db.mark_seen(["abc123"])

    # Now has_seen should be True
    assert db.has_seen("abc123")

    # Mark several products and ensure they are inserted
    ids = ["def456", "ghi789", "abc123"]
    db.mark_seen(ids)
    for pid in ids:
        assert db.has_seen(pid)

    # Verify database directly
    with sqlite3.connect(db_path) as conn:
        cur = conn.execute("SELECT repository_id FROM seen_products")
        rows = {row[0] for row in cur.fetchall()}
        assert rows == set(ids)