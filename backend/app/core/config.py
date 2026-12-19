from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parents[3]
FRONTEND_DIR = PROJECT_DIR / "frontend"
UPLOAD_DIR = PROJECT_DIR / "backend" / "uploads"
DATABASE_URL = f"sqlite:///{PROJECT_DIR / 'backend' / 'securepixel.db'}"
MAX_FILE_SIZE = 10 * 1024 * 1024
MIN_IMAGE_SIZE = 8
ALLOWED_EXTENSIONS = {".png", ".bmp"}
API_PREFIX = "/api"
