# Repository Guidelines

## Project structure

Fold is a Flask student workspace with browser-based file tools. Edit routes, session handling, and Supabase authentication in `app.py`. The account page and workspace account link use Jinja templates in `templates/`.

Edit the workspace directly in `dist/index.html`, `dist/style.css`, and `dist/app.js`. These are source files served without a frontend build step. The bundled jsPDF and fflate libraries live in `dist/vendor/`. File processing happens in the browser. Preserve the separate IndexedDB libraries for guests and signed-in users.

## Local development

Run these commands from the repository root in an activated Python virtual environment:

- `python -m pip install -r requirements.txt` installs Flask and the server dependencies.
- `python -m flask --app app:app run` starts the full application. First set `APP_ORIGIN=http://localhost:5000`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `FLASK_SECRET_KEY` as described in [AUTH.md](AUTH.md).
- `python -m http.server 8000 --directory dist` serves the standalone file tools for frontend work. Use Flask to test account changes.

Keep credentials in environment settings. Use a stable Flask secret so existing session cookies remain valid across restarts.

## Coding conventions

Use four-space indentation and `snake_case` in Python. Use two-space indentation and `camelCase` for JavaScript functions. Follow existing CSS class names such as `account-chip`. The repository has no configured formatter or linter. For this CS50 project, cite AI assistance in comments alongside the code it helped produce.

## Verification

Run `node --check dist/app.js` and `python -m py_compile app.py` for syntax checks. There is no committed test suite or coverage threshold. For file-tool changes, open an exported PDF or extract the ZIP and check page order or folder paths. For account changes, exercise sign-in, verification, and sign-out, then confirm the guest library reappears. Check layout changes at phone and desktop widths.

## Commits and pull requests

Use short, imperative commit subjects, following examples such as “Add Supabase authentication and Flask session cookies.” In a pull request, explain the user-visible change, list the checks performed, and link a related issue when applicable. Include screenshots for layout changes using sample account data.

Please whatever you can do yourself please do it.
