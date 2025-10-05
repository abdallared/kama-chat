# 🚀 Kama Chat VPS Deployment Guide

Complete guide to deploy Kama Chat on a VPS with HTTPS.

---

## 📋 Prerequisites

### 1. **Get a VPS**
Choose one of these providers:
- **Hetzner** (Recommended) - €4/month - https://www.hetzner.com/cloud
- **DigitalOcean** - $6/month - https://www.digitalocean.com/
- **Vultr** - $6/month - https://www.vultr.com/
- **Linode** - $5/month - https://www.linode.com/

**Minimum Requirements:**
- **RAM:** 1GB (2GB recommended)
- **CPU:** 1 core
- **Storage:** 25GB
- **OS:** Ubuntu 22.04 LTS

### 2. **Get a Domain (Optional but Recommended)**
- **Namecheap** - https://www.namecheap.com/ (~$10/year)
- **Cloudflare** - https://www.cloudflare.com/ (Free DNS)
- Or use VPS IP address directly

---

## 🎯 Quick Deployment (Automated)

### Step 1: Connect to Your VPS

```bash
ssh root@your_vps_ip
```

### Step 2: Upload Your Code

**Option A: Using Git (Recommended)**
```bash
cd /var/www
git clone https://github.com/yourusername/kamachat.git
cd kamachat
```

**Option B: Using SCP from your local machine**
```bash
# On your local machine (Windows PowerShell)
scp -r "G:\AI Projects\kamachat\kamachat" root@your_vps_ip:/var/www/kamachat
```

### Step 3: Run Deployment Script

```bash
cd /var/www/kamachat
chmod +x deploy_vps.sh
./deploy_vps.sh
```

### Step 4: Configure Environm

Edit the `.env` file:
```bash
nano .env
```

Update these values:
```env
ALLOWED_HOSTS=your_domain.com,your_vps_ip
DB_PASSWORD=your_secure_password_here
```

### Step 5: Update Nginx Configuration

```bash
sudo nano /etc/nginx/sites-available/kamachat
```

Replace `your_domain.com` and `your_vps_ip` with your actual values.

### Step 6: Setup HTTPS with Let's Encrypt

```bash
sudo certbot --nginx -d your_domain.com
```

Follow the prompts and choose to redirect HTTP to HTTPS.

### Step 7: Restart Services

```bash
sudo systemctl restart kamachat kamachat-daphne nginx
```

### Step 8: Done! 🎉

Your app is now live at: `https://your_domain.com`

---

## 🔧 Manual Deployment (Step by Step)

If the automated script doesn't work, follow these manual steps:

### 1. Update System

```bash
sudo apt update && sudo apt upgrade -y
```

### 2. Install Dependencies

```bash
sudo apt install -y python3 python3-pip python3-venv nginx postgresql postgresql-contrib certbot python3-certbot-nginx redis-server git
```

### 3. Create Application Directory

```bash
sudo mkdir -p /var/www/kamachat
sudo chown $USER:$USER /var/www/kamachat
cd /var/www/kamachat
```

### 4. Upload Your Code

Use Git or SCP (see Quick Deployment above)

### 5. Create Virtual Environment

```bash
python3 -m venv venv
source venv/bin/activate
```

### 6. Install Python Packages

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

### 7. Setup PostgreSQL

```bash
sudo -u postgres psql
```

In PostgreSQL shell:
```sql
CREATE DATABASE kamachat;
CREATE USER kamachat WITH PASSWORD 'your_secure_password';
ALTER ROLE kamachat SET client_encoding TO 'utf8';
ALTER ROLE kamachat SET default_transaction_isolation TO 'read committed';
ALTER ROLE kamachat SET timezone TO 'UTC';
GRANT ALL PRIVILEGES ON DATABASE kamachat TO kamachat;
\q
```

### 8. Create .env File

```bash
nano .env
```

Add:
```env
SECRET_KEY=your_generated_secret_key_here
DEBUG=False
ALLOWED_HOSTS=your_domain.com,your_vps_ip
DB_NAME=kamachat
DB_USER=kamachat
DB_PASSWORD=your_secure_password
DB_HOST=localhost
DB_PORT=5432
USE_SQLITE=False
REDIS_HOST=localhost
REDIS_PORT=6379
```

Generate SECRET_KEY:
```bash
python3 -c 'from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())'
```

### 9. Run Migrations

