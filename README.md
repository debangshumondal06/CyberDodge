# SecurePixel

SecurePixel is a local-first image steganography MVP. It encrypts a text message with AES-256-GCM and embeds the authenticated payload into a PNG or BMP image using deterministic adaptive LSB processing.

## What changed in this polished version

The backend is now organized as an application package instead of one large entrypoint. API routing, configuration, database access, image I/O, encryption, metrics, and presentation formatting each have a focused module. The frontend has a clearer workspace layout, live backend connection status, file chips, character counting, loading states, activity history, responsive behavior, and explicit support for VS Code Live Server.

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
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

The backend serves the frontend at <http://127.0.0.1:8000> and exposes interactive API documentation at <http://127.0.0.1:8000/docs>.

## Open the frontend with VS Code Live Server

Start the backend first. Then open the `frontend` folder in VS Code and right-click `frontend/index.html`, choosing **Open with Live Server**. Live Server will usually open a URL similar to `http://127.0.0.1:5500/frontend/`.

The frontend automatically detects that it is running on Live Server and sends API requests to `http://127.0.0.1:8000`. When the same frontend is served by FastAPI on port 8000, it automatically uses relative API requests instead. This means no manual JavaScript edit is required when switching between the two workflows.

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
