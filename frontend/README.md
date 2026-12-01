# County ICT Hub frontend starter

This is the Next.js frontend starter for the County ICT Hub visitor attendance system.

## Included
- Responsive visitor home page
- New visitor registration form
- Returning visitor PIN form
- Phone/QR information screen
- Server-side API proxy at `app/api/hub/route.ts`

## Important status
This is a starter frontend, not a finished production system. The backend integration requires the Google Apps Script project to be initialized and deployed, and the Vercel environment variables to be configured. The SMS OTP provider, QR workflow, workstation selection, check-out flow and staff dashboard still need to be completed and tested before public use.

## Add to GitHub using the website
1. Open your `county-ict-hub` repository on GitHub.
2. Select **Add file > Upload files**.
3. Extract this ZIP on your computer.
4. Upload the contents of the `county-ict-hub-frontend` folder (not the folder itself) into the repository root.
5. Commit the upload to the `main` branch.

## Deploy on Vercel
1. In Vercel, import the `county-ict-hub` GitHub repository.
2. Framework preset: **Next.js**.
3. Root directory: `./`.
4. Keep the default build and output settings.
5. Add environment variables after the Apps Script web app is deployed:
   - `APPS_SCRIPT_URL`
   - `APPS_SCRIPT_API_SECRET`
6. Deploy.

## Run locally (optional)
Requires Node.js 20.9 or newer:
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Security
Never commit secrets, visitor data, real PINs, or production spreadsheets to GitHub. Put backend secrets only in Vercel Environment Variables. Add server-side rate limiting and complete security testing before launch.
