# Product Monitor Service

This repository implements a long‑running service that monitors the Fine Wine & Good Spirits (FWGS) online store for whiskey products.  The monitor ingests the entire catalog (over 1,900 SKUs), persists a copy of each product in a local database and emits events to Discord when items are added, removed or come back into stock.  Notifications include the product's name, price, available quantity, picture and product page link.

The monitor is designed for reliability: it uses a browser-based automation via Patchright JS, retries requests with exponential back‑off, persists state in a lightweight SQLite database and exposes structured logs.  A Dockerfile is provided for containerised deployment and a complete test suite ensures the core components work as expected.

## Features

* **Complete ingestion** – the service pages the entire whiskey catalog (≈1,964 SKUs) via the OSF assembler endpoint (in chunks of `ASSEMBLER_NRPP`).  Every product—regardless of stock—is stored in the `products` table.
* **Periodic scraping** – every `SCRAPE_INTERVAL_MINUTES` minutes (default: 10) the service fetches the latest catalog.  The scrape logic respects rate limits and retries failed requests with exponential back‑off.
* **Change detection** – on each run we compare the in-memory state to the database:
  * **Product added** – never-before-seen SKUs trigger a `product.new` notification.
  * **Product removed** – if you enable `ENABLE_REMOVED_EVENTS=true`, SKUs missing from the catalog will emit a `product.removed` notification.
  * **Back in stock** – SKUs whose stock went from 0 → >0 trigger a `product.available` notification.
* **Discord notifications** – events are sent to Discord via webhooks.  Each embed clearly labels the event type and includes the product name, price (sale price preferred), current stock, image and a link to the product page.
* **Reliability** – API calls are retried with exponential back‑off on failure.  All actions are logged with timestamps and errors are surfaced clearly.
* **Configuration via environment variables** – connection details and behaviour can be customised without changing code.  See [`.env.example`](.env.example).
* **Containerisation** – the provided `Dockerfile` builds a minimal image to run the monitor in production.  Alternately the service can be launched locally with Python.
* **Test suite** – unit tests cover scraping, change detection and notification logic.  Tests can be run with `pytest`.

## Prerequisites

* Python 3.11 or higher
* [`pip`](https://pip.pypa.io/) to install dependencies

## Installation

Clone the repository and install dependencies into a virtual environment:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Configuration

Create a `.env` file in the project root (or set the following environment variables directly).  See `.env.example` for a template.

| Variable                    | Default         | Description                                                                               |
|-----------------------------|-----------------|-------------------------------------------------------------------------------------------|
| `CATEGORY_ID`               | `151`           | OCC category ID to scrape (your OSF “N” param)                                            |
| `LEGACY_CATEGORY_ID`        | `151`           | OCC category ID to use for legacy `/v1/products` fallback                                  |
| `SCRAPE_INTERVAL_MINUTES`   | `10`            | Minutes between scrapes                                                                   |
| `DISCORD_WEBHOOK_URL`       | *required*      | Discord webhook URL to post notifications to                                             |
| `BASE_URL`                  | FWGS domain     | Base domain for OCC API (no trailing slash)                                              |
| `SQLITE_DB_PATH`            | `monitor.db`    | Path to SQLite database file                                                              |
| `ASSEMBLER_NRPP`            | `250`           | Number of results per page for assembler paging.  Pages in chunks of this size until empty. |
| `ASSEMBLER_NS`              | *(unset)*       | In-stock filter sort expression.  Leave blank to fetch everything.                        |
| `ENABLE_REMOVED_EVENTS`     | `false`         | Emit `product.removed` when a product disappears (opt-in).                                |
| `ENABLE_STOCK_EVENTS`       | `true`          | Emit `product.available` when a product’s stock goes from zero to available.              |
| `MAX_NOTIFY`                | `0`             | If >0, limit the number of notifications per run (new/restock); `0` = no limit.           |
| `LOG_LEVEL`                 | `INFO`          | Logging verbosity (`DEBUG`, `INFO`, `WARNING`, `ERROR`)                                   |

## Running

Once configured, you can start the monitor locally:

```bash
python -m product_monitor_service.main
```

The service will immediately perform an initial scrape.  Subsequent scrapes occur every `SCRAPE_INTERVAL_MINUTES`.  Logs are emitted to stdout.

### Docker

A `Dockerfile` is provided for containerised deployment.  Build and run the image:

```bash
docker build -t product-monitor .
docker run --env-file=.env -d --name=product-monitor product-monitor
```

### systemd

If you prefer a systemd unit, you can convert the Docker run command into a service or write a native unit that invokes `python -m product_monitor_service.main`.  Ensure environment variables are set either via a drop‑in file or by exporting them in the unit file.

## Testing

Run the test suite with `pytest` from the repository root:

```bash
pytest -v
```

Tests mock out HTTP requests and Discord webhook calls.  They do not hit the real FWGS API or send messages to Discord.  You can run the test suite without a valid `.env` file.

## Directory structure

```
product_monitor_service/
├── product_monitor_service/
│   ├── __init__.py
│   ├── config.py         # Configuration loader
│   ├── db.py             # SQLite persistence layer
│   ├── notifier.py       # Discord webhook notifier
│   ├── scraper.py        # OCC API client and scraping logic
│   ├── main.py           # Entry point with scheduling loop
│   └── utils.py          # Helper functions (retry logic)
├── tests/
│   ├── __init__.py
│   ├── test_db.py
│   ├── test_notifier.py
│   └── test_scraper.py
├── .env.example          # Template for configuration
├── Dockerfile            # Container build definition
├── requirements.txt      # Python dependencies
└── README.md             # This file
```

---

This service is provided as an example project.  Use it responsibly and be considerate of the Fine Wine & Good Spirits website – keep the scrape interval reasonable and honour their terms of service.