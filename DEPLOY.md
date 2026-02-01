# Deploying MoneyFlow to the Internet

To let your friends use the app, you need to deploy both the **Backend** (Server) and the **Frontend** (Client). We will use **Render** for the backend and **Vercel** for the frontend.

## Prerequisites

1.  **GitHub Account**: Ensure this project is pushed to a GitHub repository.
2.  **Render Account**: Sign up at [render.com](https://render.com).
3.  **Vercel Account**: Sign up at [vercel.com](https://vercel.com).
4.  **Supabase Credentials**: Have your Supabase URL and Key ready (from `.env.local` or Supabase Dashboard).

---

## Step 1: Deploy Backend (Render)

1.  Log in to **Render** and click **New +** -> **Web Service**.
2.  Connect your GitHub repository.
3.  **Configuration**:
    *   **Root Directory**: `server`
    *   **Name**: `moneyflow-server` (or similar)
    *   **Runtime**: `Node`
    *   **Build Command**: `npm install`
    *   **Start Command**: `node index.js`
4.  **Environment Variables** (Scroll down to "Environment Variables"):
    *   Add `SUPABASE_URL`: (Paste your value from `.env.local`)
    *   Add `SUPABASE_KEY`: (Paste your value from `.env.local`)
5.  Click **Create Web Service**.
6.  Wait for the deployment to finish. Copy the **URL** (e.g., `https://moneyflow-server.onrender.com`). *You will need this for Step 2.*

---

## Step 2: Deploy Frontend (Vercel)

1.  Log in to **Vercel** and click **Add New...** -> **Project**.
2.  Import your GitHub repository.
3.  **Configuration**:
    *   **Framework Preset**: Vite (should be auto-detected).
    *   **Root Directory**: `./` (default).
4.  **Environment Variables**:
    *   Add `VITE_API_BASE_URL`: **IMPORTANT** - Set this to your Render Backend URL from Step 1 (e.g., `https://moneyflow-server.onrender.com`). *Note: Do not add a trailing slash.*
    *   Add `VITE_SUPABASE_URL`: (Paste from `.env.local`)
    *   Add `VITE_SUPABASE_ANON_KEY`: (Paste from `.env.local`)
    *   Add `VITE_SUPABASE_KEY`: (Paste from `.env.local` - same as ANON KEY usually for frontend)
5.  Click **Deploy**.

---

## Step 3: Verify

Once Vercel finishes:
1.  Click on the provided domain (e.g., `moneyflow-calculator.vercel.app`).
2.  Try logging in and using the app.
3.  Share the URL with your friend!

## Troubleshooting

-   **Backend Errors**: Check the "Logs" tab in Render.
-   **Frontend Errors**: Open the browser console (F12) to see if there are connection errors to the backend.
