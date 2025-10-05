# 🚀 Render.com - Quick Start Guide

## ⚡ **Super Fast Deployment (5 Steps)**

### **1. Push to GitHub**
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/yourusername/kamachat.git
git push -u origin main
```

### **2. Create Render Account**
- Go to: https://render.com
- Sign up with GitHub

### **3. Create Database**
- Click "New +" → "PostgreSQL"
- Name: `kamachat-db`
- Plan: Free
- **Copy Internal Database URL**

### **4. Create Redis**
- Click "New +" → "Redis"
- Name: `kamachat-redis`
- Plan: Free
- **Copy Internal Redis URL**

### **5. Create Web Service**
- Click "New +" → "Web Service"
- Connect GitHub repo
- Configure:
  - **Build Command:** `./build.sh`
  - **Start Command:** `daphne -b 0.0.0.0 -p $PORT kamachat.asgi:application`
  - **Plan:** Free

**Environment Variables:**
```
PYTHON_VERSION = 3.11.0
SECRET_KEY = [Generate]
DEBUG = False
DATABASE_URL = [Paste from Step 3]
REDIS_URL = [Paste from Step 4]
FIREBASE_CREDENTIALS_JSON = [Paste Firebase JSON content]
```

### **6. Deploy!**
- Click "Create Web Service"
- Wait 5-10 minutes
- Done! 🎉

---

## 📱 **Test PWA**

1. Open: `https://kamachat.onrender.com`
2. Login
3. Tap ⋮ → "Install app"
4. Check: No address bar = Success! ✅

---

## 🔧 **Important Notes**

### **DATABASE_URL Format:**
Must start with `postgresql://` (not `postgres://`)

If Render gives you `postgres://...`, change to `postgresql://...`

### **Firebase Credentials:**
1. Open `kamachat-7ce0d-firebase-adminsdk-fbsvc-ba59319f27.json`
2. Copy entire content
3. Paste as `FIREBASE_CREDENTIALS_JSON` environment variable

### **Free Tier Limitations:**
- App spins down after 15 min inactivity
- First request takes 30-60 seconds
- Database free for 90 days
- Upgrade to $7/month for always-on

---

## ✅ **Checklist**

- [ ] Code on GitHub
- [ ] Render account created
- [ ] PostgreSQL created
- [ ] Redis created
- [ ] Web service created
- [ ] Environment variables set
- [ ] App deployed
- [ ] HTTPS working
- [ ] PWA installable

---

## 🎉 **Success!**

Your app is now live with:
- ✅ HTTPS
- ✅ PWA installable
- ✅ No address bar
- ✅ Push notifications
- ✅ Auto-deploy on git push

**URL:** `https://kamachat.onrender.com`

---

## 📞 **Troubleshooting**

**Build failed?**
- Check logs in Render dashboard
- Verify `build.sh` exists
- Check `requirements.txt`

**Database error?**
- Verify `DATABASE_URL` starts with `postgresql://`
- Check database is running

**WebSockets not working?**
- Verify `REDIS_URL` is set
- Check Redis is running
- Make sure using Daphne (not Gunicorn)

---

**Full guide:** See `RENDER_DEPLOYMENT_GUIDE.md`

