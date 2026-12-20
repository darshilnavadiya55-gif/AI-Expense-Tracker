# Render and MongoDB Atlas

The deployment uses one Docker service for React and FastAPI. The browser calls /api on the same origin. Render generates a separate JWT secret. No local .env or receipt files belong in the image.

## Before publishing

1. Revoke any exposed Gemini key and rotate any database credentials previously published. Review Git history before sharing. Removing a value from the working tree leaves old commits intact.
2. Create a dedicated Atlas database user with readWrite on expense_tracker. Use the Atlas connection URI with the database name /expense_tracker and a URL-encoded password. Restrict Atlas network access to the outbound addresses for the Render service region.
3. When ready to share the code, publish the reviewed files to a connected Git branch. Create a Render Blueprint from render.yaml on that branch. The configuration requests a free service for testing. Confirm capacity and availability before allowing real users.
4. Enter MONGODB_URL in Render. Keep GEMINI_API_KEY unset unless you intend to send receipt text and expense details to Gemini and have informed users. Never put secrets in frontend variables.
5. Verify /healthz returns 200, reload /dashboard directly, and test registration, login, expense creation, receipt preview, confirmation, export and deletion with disposable data. Verify a second account cannot see the first account’s expenses. Confirm data survives a restart.

## Local verification from PowerShell

Run npm ci, npm run lint and npm run build in frontend. In backend use a Python 3.13 virtual environment, install requirements.txt and httpx, then run python -m unittest test_release. Tests replace database access and the successful OCR read. For real local scans install Tesseract with English data on PATH. The Docker image includes it.

From the repository root with Docker running and a dedicated test database configured in backend/.env, run

    docker build -t expense-tracker .
    docker run --rm --env-file backend/.env -p 127.0.0.1:8000:8000 expense-tracker

Use http://localhost:8000. Startup creates database indexes. Generate a unique JWT_SECRET_KEY with python -c "import secrets; print(secrets.token_hex(32))" for fresh installations.

## Security settings

Keep COOKIE_SECURE=true on HTTPS hosts. The Render blueprint sets it explicitly. The default is false for local HTTP. Browser requests send X-Expense-Client: browser and an HttpOnly, SameSite=Strict session cookie under /api. The expense_active cookie is only a UI hint. The server checks authentication independently. Other API clients can continue using bearer tokens. Deploy the frontend and backend together. Older tokens expire on this upgrade and users must log in again.

New passwords require 15 characters and at most 72 UTF-8 bytes. Email and password changes need current_password and invalidate prior tokens. Browser logout clears the session cookie. Already issued bearer tokens remain valid until expiry or credential change.

Per worker and client address, each minute allows 6 registrations, 12 logins, 12 profile writes, 12 scans, 10 exports and 10 budget predictions, counted separately. Check that the production reverse proxy passes distinct client addresses through trusted infrastructure. Never trust arbitrary forwarded headers. Use a shared limiter before scaling beyond one worker. API write requests allow 64 KiB, or 5 MiB plus 64 KiB for receipt multipart overhead. The receipt file limit remains 5 MiB.

Run python run_local.py --check from backend for isolated integration tests on Windows with MongoDB installed. The checks use a temporary database and disable Gemini.

## Remaining launch checks

Validate real OCR memory usage, verify client addresses and rate limits behind the deployment proxy, test backup restoration, and configure monitoring. The dashboard chat uses local rules. Budget, currency, avatar and theme are stored per account. Currency changes only affect formatting. Scans accept PNG/JPEG only and save an expense only after confirmation. Original images are not archived.
