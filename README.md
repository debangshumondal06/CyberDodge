# SecurePixel (`CV-P03-021`)

SecurePixel is a local-first image steganography prototype built by **Team CyberDodge**. It encrypts a text message with **AES-256-GCM** (using a per-payload `scrypt`-derived key) and embeds the authenticated payload into a lossless **PNG** or **BMP** image using a deterministic coordinate-hashed adaptive LSB schedule (`adaptive-lsb-v1`).

> **Scope & disclaimer:** SecurePixel is intended for **educational and research purposes**. Basic LSB steganography is not guaranteed to resist advanced steganalysis, resizing, filtering, screenshots, or lossy re-compression (JPEG is intentionally rejected).

---

## Application Flow

1. **Brand intro (`frontend/login.html`)** — Plays `frontend/assets/video/intro.mp4` with fade-in and two-stage obsidian fade-out into the authentication screen (with a single-click start gate only if a browser blocks unmuted autoplay).
2. **Authentication console (`frontend/login.html`, `login.css`, `login.js`)** — Supports **Existing Member** sign-in and **New Member** registration (auto-issued `SP-XXXXX` Member IDs, auto-login after signup). Credentials are stored as per-member salted `scrypt` hashes in the shared FastAPI SQLite `members` table (`/api/auth/*`) so accounts work across laptops and mobile devices, with a local `IndexedDB`/`localStorage` offline fallback and automatic migration when signing in while online.
3. **Main workspace (`frontend/index.html`)** — Contains 6 sections (`#home`, `#how-it-works`, `#hide`, `#recover`, `#results`, `#project`), a live dual **UTC + automatic local country clock**, live API health status pill, and a local-only privacy-first assistant (`assistant-engine.js` / `assistant.js`).

> **Note:** Opening `frontend/index.html` directly (or via `index.html` redirect) opens the full interface even without the backend running; processing (`Hide` / `Recover`), history, and cross-device auth require the FastAPI API.

---

## Project Folder & File Sequence

