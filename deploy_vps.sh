#!/bin/bash

# Kama Chat VPS Deployment Script
# This script sets up the Django app on Ubuntu VPS with HTTPS

echo "=========================================="
echo "Kama Chat VPS Deployment"
echo "=========================================="
echo ""

# Update system
echo "📦 Updating system packages..."
sudo apt update && sudo apt upgrade -y

# Install Python and dependencies
echo "🐍 Installing Python and dependencies..."
sudo apt install -y python3 python3-pip python3-venv nginx postgresql postgresql-contrib certbot python3-certbot-nginx redis-server

# Create app directory
echo "📁 Creating application directory..."
sudo mkdir -p /var/www/kamachat
sudo chown $USER:$USER /var/www/kamachat
cd /var/www/kamachat

# Create virtual environment
echo "🔧 Setting up Python virtual environment..."
python3 -m venv venv
source venv/bin/activate

# Install Python packages
echo "📚 Installing Python packages..."
pip install --upgrade pip
pip install -r requirements.txt

# Setup PostgreSQL
echo "🗄️ Setting up PostgreSQL database..."
sudo -u postgres psql <<EOF
CREATE DATABASE kamachat;
CREATE USER kamachat WITH PASSWORD 'your_secure_password_here';
ALTER ROLE kamachat SET client_encoding TO 'utf8';
ALTER ROLE kamachat SET default_transaction_isolation TO 'read committed';
ALTER ROLE kamachat SET timezone TO 'UTC';
GRANT ALL PRIVILEGES ON DATABASE kamachat TO kamachat;
\q
EOF

# Create .env file
echo "⚙️ Creating environment configuration..."
cat > .env <<EOF
SECRET_KEY=$(python3 -c 'from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())')
DEBUG=False
ALLOWED_HOSTS=your_domain.com,your_vps_ip
DB_NAME=kamachat
DB_USER=kamachat
DB_PASSWORD=your_secure_password_here
DB_HOST=localhost
DB_PORT=5432
USE_SQLITE=False
REDIS_HOST=localhost
REDIS_PORT=6379
EOF

# Run migrations
echo "🔄 Running database migrations..."
python manage.py migrate

# Collect static files
echo "📦 Collecting static files..."
python manage.py collectstatic --no-input

# Create superuser (optional)
echo "👤 Create admin user? (y/n)"
read -r create_admin
if [ "$create_admin" = "y" ]; then
    python manage.py createsuperuser
fi

# Setup Gunicorn systemd service
echo "🚀 Setting up Gunicorn service..."
sudo tee /etc/systemd/system/kamachat.service > /dev/null <<EOF
[Unit]
Description=Kama Chat Gunicorn daemon
After=network.target

[Service]
User=$USER
Group=www-data
WorkingDirectory=/var/www/kamachat
Environment="PATH=/var/www/kamachat/venv/bin"
ExecStart=/var/www/kamachat/venv/bin/gunicorn --workers 3 --bind unix:/var/www/kamachat/kamachat.sock kamachat.wsgi:application

[Install]
WantedBy=multi-user.target
EOF

# Setup Daphne systemd service (for WebSockets)
echo "🔌 Setting up Daphne service for WebSockets..."
sudo tee /etc/systemd/system/kamachat-daphne.service > /dev/null <<EOF
[Unit]
Description=Kama Chat Daphne daemon
After=network.target

[Service]
User=$USER
Group=www-data
WorkingDirectory=/var/www/kamachat
Environment="PATH=/var/www/kamachat/venv/bin"
ExecStart=/var/www/kamachat/venv/bin/daphne -b 0.0.0.0 -p 8001 kamachat.asgi:application

[Install]
WantedBy=multi-user.target
EOF

# Setup Nginx
echo "🌐 Setting up Nginx..."
sudo tee /etc/nginx/sites-available/kamachat > /dev/null <<'EOF'
upstream kamachat_app {
    server unix:/var/www/kamachat/kamachat.sock fail_timeout=0;
}

upstream kamachat_ws {
    server 127.0.0.1:8001;
}

server {
    listen 80;
    server_name your_domain.com your_vps_ip;

    client_max_body_size 100M;

    location = /favicon.ico { access_log off; log_not_found off; }
    
    location /static/ {
        alias /var/www/kamachat/staticfiles/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location /media/ {
        alias /var/www/kamachat/media/;
        expires 30d;
    }

    # WebSocket support
    location /ws/ {
        proxy_pass http://kamachat_ws;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_redirect off;
    }

    location / {
        proxy_pass http://kamachat_app;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_redirect off;
    }
}
EOF

# Enable Nginx site
sudo ln -sf /etc/nginx/sites-available/kamachat /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Start services
echo "▶️ Starting services..."
sudo systemctl start kamachat
sudo systemctl start kamachat-daphne
sudo systemctl enable kamachat
sudo systemctl enable kamachat-daphne

echo ""
echo "=========================================="
echo "✅ Deployment Complete!"
echo "=========================================="
echo ""
echo "📝 Next Steps:"
echo "1. Update .env file with your actual values"
echo "2. Update Nginx config with your domain/IP"
echo "3. Setup SSL with: sudo certbot --nginx -d your_domain.com"
echo "4. Restart services: sudo systemctl restart kamachat kamachat-daphne nginx"
echo ""
echo "🔗 Your app should be accessible at: http://your_vps_ip"
echo ""

