# MultiView Pro v3 — Unlimited Multi-Browser + Proxy (Vercel Zero-Config)

Unlimited multi-tab browser & YouTube dashboard (5, 10, 50, 100, 500, 1000+ tabs) with a built-in Vercel serverless web proxy so even iframe-blocked websites can open.

## What's New in v3
- **Built-in Web Proxy (`/api/proxy.js`):** Turn ON **Proxy Mode** in the top bar (or click `⚡` on any tab) to bypass `X-Frame-Options` and open websites that normally refuse to load in iframes.
- **Zero-Config Vercel Layout:** `index.html`, `style.css`, and `app.js` are in the root folder alongside `/api/` — no `vercel.json` needed, zero 404 errors.
- **Unlimited Tabs + Smart Load:** Open up to 1000+ tabs smoothly without freezing your laptop/desktop.

## Deploy on GitHub + Vercel
1. Extract `multi-browser-dashboard-v3.zip`.
2. Upload all files (`index.html`, `style.css`, `app.js`, `package.json`, and the `api/` folder) to a GitHub repository.
3. Go to [Vercel.com](https://vercel.com) -> **Add New Project** -> Import your GitHub repo -> Click **Deploy**.
