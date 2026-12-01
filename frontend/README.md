# County ICT Hub frontend (PWA)

Next.js 15 installable PWA for visitor check-in, check-out, registration and workstation selection. Branded for M@EVE Technologies.

## What changed in this refactor
- **Fixed** `app/api/hub/route.ts`: signature is now base64 (the Apps Script backend verifies base64, hex always failed); action allow-list, 8 KB body limit, safe handling of non-JSON upstream replies.
- **Fixed** field names to match the backend (`full_name`, `phone_number`, ...) and read the `{ ok, data }` envelope.
- Purposes and the 50 workstations now come from the backend `bootstrap` action instead of being hardcoded.
- Full flows: PIN check-in with workstation grid, PIN check-out, SMS OTP self-registration (PIN shown once), session-expiry handling, kiosk auto-reset.
- PWA: `public/manifest.webmanifest`, `public/sw.js` (static assets + offline page; `/api/*` is never cached), icons generated from the M@EVE logo.
- Rebranded to the logo palette (lime, green, cyan, blue) with Lexend + Figtree.

## Not included yet
Staff/admin dashboard UI (backend actions `adminLogin`, `adminDashboard`, `attendanceList`, `visitorList`, `setWorkstationStatus` already exist and are allow-listed in the proxy). Registration needs the SMS webhook configured in Apps Script; PIN check-in works without it.

## Run
Node 20.9+: `npm install && npm run dev`. The service worker only registers in production builds (`npm run build && npm start`).
Env vars (Vercel): `APPS_SCRIPT_URL`, `APPS_SCRIPT_API_SECRET`.

## Security
Never commit secrets or visitor data. Add rate limiting at the proxy before public launch (6-digit PINs are low entropy).
