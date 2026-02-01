# Debugging Authentication

## Issue: "I received a Magic Link, not a Code"

By default, Supabase sends a "Magic Link" for new signups. However, the app is designed to accept a **6-digit Code**.

### Solution 1: Configure Supabase to Send Codes (Recommended)

To make the app work with the "Enter Code" screen, you need to change the email template in Supabase.

1.  Go to **Authentication** -> **E-mail Templates**.
2.  Click on **Confirm signup** (and also **Magic Link**).
3.  Change the **Message Body** to use `{{ .Token }}` instead of the link.
    *   **Old**: `Confirm your email: {{ .ConfirmationURL }}`
    *   **New**: `Your login code is: {{ .Token }}`
4.  Click **Save**.
5.  Now, when you try to login in the app, you will receive a 6-digit code to enter.

### Solution 2: Fix the Magic Link Redirect

If you prefer using the link, it might be failing because the **Redirect URL** is not configured.

1.  Go to **Authentication** -> **URL Configuration**.
2.  Look at **Redirect URLs**.
3.  **Add your App URL**:
    *   If testing locally: `http://localhost:5173`
    *   If deployed (Vercel): `https://your-app-name.vercel.app` (The URL where your app is running).
4.  **Save**.
5.  Send the email again. The link should now properly log you in.

---

## Issue: "Twilio Message Service SID is required"

(See previous sections for switching to Supabase provider)
