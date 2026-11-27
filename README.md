# AUHIRO Motors — Lead Monitoring CRM

A full-stack, hacker-terminal-themed Lead Monitoring CRM for **AUHIRO Motors** built to run 100% on free tiers (Supabase Postgres + Render + Vercel + UptimeRobot).

Captures leads from **Facebook Lead Ads**, **Instagram Lead Ads**, **Click-to-WhatsApp**, and **Manual** showroom entries, with JWT authentication, role-based access (`admin`, `telecaller`), Excel export, status audit history, and 10-second live polling.

---

## Folder Structure

```text
auhiro crm/
├── backend/
│   ├── schema.sql                  # Supabase PostgreSQL schema + indexes + triggers
│   ├── .env.example                # Backend environment variables template
│   ├── src/
│   │   ├── app.js                  # Express app (helmet, cors, /api/health, routes)
│   │   ├── server.js               # HTTP server entrypoint
│   │   ├── seed.js                 # Seeds admin, telecaller, and 20 sample leads
│   │   ├── config/                 # env.js, db.js
│   │   ├── middleware/             # auth.js (JWT/RBAC), errorHandler.js
│   │   ├── routes/                 # auth.js, leads.js, stats.js, users.js, webhook.js
│   │   └── utils/                  # phone.js
│   └── tests/
│       ├── api.test.js
│       ├── webhook.test.js
│       └── auhiro-crm.postman_collection.json
└── frontend/
    ├── .env.example                # Frontend environment variables template
    ├── vercel.json                 # SPA routing for Vercel
    └── src/
        ├── components/             # Layout, MatrixRain, Badges
        ├── context/                # AuthContext
        ├── lib/                    # api.js
        └── pages/                  # Login, Dashboard, Leads, LeadDetail, Users
```

---

## 1. Local Development Setup

