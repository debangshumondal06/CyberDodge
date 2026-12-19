# Backend application package

- `api/routes.py` — HTTP routes and request orchestration.
- `core/config.py` — shared paths and limits.
- `db/session.py` and `db/models.py` — SQLite/SQLAlchemy setup.
- `services/crypto.py` — AES-256-GCM encryption/decryption.
- `services/image_io.py` — image validation and PNG encoding.
- `services/image_analysis.py` — deterministic adaptive LSB processing.
- `services/metrics.py` — MSE, PSNR, and SSIM.
- `services/presentation.py` — API response formatting.
