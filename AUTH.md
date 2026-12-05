# Run Fold with Flask and Supabase

Flask serves the workspace and the account screens together. The existing static Sites deployment serves the file tools. To enable login, deploy this checkout to a Python WSGI host and serve the workspace from that origin.

1. Install dependencies with `python -m pip install -r requirements.txt`.
2. Set `SUPABASE_URL` to your project's HTTPS URL and `SUPABASE_PUBLISHABLE_KEY` to its publishable key. Set `FLASK_SECRET_KEY` to a persistent secret generated with `python -c "import secrets; print(secrets.token_hex(32))"`. Use the host's environment settings.
3. Set `APP_ORIGIN` to your HTTPS application origin. For local development use `http://localhost:5000`. In Supabase Authentication → URL Configuration, allow the exact URL `APP_ORIGIN/auth/callback`, substituting the actual origin.
4. In Supabase Authentication, enable email sign-in and allow new users if students can register. Edit the Magic Link email template to display the code using `{{ .Token }}`. Configure a mail sender for delivery to student addresses.
5. Enable Google in Supabase Auth Providers. In Google Cloud create a Web application OAuth client, add the Supabase callback URL shown on the provider configuration screen as an authorized redirect URI, then enter its client ID and secret in Supabase.
6. Start locally with `flask --app app:app run`, or in production with `gunicorn 'app:app' --bind "0.0.0.0:${PORT:-8000}"`. Open the Flask origin and choose **Sign in**.

Sessions use a signed, HTTP-only cookie with a one-hour lifetime and SameSite=Lax. HTTPS deployments use a Secure host-only cookie. Sign out clears the cookie. The original guest library and each account's library remain separate in IndexedDB on the current browser and origin. Local storage provides organization, not encryption or cross-device syncing.