```text
CyberDodge/
├── .github/
│   └── workflows/
│       └── auto-merge-feature.yml        # Auto-merges feature/api-frontend-integration into main
├── backend/
│   ├── main.py                           # FastAPI app entrypoint, CORS, lifespan init, static mount
│   ├── requirements.txt                  # Python dependencies (FastAPI, Uvicorn, OpenCV, NumPy, PyCryptodome, SQLAlchemy)
│   ├── securepixel.db                    # SQLite database (auto-created on startup if missing)
│   ├── uploads/                          # Generated stego PNG output directory (created on demand)
│   └── app/
│       ├── __init__.py
│       ├── README.md                     # Short backend package summary
│       ├── schemas.py                    # Pydantic request schemas (RegisterRequest, LoginRequest)
│       ├── api/
│       │   ├── __init__.py
│       │   └── routes.py                 # All /api/* routes (health, auth, hide, extract, history, downloads)
│       ├── core/
│       │   ├── __init__.py
│       │   └── config.py                 # Shared paths, limits (10 MB max, 8×8 min, .png/.bmp), API_PREFIX
│       ├── db/
│       │   ├── __init__.py
│       │   ├── models.py                 # SQLAlchemy models: ProcessingHistory, Member
│       │   └── session.py                # SQLAlchemy engine, SessionLocal, init_db(), get_db()
│       └── services/
│           ├── __init__.py
│           ├── auth.py                   # Member ID validation, random salt, scrypt hashing & verification
│           ├── crypto.py                 # AES-256-GCM encryption/decryption (scrypt key derivation)
│           ├── image_io.py               # Format/size validation, OpenCV decode & lossless PNG encode
│           ├── image_analysis.py         # Vectorized NumPy adaptive LSB engine (adaptive-lsb-v1)
│           ├── metrics.py                # Chunked low-memory MSE, PSNR, and SSIM calculations
│           └── presentation.py           # PNG base64 data URI & history JSON formatters
├── frontend/
│   ├── .nojekyll                         # Disables Jekyll processing on GitHub Pages
│   ├── README.md                         # Frontend architecture & section notes
│   ├── index.html                        # Main 6-section workspace UI
│   ├── login.html                        # Brand intro video + Existing/New Member auth console
│   ├── login.css                         # Intro overlay & auth console styles
│   ├── login.js                          # Intro controller, cross-device auth sync, offline fallback
│   ├── runtime-config.js                 # Public runtime override (window.__SECUREPIXEL_CONFIG__.apiBaseUrl)
│   ├── assets/
│   │   ├── securepixel-logo.jpeg         # Shared SP brand logo (favicon, header, login, footer, assistant)
│   │   ├── icons/
│   │   │   └── brand-mark.svg
│   │   ├── images/
│   │   │   ├── backgrounds/              # Optimized WebP section backgrounds loaded by CSS
│   │   │   │   ├── home.webp
│   │   │   │   ├── howitworks.webp
│   │   │   │   ├── hide.webp
│   │   │   │   ├── recover.webp
│   │   │   │   ├── resultandquality.webp
│   │   │   │   └── contactus.webp
│   │   │   ├── home.png                  # Original PNG fallbacks for section backgrounds
│   │   │   ├── howitworks.png
│   │   │   ├── hide.png
│   │   │   ├── recover.png
│   │   │   ├── resultandquality.png
│   │   │   ├── contactus.png
│   │   │   ├── hero-pixel-texture.svg
│   │   │   └── preview-placeholder.svg
│   │   └── video/
│   │       └── intro.mp4                 # Brand intro video played before login
│   ├── css/
│   │   ├── main.css                      # Root stylesheet entrypoint
│   │   ├── tokens.css                    # Design tokens (colors, spacing, radii, typography vars)
│   │   ├── reset.css                     # Base element reset
│   │   ├── typography.css                # Font hierarchy & scale
│   │   ├── layout.css                    # Grid, container & section layout
│   │   ├── backgrounds.css               # Per-section WebP/PNG backgrounds & scrims
│   │   ├── animations.css                # Scroll reveal & text animation rules
│   │   ├── assistant.css                 # Floating local assistant drawer styles
│   │   ├── utilities.css                 # Utility & accessibility helper classes
│   │   ├── responsive.css                # Breakpoints for tablet & mobile viewports
│   │   ├── components/
│   │   │   ├── buttons.css
│   │   │   ├── card-enhancements.css
│   │   │   ├── cards.css
│   │   │   ├── footer.css
│   │   │   ├── forms.css
│   │   │   ├── header.css
│   │   │   ├── image-comparison.css
│   │   │   ├── metric-cards.css
│   │   │   ├── navigation.css
│   │   │   ├── status-and-alerts.css
│   │   │   ├── stepper.css
│   │   │   └── upload-dropzone.css
│   │   └── sections/
│   │       ├── hero.css
│   │       ├── how-it-works.css
│   │       ├── hide-workflow.css
│   │       ├── recover-workflow.css
│   │       ├── results.css
│   │       └── contact.css
│   └── js/
│       ├── bundle.js                     # Classic (non-module) runtime bundle loaded by index.html (works on file:// & HTTP)
│       ├── app.js                        # Modular ES entrypoint (mirrors bundle.js modules)
│       ├── config.js                     # API origin resolution, timeouts, endpoints, upload constraints
│       ├── animations.js                 # Scroll reveals & word/typewriter animations
│       ├── assistant-engine.js           # Local rule-based docs assistant + PII redaction
│       ├── assistant.js                  # Floating assistant UI, shortcuts & optional speech
│       ├── components/
│       │   ├── dual-clock.js             # Live UTC + automatic local country clock
│       │   ├── file-preview.js
│       │   ├── image-comparison.js
│       │   ├── metric-panel.js
│       │   ├── navigation.js
│       │   ├── password-field.js
│       │   ├── stepper.js
│       │   ├── toast-and-dialog.js
│       │   └── upload-dropzone.js
│       ├── mocks/
│       │   └── api-fixtures.js           # Optional dev-only mock responses (disabled by default)
│       ├── services/
│       │   ├── api-client.js             # Fetch wrapper, timeouts, no-store GET cache, error normalization
│       │   ├── download-service.js       # Base64 download with /api/downloads/{filename} fallback
│       │   └── stego-service.js          # /api/health, /api/hide, /api/extract, /api/history wrappers
│       ├── state/
│       │   ├── store.js                  # Centralized client state store
│       │   └── workflow-state.js         # Step computation for hide/recover flows
│       ├── utils/
│       │   ├── accessibility.js
│       │   ├── cleanup.js
│       │   ├── formatters.js
│       │   └── validation.js
│       └── workflows/
│           ├── hide-controller.js        # Hide workflow orchestration & duplicate-submit guard
│           ├── recover-controller.js     # Recover workflow & reveal confirmation
│           └── results-controller.js     # Comparison slider, metrics & history rendering
├── .gitignore
├── .nojekyll                             # Disables Jekyll processing at repo root
├── Dockerfile                            # Container build for combined FastAPI + frontend deploy
├── index.html                            # Redirect stub → ./frontend/index.html
├── login.html                            # Redirect stub → ./frontend/login.html
├── netlify.toml                          # Static deploy config (publish = "frontend")
├── render.yaml                           # Render web service Blueprint config
├── vercel.json                           # Static deploy config (outputDirectory = "frontend")
└── README.md                             # This file
```