### Prerequisites
- Node.js 18+ (tested on Node 22)
- A free [Supabase](https://supabase.com) project (or local PostgreSQL)

### Backend
1. `cd backend`
2. `npm install`
3. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `JWT_SECRET`.
4. Run `backend/schema.sql` in your Supabase **SQL Editor** (or `psql $DATABASE_URL -f schema.sql`).
5. Seed the admin user (`admin@auhiro.com` / `Admin@1234`) and 20 sample leads:
   ```bash
   npm run seed
   ```
6. Start the API server:
   ```bash
   npm run dev
   ```
   API runs on `http://localhost:5000`. Verify `GET http://localhost:5000/api/health`.

### Frontend
1. `cd frontend`
2. `npm install`
3. Copy `.env.example` to `.env` (`VITE_API_URL=http://localhost:5000`).
4. Start Vite dev server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` and log in with `admin@auhiro.com` / `Admin@1234`.

---

## 2. Free Deployment Guide (Supabase + Render + Vercel + UptimeRobot)

### Step A: Database on Supabase (Free)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** -> paste the entire contents of `backend/schema.sql` -> click **Run**.
3. Go to **Project Settings -> Database -> Connection string (URI)** and copy the Postgres URI (replace `[YOUR-PASSWORD]` with your DB password).
4. Run the seed script once from your local machine pointing at Supabase:
   ```bash
   DATABASE_URL="postgresql://postgres:YOUR_PASS@db.YOUR_REF.supabase.co:5432/postgres" npm run seed
   ```

### Step B: Backend on Render (Free)
1. Push this repository to GitHub.
2. Go to [render.com](https://render.com) -> **New + -> Web Service** -> connect your repo.
3. Configure:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: `Free`
4. Add Environment Variables:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = *(your Supabase Postgres URI)*
   - `JWT_SECRET` = *(long random string)*
   - `FRONTEND_URL` = `https://your-app.vercel.app` *(update after Step D)*
   - `VERIFY_TOKEN` = `auhiro_meta_verify_token` *(or your custom token)*
   - `APP_SECRET` = *(from Meta App Settings -> Basic)*
   - `PAGE_ACCESS_TOKEN` = *(from Meta Graph API)*
   - `WHATSAPP_TOKEN` = *(from Meta WhatsApp Cloud API)*
   - `WHATSAPP_PHONE_ID` = *(from Meta WhatsApp Cloud API)*
5. Deploy and copy your Render URL: `https://auhiro-crm-api.onrender.com`.

### Step C: Keep Render Awake with UptimeRobot (Free)
Render's free tier spins down after 15 minutes of inactivity.
1. Create a free account at [uptimerobot.com](https://uptimerobot.com).
2. Click **Add New Monitor**:
   - **Monitor Type**: `HTTP(s)`
   - **Friendly Name**: `AUHIRO CRM Keep-Alive`
   - **URL**: `https://auhiro-crm-api.onrender.com/api/health`
   - **Monitoring Interval**: `5 minutes`
3. Save. This keeps your webhook endpoint warm 24/7.

### Step D: Frontend on Vercel (Free)
1. Go to [vercel.com](https://vercel.com) -> **Add New Project** -> import your GitHub repo.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variable:
   - `VITE_API_URL` = `https://auhiro-crm-api.onrender.com`
4. Click **Deploy**.
5. Copy your Vercel URL (e.g. `https://auhiro-crm.vercel.app`) and set `FRONTEND_URL` in Render to that exact URL so CORS allows requests.

---

## 3. Meta Webhooks & WhatsApp Setup Guide

1. **Create a Meta App**:
   - Go to [developers.facebook.com](https://developers.facebook.com) -> **My Apps -> Create App**.
   - Choose **Business** type and link your AUHIRO Motors Business Portfolio.
   - Copy **App Secret** from **App Settings -> Basic** into `APP_SECRET` on Render.

2. **Configure Lead Ads Webhook (`leadgen`)**:
   - In your Meta App dashboard, click **Add Product -> Webhooks**.
   - Select **Page** from the dropdown -> click **Subscribe to this object**.
   - **Callback URL**: `https://auhiro-crm-api.onrender.com/webhook/meta`
   - **Verify Token**: the exact `VERIFY_TOKEN` set in Render.
   - Click **Verify and Save**.
   - Find the **`leadgen`** field and click **Subscribe**.

3. **Page Access Token & Page Subscription**:
   - Open **Graph API Explorer**, select your App and your AUHIRO Motors Facebook Page, and request permissions: `leads_retrieval`, `pages_manage_metadata`, `pages_read_engagement`, `pages_show_list`.
   - Generate a long-lived Page Access Token and save it as `PAGE_ACCESS_TOKEN` in Render.
   - Subscribe your Page to the App:
     ```bash
     curl -X POST "https://graph.facebook.com/v21.0/YOUR_PAGE_ID/subscribed_apps?subscribed_fields=leadgen&access_token=YOUR_PAGE_ACCESS_TOKEN"
     ```

4. **Set Up WhatsApp Cloud API (Free Test Number)**:
   - In your Meta App, click **Add Product -> WhatsApp -> Set up**.
   - Under **API Setup**, copy the **Phone number ID** (`WHATSAPP_PHONE_ID`) and **Temporary access token** (`WHATSAPP_TOKEN`) — or create a System User token in Business Settings for permanent use.
   - Go to **WhatsApp -> Configuration -> Webhook**:
     - **Callback URL**: `https://auhiro-crm-api.onrender.com/webhook/meta`
     - **Verify Token**: your `VERIFY_TOKEN`
     - Click **Verify and Save**, then subscribe to **`messages`**.

5. **Test with Meta's Lead Ads Testing Tool**:
   - Open [developers.facebook.com/tools/lead-ads-testing/](https://developers.facebook.com/tools/lead-ads-testing/).
   - Select your **Page** and **Form** -> click **Create Lead**.
   - Within 10 seconds, the new lead will appear on the AUHIRO CRM Leads page (and the raw payload will be logged in `webhook_logs`).

---

## 4. Local Webhook Simulation (Before Meta Approval)

### Option A: Postman Collection
Import `backend/tests/auhiro-crm.postman_collection.json` into Postman. Set `appSecret` and `verifyToken` in the collection variables; the pre-request script automatically signs payloads with `X-Hub-Signature-256`.

### Option B: `curl` with Node HMAC Signature
Verify the `GET /webhook/meta` challenge:
```bash
curl "http://localhost:5000/webhook/meta?hub.mode=subscribe&hub.verify_token=auhiro_meta_verify_token&hub.challenge=123456"
```

Simulate a Click-to-WhatsApp message (`POST /webhook/meta`):
```bash
BODY='{"object":"whatsapp_business_account","entry":[{"id":"WABA_1","changes":[{"field":"messages","value":{"contacts":[{"profile":{"name":"Test Driver"},"wa_id":"919900112233"}],"messages":[{"from":"919900112233","type":"text","text":{"body":"Interested in AUHIRO Volt-E test drive"}}]}}]}]}'
SIG="sha256=$(node -e "const c=require('crypto');console.log(c.createHmac('sha256',process.env.APP_SECRET||'').update(process.argv[1]).digest('hex'))" "$BODY")"

curl -X POST http://localhost:5000/webhook/meta \
  -H "Content-Type: application/json" \
  -H "X-Hub-Signature-256: $SIG" \
  -d "$BODY"
```
