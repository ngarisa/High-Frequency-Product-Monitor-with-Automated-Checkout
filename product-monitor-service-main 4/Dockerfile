FROM python:3.11-slim AS runtime

# Install system dependencies including Node.js and browsers for Playwright
RUN apt-get update && apt-get install -y \
    curl \
    gnupg \
    ca-certificates \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy and install Node.js dependencies first
COPY ./package.json ./package-lock.json* ./
RUN npm install

# Install browser dependencies and browsers for both Playwright and Patchright
# 1) Install Debian/Ubuntu deps required by Chromium
RUN npx playwright install-deps chromium || true
# 2) Install browsers for the official Playwright package
RUN npx playwright install chromium --with-deps || true
# 3) Also install browsers for Patchright (Playwright fork used by our script)
RUN npx patchright install chromium || true

# Copy requirements and install Python dependencies
COPY ./requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Install Python Playwright browser for scraper fallback (suppresses 'Playwright not installed' logs)
RUN python -m playwright install chromium || true

# Copy the source code
COPY product_monitor_service/ product_monitor_service/
# NOTE: .env is NOT copied - it's mounted as a volume and read via env_file in compose.yaml

# Set Docker environment variable for detection
ENV DOCKER_ENV=true

# Create directory for database and ensure permissions
RUN mkdir -p /app/data && chmod 755 /app/data

# Set database path to writable location
ENV SQLITE_DB_PATH=/app/monitor.db

# Expose a volume for the SQLite database
VOLUME ["/app/data"]

# Set environment variables for Python
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1

# Expose port 3001 for the fast checkout server
EXPOSE 3001

# Health check for the fast checkout server
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3001/status || exit 1

# Default command to run the service.  Users can override the
# environment variables by passing --env-file to docker run.
CMD ["python", "-m", "product_monitor_service.main"]