---

## Key File Load & Execution Sequence

- **Combined FastAPI startup (`backend/main.py`):**
  1. Loads `app.core.config` (`FRONTEND_DIR`, `UPLOAD_DIR`, `DATABASE_URL`).
  2. Runs lifespan initialization: creates `backend/uploads/` and calls `init_db()` to create `processing_history` and `members` tables in `backend/securepixel.db`.
  3. Enables CORS middleware and mounts `app.api.routes` under `/api`.
  4. Serves `frontend/` as static files at `/` (if `frontend/` is present).
- **Login & intro page (`frontend/login.html`):**
  1. Loads `login.css` → renders full-screen intro video (`assets/video/intro.mp4`) and dual-mode auth card.
  2. Loads `runtime-config.js` → sets `window.SECUREPIXEL_AUTH_CONFIG` → loads `login.js` (`defer`).
  3. `login.js` probes `GET /api/auth/members` (auto-retrying every `4s` if waking up), merges any local offline accounts, plays the intro video, and unlocks `./index.html` on sign-in or registration.
- **Main workspace (`frontend/index.html`):**
  1. Loads `css/main.css` (plus imported token/component/section stylesheets).
  2. Loads `runtime-config.js` → `js/bundle.js` (classic bundle so both `file://` and HTTP work) → `js/animations.js` → `js/assistant-engine.js` → `js/assistant.js`.
  3. Probes `GET /api/health` (`15s` timeout) to set the navbar pill **Online** / **Offline** and keeps retrying cleanly without blocking the UI.

---

## How to Start the Project

### Prerequisites

- **Python 3.11+** (Render uses `3.11.11`; `Dockerfile` uses `python:3.11-slim`).
- Dependencies listed in `backend/requirements.txt`:
  - `fastapi==0.115.6`
  - `uvicorn[standard]==0.34.0`
  - `opencv-python-headless==4.10.0.84`
  - `numpy==2.2.1`
  - `pycryptodome==3.21.0`
  - `sqlalchemy==2.0.36`
  - `python-multipart==0.0.20`
- **No API keys or `.env` secrets are required.**

### Option 1: Full App + API (Recommended — Windows PowerShell)

From the `CyberDodge` directory:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
python -m uvicorn main:app --app-dir backend --reload --host 0.0.0.0 --port 8000
```

### Option 2: Full App + API (macOS / Linux)

From the `CyberDodge` directory:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn main:app --app-dir backend --reload --host 0.0.0.0 --port 8000
```

Once running:
- Main app: <http://127.0.0.1:8000> (or <http://127.0.0.1:8000/login.html> for intro + login)
- Interactive API docs (Swagger): <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/api/health>

Binding to `--host 0.0.0.0` allows phones/tablets on the same Wi-Fi network to connect via your computer's LAN IP (for example, `http://192.168.1.20:8000`).

### Option 3: Docker

From the `CyberDodge` directory:

```bash
docker build -t securepixel .
docker run -p 8000:8000 -e PORT=8000 securepixel
```

### Option 4: VS Code Live Server (Frontend + Separate Backend)

1. Start the FastAPI backend using Option 1 or 2 (`port 8000`).
2. Right-click `frontend/login.html` or `frontend/index.html` in VS Code and choose **Open with Live Server** (typically port `5500`).
3. The frontend automatically points local/LAN hosts (`127.0.0.1`, `localhost`, `192.168.x.x`, `10.x.x.x`, `172.16–31.x.x`, `*.local`) to port `8000` on the same host.

### Option 5: Instant UI Preview (`file://`, No Backend Needed)

Double-click `frontend/login.html` or `frontend/index.html`. Because `index.html` loads `js/bundle.js` as a classic script, all 6 sections, styling, animations, local previews, and the local assistant load immediately. Hide/recover encryption, server history, and cross-device member sync require the FastAPI backend on port `8000`.

---

## Deploying to Render / Static Hosts

### Render (Combined Frontend + API — `render.yaml`)

