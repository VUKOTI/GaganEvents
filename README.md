# Gagan Events

Event discovery website with live guest ratings and a secure admin panel.

| Folder | What | Deployed to |
| --- | --- | --- |
| [`gaganevents-main/`](gaganevents-main/) | Website and admin panel (React, Vite) | Vercel |
| [`server/`](server/) | API (Express, MongoDB, Socket.IO, Cloudinary uploads) | Render ([`render.yaml`](render.yaml)) |

**Full documentation:** [`gaganevents-main/README.md`](gaganevents-main/README.md). It covers local setup, admin access, image uploads, the API reference, and the step-by-step deploy guide ("Deploy (Vercel + Render, custom domain)").

Quick start (local):

```bash
cd gaganevents-main
npm install && npm run server:install
npm run dev:all          # API on :5000, website on :8080
```
