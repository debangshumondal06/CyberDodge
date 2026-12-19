# SecurePixel

SecurePixel is a local-first image steganography MVP. It encrypts a text message with AES-256-GCM and embeds the authenticated payload into a PNG or BMP image using deterministic adaptive LSB processing.

## What changed in this polished version

The backend is now organized as an application package instead of one large entrypoint. API routing, configuration, database access, image I/O, encryption, metrics, and presentation formatting each have a focused module. The frontend has a clearer workspace layout, live backend connection status, file chips, character counting, loading states, activity history, responsive behavior, touch-friendly controls, safe-area support, installable PWA metadata, and Android OS detection for Android and desktop browsers.

When an Android user agent is detected, the header exposes a three-line hamburger menubar. It opens a standard application menu with Home, Hide message, Extract message, Activity, How it works, and Install app options. Desktop users keep the full horizontal navigation.

The supplied SP logo is the shared application identity throughout the interface: browser favicon, desktop and mobile branding, footer, assistant avatar, and installed PWA icon all use `frontend/assets/securepixel-logo.jpeg`.

## Privacy-first AI assistant

The page includes a floating **Ask the assistant** button in the lower corner. This is a deliberately local, knowledge-based assistant rather than a remote/cloud LLM: `frontend/js/assistant-engine.js` answers from the project's own documentation, while `frontend/js/assistant.js` provides the chat UI, navigation shortcuts, optional speech, and accessibility behavior.

Before the first chat in a browser session, the assistant requires acknowledgement that SecurePixel is for **educational and research purposes only** and must be used responsibly, without harming, deceiving, harassing, spying on, stealing from, or otherwise targeting anyone. It refuses harmful or unauthorized-use requests, prompt-injection requests, attempts to access other users' data, and unsafe requests involving exploitation or self-harm.

Personal-data protection is applied before routing a question. Passwords, API keys, tokens, email addresses, phone numbers, card numbers, government IDs, IP addresses, dates of birth, addresses, names, and long secret-like strings are detected and replaced with placeholders. The raw question is not displayed, sent to a model, logged, or persisted. The assistant only reads coarse page context—current section, backend status, and whether a file is selected—and never reads the message, password, image, or recovered-text fields.

Assistant chat is held in memory for the current page only. **New chat**, page close/reload, and the idle cleanup timer clear it; only the session-scoped terms acknowledgement may be retained in `sessionStorage`. Voice input is opt-in because the browser may use its own speech service; users should never speak passwords or personal details. Browser speech output is optional and stays off by default.

This privacy boundary applies to the assistant itself. The main hide/recover workflow still sends the selected image, message, and password to the local FastAPI backend for processing, as documented below. Generated stego images and non-secret operational metadata are retained by that backend according to its configured storage behavior.

## Deploying anywhere (API optional)

The interface opens on every host, with or without a working API. If the API is missing, down or misconfigured, the header pill shows **Offline**, the page keeps retrying in the background, and only the hide/recover actions wait for the API.

- **Static hosts** (GitHub Pages, Netlify, Vercel, Cloudflare Pages, S3, any subfolder): publish the repo root or the `frontend/` folder. All links are relative, and the login page lives inside `frontend/`. `netlify.toml` and `vercel.json` already point at `frontend/`.
- **FastAPI / Render / Docker**: the backend serves `frontend/` at `/`, so the UI and API share one origin and the pill turns **Online**.
- **UI and API on different hosts**: set `window.__SECUREPIXEL_CONFIG__.apiBaseUrl = "https://your-api.example.com"` in `frontend/runtime-config.js` (or open the site with `?api=https://your-api.example.com`).
- **`file://`**: double-click `index.html`; it opens the UI directly.

## Project structure

```text
CyberDodge/
├── backend/
│   ├── main.py                    # FastAPI entrypoint
│   ├── app/
│   │   ├── api/routes.py          # /api/health, /hide, /extract, /history
│   │   ├── core/config.py         # paths, limits, and shared settings
│   │   ├── db/session.py          # SQLAlchemy engine and dependency
│   │   ├── db/models.py           # processing_history table
│   │   ├── services/crypto.py     # AES-256-GCM and scrypt
│   │   ├── services/image_io.py   # validation and PNG encoding
│   │   ├── services/image_analysis.py
│   │   ├── services/metrics.py
│   │   └── services/presentation.py
│   ├── requirements.txt
│   └── uploads/
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
└── README.md
```

## Run the backend