- **Runtime:** Python (`PYTHON_VERSION=3.11.11`)
- **Build Command:** `pip install -r backend/requirements.txt`
- **Start Command:** `uvicorn main:app --app-dir backend --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/api/health`
- **Required secrets/API keys:** None

> **Free-tier persistence note:** `backend/securepixel.db` and `backend/uploads/` are ephemeral on Render's free plan and reset when the service restarts or redeploys. Add a persistent disk or external database if you need permanent accounts/history across redeploys.

### Static Hosts (GitHub Pages / Netlify / Vercel)

- `netlify.toml` publishes `frontend/`.
- `vercel.json` serves `frontend/` as `outputDirectory`.
- Root `index.html` and `login.html` redirect cleanly into `./frontend/` for GitHub Pages.
- When hosting the frontend separately from the backend, set your API origin (no trailing slash) in `frontend/runtime-config.js`:

```js
window.__SECUREPIXEL_CONFIG__ = window.__SECUREPIXEL_CONFIG__ || {};
window.__SECUREPIXEL_CONFIG__.apiBaseUrl = "https://your-api.example.com";
```

You can also override the API origin per visit using `?api=https://your-api.example.com`.

---

## API Endpoints

All routes are mounted under `/api` (`backend/app/api/routes.py`).

| Method | Endpoint | Input | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | — | Returns service status (`no-store` cache header) |
| `GET` | `/api/auth/members` | — | Lists public member IDs (`memberId`, `displayName`, timestamps; never hashes/salts; `no-store`) |
| `POST` | `/api/auth/register` | JSON `{ userId, displayName, password }` | Registers a member in SQLite `members` using salted `scrypt` (`409` on duplicate) |
| `POST` | `/api/auth/login` | JSON `{ userId, password }` | Verifies member credentials (`401` wrong password, `404` unknown ID) |
| `POST` | `/api/hide` | `multipart/form-data` (`cover_image`, `message`, `password`) | Encrypts & embeds payload in PNG/BMP (offloaded via `run_in_threadpool`); returns `{ success, filename, image_base64, metrics }` |
| `POST` | `/api/extract` | `multipart/form-data` (`stego_image`, `password`) | Extracts & decrypts hidden payload (offloaded via `run_in_threadpool`); returns `{ success, message }` |
| `GET` | `/api/history` | — | Returns up to 50 most recent metadata-only records from `processing_history` |
| `GET` | `/api/downloads/{filename}` | Path parameter | Serves a generated stego PNG from `backend/uploads/` |

### Constraints & Privacy Behavior

- **Accepted formats:** `.png` and `.bmp` only (minimum `8 × 8` px, maximum `10 MB` file size).
- **Password requirement:** Minimum `8` characters.
- **No plaintext secrets stored:** Passwords, derived keys, secret messages, and decrypted outputs are never persisted. Auth uses per-member random salt + `scrypt` with constant-time comparison; `processing_history` logs only operation type, filenames, dimensions, byte count, algorithm name, and timestamp.
- **Low-memory processing:** `image_analysis.py` uses vectorized NumPy `uint16` coordinate hashing and bucketed top-k selection (zero full-image tuple lists), and `metrics.py` uses chunked row-by-row `float64` accumulation so HD/12 MP images stay well within 512 MB RAM containers.

---

## Privacy-First Local Assistant

The floating **Ask the assistant** widget runs entirely in the browser:
- `frontend/js/assistant-engine.js` answers from built-in project documentation — no external LLM calls.
- Requires educational-use acknowledgement once per browser session.
- Redacts detected personal/secret-like inputs (passwords, API keys, tokens, emails, phone numbers, card numbers, IDs, IP addresses) before routing.
- Never reads form message, password, image, or recovered-text fields.
- Keeps chat messages in memory only for the active page.

---

## Verification Checklist

1. Start FastAPI and open <http://127.0.0.1:8000/api/health> — confirm `{"status":"ok",...}`.
2. Open <http://127.0.0.1:8000/login.html> — verify intro video playback, **New Member** registration, and **Existing Member** sign-in (`Synced · All Devices`).
3. Confirm the main app navbar shows the API status **Online** and live dual UTC / local clock.
4. Hide a message in a PNG or BMP (password ≥ 8 chars), check PSNR/SSIM/MSE/capacity metrics, and download the generated PNG.
5. Recover the message from the generated PNG with the same password and confirm an exact match.
6. Test negative cases (wrong password, JPEG upload, empty message, password < 8 chars) to verify clear validation errors.
7. Confirm Hide and Extract events appear in Activity history and cross-device members remain visible when hitting the same backend API.
