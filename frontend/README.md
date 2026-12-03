# County ICT Hub frontend (PWA)

Next.js 15 installable PWA for visitor check-in, check-out, registration and workstation selection. Branded for M@EVE Technologies.

## What changed in this refactor
- **Fixed** `app/api/hub/route.ts`: signature is now base64 (the Apps Script backend verifies base64, hex always failed); action allow-list, 8 KB body limit, safe handling of non-JSON upstream replies.
- **Fixed** field names to match the backend (`full_name`, `phone_number`, ...) and read the `{ ok, data }` envelope.
- Purposes and the 50 workstations now come from the backend `bootstrap` action instead of being hardcoded.
- Full flows: PIN check-in with workstation grid, PIN check-out, Email OTP self-registration (PIN shown once), session-expiry handling, kiosk auto-reset.
- PWA: `public/manifest.webmanifest`, `public/sw.js` (static assets + offline page; `/api/*` is never cached), icons generated from the M@EVE logo.
- Rebranded to the logo palette (lime, green, cyan, blue) with Lexend + Figtree.

## v1.4 additions (needs backend v1.4.0)
- **One-tap check-in/out:** link a phone once on `/phone` (email code). Then scanning the QR on the hub screen opens `/tap`, which checks you in (lowest free computer, same purpose as last visit); scanning again checks you out. A refresh never toggles the visit.
- **`/display`:** open this on a screen at the entrance and enter the display key once (ICT Hub Setup > Generate hub display key). It shows a QR that refreshes automatically, which is what proves a visitor is at the hub.
- `/tap` has an "Unlink this phone" button. `/qr` is still a printable poster for the manual phone page.

## v1.3 additions (needs backend v1.3.0)
- **ID number for adults:** registration asks for age group; adults must enter a national ID (7-8 digits), under-18s skip it. Staff registration also accepts passport/alien ID. The staff Visitors tab shows ID numbers (masked for attendants).

## v1.2 additions (needs backend v1.2.0)
- **Fixed:** PIN/email fields lost focus after every character (inputs were defined inside the page component).
- **QR check-in:** `/phone` is the phone version (email code, then check in or out; session resumes for up to 6 hours). The kiosk home shows a QR code to it, and `/qr` is a printable poster for the entrance. The PIN stays as the fallback for people without a phone.
- **No double check-in:** a signed-in visitor sees "You're already checked in at PC-xx" with a Check out button; the server also refuses a second check-in.
- **Credential safety:** PIN guessing is throttled, staff can **Reset PIN** (old one dies instantly) or **Suspend** a visitor in the console, suspended visitors cannot check in, and email sign-in needs access to the visitor's own inbox.
- Run `npm install` again: new dependency `qrcode`.

## v1.1 additions
- **Email verification** replaces SMS. Phone number is optional.
- **Staff sign in** button in the header of the visitor screen (also `/admin`).
- **Staff console at `/admin`:** sign in, live stats, who is present (with staff check-out), staff-assisted registration (shows the PIN once), recent visits, visitor search. Session lives in `sessionStorage` and is cleared on sign-out or expiry.
- **Kiosk idle reset:** any screen other than home returns to home after 90 seconds without touch or typing.
- Proxy now adds an opaque client key so the backend can throttle PIN guessing (needs backend v1.1.0; deploy the backend first).
- Shared API helper in `lib/api.ts`.

## Not included yet
Workstation maintenance toggles in the console (backend action `setWorkstationStatus` is ready), CSV export, and a self-service PIN reset.

Self-registration sends the verification code by email through the Apps Script account (see backend README for quotas); PIN check-in and staff-assisted registration work without it.

## Run
Node 20.9+: `npm install && npm run dev`. The service worker only registers in production builds (`npm run build && npm start`).
Env vars (Vercel): `APPS_SCRIPT_URL`, `APPS_SCRIPT_API_SECRET`.

## Security
Never commit secrets or visitor data. Add rate limiting at the proxy before public launch (6-digit PINs are low entropy).