```bash
source venv/bin/activate
python manage.py migrate
python manage.py collectstatic --no-input
python manage.py createsuperuser
```

### 10. Setup Gunicorn Service

```bash
sudo nano /etc/systemd/system/kamachat.service
```

Add:
```ini
[Unit]
Description=Kama Chat Gunicorn daemon
After=network.target

[Service]
User=your_username
Group=www-data
WorkingDirectory=/var/www/kamachat
Environment="PATH=/var/www/kamachat/venv/bin"
ExecStart=/var/www/kamachat/venv/bin/gunicorn --workers 3 --bind unix:/var/www/kamachat/kamachat.sock kamachat.wsgi:application

[Install]
WantedBy=multi-user.target
```

### 11. Setup Daphne Service (WebSockets)

```bash
sudo nano /etc/systemd/system/kamachat-daphne.service
```

Add:
```ini
[Unit]
Description=Kama Chat Daphne daemon
After=network.target

[Service]
User=your_username
Group=www-data
WorkingDirectory=/var/www/kamachat
Environment="PATH=/var/www/kamachat/venv/bin"
ExecStart=/var/www/kamachat/venv/bin/daphne -b 0.0.0.0 -p 8001 kamachat.asgi:application

[Install]
WantedBy=multi-user.target
```

### 12. Setup Nginx

```bash
sudo nano /etc/nginx/sites-available/kamachat
```

See `deploy_vps.sh` for the full Nginx configuration.

### 13. Enable and Start Services

```bash
sudo ln -s /etc/nginx/sites-available/kamachat /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl start kamachat kamachat-daphne
sudo systemctl enable kamachat kamachat-daphne
sudo systemctl restart nginx
```

### 14. Setup HTTPS

```bash
sudo certbot --nginx -d your_domain.com
```

---

## 🔒 HTTPS Setup

### Option 1: With Domain (Recommended)

```bash
sudo certbot --nginx -d your_domain.com -d www.your_domain.com
```

### Option 2: Without Domain (Self-Signed)

```bash
sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout /etc/ssl/private/nginx-selfsigned.key \
  -out /etc/ssl/certs/nginx-selfsigned.crt
```

Then update Nginx config to use these certificates.

---

## 📱 Firebase Setup on VPS

Upload your Firebase credentials:

```bash
scp kamachat-7ce0d-firebase-adminsdk-fbsvc-ba59319f27.json root@your_vps_ip:/var/www/kamachat/
```

---

## 🔧 Useful Commands

### Check Service Status
```bash
sudo systemctl status kamachat
sudo systemctl status kamachat-daphne
sudo systemctl status nginx
```

### View Logs
```bash
sudo journalctl -u kamachat -f
sudo journalctl -u kamachat-daphne -f
sudo tail -f /var/log/nginx/error.log
```

### Restart Services
```bash
sudo systemctl restart kamachat kamachat-daphne nginx
```

### Update Code
```bash
cd /var/www/kamachat
git pull
source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py collectstatic --no-input
sudo systemctl restart kamachat kamachat-daphne
```

---

## ✅ Verify Deployment

1. **Check HTTP:** `http://your_vps_ip`
2. **Check HTTPS:** `https://your_domain.com`
3. **Check WebSockets:** Open browser console, should see WebSocket connection
4. **Check Admin:** `https://your_domain.com/admin`
5. **Test PWA Install:** Should show "Install app" option on mobile

---

## 🎉 Success!

Your app is now:
- ✅ Running on HTTPS
- ✅ Accessible from anywhere
- ✅ PWA installable on mobile
- ✅ WebSockets working
- ✅ Push notifications enabled
- ✅ Production-ready

---

## 🆘 Troubleshooting

### App not loading
```bash
sudo systemctl status kamachat
sudo journalctl -u kamachat -n 50
```

### WebSockets not working
```bash
sudo systemctl status kamachat-daphne
sudo journalctl -u kamachat-daphne -n 50
```

### Static files not loading
```bash
python manage.py collectstatic --no-input
sudo systemctl restart nginx
```

### Database connection error
```bash
sudo -u postgres psql -c "\l"  # List databases
sudo -u postgres psql -c "\du"  # List users
```

---

## 📞 Support

If you encounter issues, check:
1. Service logs: `sudo journalctl -u kamachat -f`
2. Nginx logs: `sudo tail -f /var/log/nginx/error.log`
3. Django logs: Check `DEBUG=True` temporarily to see errors

