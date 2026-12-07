#!/bin/bash
# Certbot deploy hook — reloads the Nginx Docker container after certificate renewal.
# Install on EC2:
#   sudo cp certbot-deploy-hook.sh /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
#   sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
set -e

docker exec smart_college_nginx nginx -s reload
