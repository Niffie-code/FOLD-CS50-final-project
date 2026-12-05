# FOLD - CS50 final project
#### Video Demo:  <https://youtu.be/wjuJxroYXHs>

Fold is a student workspace for organizing classwork and preparing files for submission. It grew out of a familiar frustration: finishing an assignment, then switching between sites to combine photos, reduce a file's size, and package everything for a course portal. Students can open Fold as guests and use all three file tools immediately. [Open Fold](https://fold-alpha-sage.vercel.app/)

## A typical assignment

Suppose a physics practical produces two worksheet photos and a small folder of analysis code. Open the workspace, select **Add classwork**, enter Physics as the class, and save the photos as a class activity. Search for Physics later to find them again. Choosing **Use in tool** opens a saved file directly. The result can be downloaded or saved back to classwork.

**Photos to PDF** combines images into an ordered document. Move the observations page above the results, enter the portal's size limit in megabytes, and create the PDF. Fold measures the actual output. When necessary, it retries with smaller image dimensions and lower JPEG quality. It reports whether the result fits, including when the smallest attempted output still exceeds the target.

**Compress file** offers JPEG conversion for images and lossless gzip for general files. The result shows the original and output sizes so the student can decide which file to keep. **Create ZIP** packages selected files or a folder while preserving relative paths. This matters for assignments where a program expects its data in a particular subdirectory.

## How it works

Flask serves the landing page, workspace, and account screens. Supabase handles Google sign-in and email codes. After authentication, Flask establishes a signed, HTTP-only session cookie. JavaScript processes file contents in the browser. IndexedDB keeps a guest library and separate libraries keyed by account on the current device. Signing in provides account-specific organization. Moving to a different browser or clearing site data affects access to saved work, so download a copy of important submissions.

## Run locally

Create and activate a Python virtual environment, then install the server dependencies:

```sh
python -m pip install -r requirements.txt
```

Set `APP_ORIGIN`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `FLASK_SECRET_KEY` in your environment and run `python -m flask --app app:app run`. Use `http://localhost:5000` for local authentication. The exact Google callback, email template, and deployment instructions are in [AUTH.md](AUTH.md).

For a quick local trial of the browser tools, run `python -m http.server 8000 --directory dist` and open `http://localhost:8000`.

## Source map

- `app.py` defines Flask routes, handles sign-in and sign-out, protects form submissions, and serves the workspace.
- `templates/landing.html` introduces the tools. `account.html` handles sign-in, verification, and profile views. `account_link.html` renders the workspace account control.
- `dist/index.html` defines the workspace. `dist/app.js` handles file selection, storage, processing, and downloads. `dist/style.css` styles the workspace and account screens, while `dist/landing.css` styles the landing page.
- `dist/vendor/` contains jsPDF, fflate, and the Phosphor icon sprite. Bundling these assets allows local file processing without a frontend build step.
- `requirements.txt` lists Python dependencies, and `vercel.json` configures Flask deployment.

Fold was developed as a CS50x final project with AI assistance from OpenAI chatGPT.
