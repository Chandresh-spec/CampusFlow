#!/bin/bash
# ==============================================================================
# Smart College System - Safe AWS EC2 Production Deployment Script
# Preserves: /etc/letsencrypt SSL certs, backend/.env, postgres_data volume
# ==============================================================================
set -e

echo "============================================================"
echo "  CampusFlow - Safe Production Deployment"
echo "============================================================"

# 1. Preserve existing environment configuration
if [ ! -f backend/.env ]; then
    cp .env.example backend/.env
    echo "[!] Created backend/.env from .env.example. Please configure it before continuing."
    exit 1
fi

# 2. Validate Nginx configuration before replacing the running container
echo ">>> Validating Nginx configuration..."
if [ -d /etc/letsencrypt/live/smart-college.duckdns.org ]; then
    docker run --rm \
        -v "$(pwd)/nginx/nginx.conf:/etc/nginx/conf.d/default.conf:ro" \
        -v /etc/letsencrypt:/etc/letsencrypt:ro \
        -v /var/www/certbot:/var/www/certbot:ro \
        nginx:alpine nginx -t
else
    echo "[!] Warning: SSL certificates not found at /etc/letsencrypt/live/smart-college.duckdns.org"
    echo "    Skipping live SSL nginx -t check."
fi

# 3. Build and recreate containers without touching volumes (preserves postgres_data & certs)
echo ">>> Building and updating containers..."
docker compose up -d --build --remove-orphans

echo ">>> Waiting for services..."
sleep 5
docker compose ps

echo ""
echo "============================================================"
echo "  SUCCESS! CampusFlow is running at:"
echo "  https://smart-college.duckdns.org"
echo "============================================================"
