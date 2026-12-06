# Gagan Events

Event discovery website with live guest ratings and a secure admin panel. The website and API are **one project** in [`gaganevents-main/`](gaganevents-main/), and it deploys to **Vercel** as a single project.

**Documentation:** [`gaganevents-main/README.md`](gaganevents-main/README.md). It covers local setup, admin access, image uploads, the API reference and the step-by-step Vercel deploy guide.

Quick start (local):

```bash
cd gaganevents-main
npm install
cp server/.env.example server/.env     # then set MONGODB_URI
npm run dev:all                        # API on :5000, website on :8080
```