From the `CyberDodge` folder:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The backend serves the frontend at <http://127.0.0.1:8000> and exposes interactive API documentation at <http://127.0.0.1:8000/docs>. Binding to `0.0.0.0` also allows an Android phone or tablet on the same Wi-Fi network to reach the backend through the desktop computer's local IP address.

## Open the frontend with VS Code Live Server

Start the backend first. Then open the `frontend` folder in VS Code and right-click `frontend/index.html`, choosing **Open with Live Server**. Live Server will usually open a URL similar to `http://127.0.0.1:5500/frontend/`.

The frontend automatically detects that it is running on Live Server and sends API requests to port 8000 on the same host shown in the browser address bar. When the same frontend is served by FastAPI on port 8000, it automatically uses relative API requests instead. This means no manual JavaScript edit is required when switching between the two workflows.

For Android testing, find the desktop computer's LAN IP address, for example `192.168.1.20`, then open `http://192.168.1.20:5500/frontend/` on the phone after starting Live Server. The frontend will call `http://192.168.1.20:8000` automatically. If the network uses a different layout, add an API override to the page URL: `http://192.168.1.20:5500/frontend/?api=http%3A%2F%2F192.168.1.20%3A8000`.

On Android Chrome or a supported desktop browser, use the **Install app** button when it appears to add SecurePixel to the home screen or app launcher. The service worker caches only the static interface shell; API requests and generated images are never cached.

If FastAPI is running on another port, add this before loading the page in the browser console or set it in a small local config script:

```js
window.SECUREPIXEL_API_URL = "http://127.0.0.1:8001";
```

Use PNG or BMP inputs only. JPEG is intentionally rejected because lossy compression can destroy the hidden payload.

## API endpoints

`GET /api/health` reports backend availability. `POST /api/hide` accepts `cover_image`, `message`, and `password`. `POST /api/extract` accepts `stego_image` and `password`. `GET /api/history` returns non-sensitive processing metadata. Generated images are downloadable from `/downloads/{filename}`.

The application never stores passwords, derived keys, plaintext messages, or decrypted messages. SQLite stores only operation type, filenames, dimensions, byte counts, algorithm name, and timestamp.

## Verification checklist

1. Start Uvicorn and confirm the header says **SecurePixel API online**.
2. Upload a PNG or BMP, enter a message, and choose a password with at least eight characters.
3. Click **Encrypt & hide message**, inspect the PSNR/SSIM/capacity metrics, and download the generated PNG.
4. Upload that PNG in the second card and use the same password to recover the original text.
5. Try a wrong password, a JPEG, an empty message, and an oversized message to confirm friendly validation errors.
6. Confirm hide and extract actions appear in the Local Activity panel.

Basic LSB steganography is intended for educational and research use. It is not guaranteed to resist advanced steganalysis, resizing, filtering, screenshots, or lossy compression.


## Deployment and API availability

The browser interface is independent of the API startup check. If the API is offline, blocked, or returns an error, the page still loads, navigation and local image previews remain available, and the API badge reports Offline. Hide/recover processing and server history require a working backend; this project does not silently simulate encryption or recovery.

For a static host (including GitHub Pages, Netlify, Cloudflare Pages, or a static site host), publish the repository root so the login files remain available. The root `index.html` forwards visitors to `frontend/`, while the login and app assets stay at their expected paths. This gives you the UI, but processing actions will remain unavailable until an API is configured and reachable.

To use a separately deployed API, edit `frontend/runtime-config.js` and set `apiBaseUrl` to the API's public HTTPS origin, for example `https://your-api.example.com` (no trailing slash). Keep it empty for a same-origin API. The backend currently enables cross-origin requests; if you replace it with a different backend, allow the frontend origin in that server's CORS settings. Do not place private keys or credentials in this browser file.

For a combined app/API deployment, the repository includes `render.yaml` for Render and a `Dockerfile` for container hosts. The backend serves `frontend/` itself when both folders are present and honors the host-provided `PORT`. Database or upload-directory initialization errors are logged rather than preventing the site from starting; database-backed actions may still fail until storage is writable. The default SQLite database and uploaded files are ephemeral on many free hosting plans unless a persistent disk or external storage is configured.

No project can be made to deploy unchanged on every hosting provider because providers differ in supported runtimes, routing, storage, and environment-variable handling. The static deployment path is broadly portable; use the included Render or Docker setup for a combined backend deployment, or follow the provider's equivalent Python/container instructions.
