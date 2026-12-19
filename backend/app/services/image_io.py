from pathlib import Path
import cv2
import numpy as np
from fastapi import HTTPException
from app.core.config import ALLOWED_EXTENSIONS, MAX_FILE_SIZE, MIN_IMAGE_SIZE

def decode_image(data: bytes, filename: str) -> np.ndarray:
    suffix = Path(filename or "").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, "Only PNG and BMP images are supported.")
    if not data or len(data) > MAX_FILE_SIZE:
        raise HTTPException(400, "Image must be non-empty and no larger than 10 MB.")
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None or image.size == 0:
        raise HTTPException(400, "The uploaded file is not a valid image.")
    if image.shape[0] < MIN_IMAGE_SIZE or image.shape[1] < MIN_IMAGE_SIZE:
        raise HTTPException(400, f"Image must be at least {MIN_IMAGE_SIZE} × {MIN_IMAGE_SIZE} pixels.")
    return image

def encode_png(image: np.ndarray) -> bytes:
    ok, encoded = cv2.imencode(".png", image)
    if not ok:
        raise HTTPException(500, "Could not generate the stego image.")
    return encoded.tobytes()
