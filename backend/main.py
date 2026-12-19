import base64
import io
import os
import uuid
from pathlib import Path

import cv2
import numpy as np
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from database import get_db, init_db
from encryption import CryptoError, decrypt_payload, encrypt_message
from image_analysis import capacity_bits, embed_payload, extract_payload
from metrics import calculate_metrics
from models import ProcessingHistory

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"
MAX_FILE_SIZE = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {".png", ".bmp"}

app = FastAPI(title="SecurePixel API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=False, allow_methods=["*"], allow_headers=["*"])

@app.on_event("startup")
def startup():
    UPLOAD_DIR.mkdir(exist_ok=True)
    init_db()

def read_image(data: bytes, filename: str) -> np.ndarray:
    suffix = Path(filename or "").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, "Only PNG and BMP images are supported.")
    if not data or len(data) > MAX_FILE_SIZE:
        raise HTTPException(400, "Image must be non-empty and no larger than 10 MB.")
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None or image.size == 0:
        raise HTTPException(400, "The uploaded file is not a valid image.")
    if image.shape[0] < 8 or image.shape[1] < 8:
        raise HTTPException(400, "Image must be at least 8 × 8 pixels.")
    return image

def data_uri(image_bytes: bytes) -> str:
    return "data:image/png;base64," + base64.b64encode(image_bytes).decode("ascii")

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "SecurePixel API"}

@app.post("/api/hide")
async def hide_message(cover_image: UploadFile = File(...), message: str = Form(...), password: str = Form(...), db: Session = Depends(get_db)):
    if not message.strip():
        raise HTTPException(400, "Please enter a message to hide.")
    if len(password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters.")
    raw = await cover_image.read()
    original = read_image(raw, cover_image.filename)
    payload = encrypt_message(message, password)
    capacity = capacity_bits(original)
    if len(payload) * 8 + 32 > capacity:
        max_bytes = max(0, capacity // 8 - 4 - 53)
        raise HTTPException(400, f"Message is too large for this image. Approximate available encrypted payload: {max_bytes:,} bytes.")
    stego = embed_payload(original, payload)
    ok, encoded = cv2.imencode(".png", stego)
    if not ok:
        raise HTTPException(500, "Could not generate the stego image.")
    output_bytes = encoded.tobytes()
    filename = f"securepixel_{uuid.uuid4().hex[:12]}.png"
    (UPLOAD_DIR / filename).write_bytes(output_bytes)
    metrics = calculate_metrics(original, stego, len(raw), len(output_bytes), capacity)
    db.add(ProcessingHistory(operation="Hide", original_filename=cover_image.filename or "cover", output_filename=filename, image_width=original.shape[1], image_height=original.shape[0], message_size=len(message.encode("utf-8"))))
    db.commit()
    return {"success": True, "filename": filename, "image_base64": data_uri(output_bytes), "metrics": metrics}

@app.post("/api/extract")
async def extract_message(stego_image: UploadFile = File(...), password: str = Form(...), db: Session = Depends(get_db)):
    if len(password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters.")
    raw = await stego_image.read()
    image = read_image(raw, stego_image.filename)
    try:
        payload = extract_payload(image)
        message = decrypt_payload(payload, password)
    except (ValueError, CryptoError) as exc:
        raise HTTPException(400, str(exc)) from exc
    db.add(ProcessingHistory(operation="Extract", original_filename=stego_image.filename or "stego", output_filename=None, image_width=image.shape[1], image_height=image.shape[0], message_size=len(message.encode("utf-8"))))
    db.commit()
    return {"success": True, "message": message}

@app.get("/api/history")
def history(db: Session = Depends(get_db)):
    rows = db.query(ProcessingHistory).order_by(ProcessingHistory.created_at.desc()).limit(50).all()
    return [{"id": r.id, "operation": r.operation, "original_filename": r.original_filename, "output_filename": r.output_filename, "image_width": r.image_width, "image_height": r.image_height, "message_size": r.message_size, "encryption_algorithm": r.encryption_algorithm, "created_at": r.created_at.isoformat()} for r in rows]

@app.get("/downloads/{filename}")
def download(filename: str):
    safe = Path(filename).name
    path = UPLOAD_DIR / safe
    if not path.exists():
        raise HTTPException(404, "File not found.")
    return FileResponse(path, media_type="image/png", filename=safe)

app.mount("/", StaticFiles(directory=str(BASE_DIR / "frontend"), html=True), name="frontend")
