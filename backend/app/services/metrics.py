import cv2
import numpy as np


def calculate_metrics(original: np.ndarray, stego: np.ndarray, original_size: int, stego_size: int, message_capacity: int):
    h, w = original.shape[:2]
    total_pixels = h * w
    total_values = total_pixels * original.shape[2]
    chunk = 256

    # Chunked float64 accumulation avoids allocating full-image float64 copies
    # (saves >1 GB peak RAM on 12 MP photos while keeping identical math).
    sq_err_sum = 0.0
    g1_sum = 0.0
    g2_sum = 0.0
    g1_sq_sum = 0.0
    g2_sq_sum = 0.0
    g12_sum = 0.0

    for y0 in range(0, h, chunk):
        y1 = min(h, y0 + chunk)
        a = original[y0:y1].astype(np.float64)
        b = stego[y0:y1].astype(np.float64)
        diff = a - b
        sq_err_sum += float(np.sum(diff * diff))

        g1 = cv2.cvtColor(original[y0:y1], cv2.COLOR_BGR2GRAY).astype(np.float64)
        g2 = cv2.cvtColor(stego[y0:y1], cv2.COLOR_BGR2GRAY).astype(np.float64)
        g1_sum += float(np.sum(g1))
        g2_sum += float(np.sum(g2))
        g1_sq_sum += float(np.sum(g1 * g1))
        g2_sq_sum += float(np.sum(g2 * g2))
        g12_sum += float(np.sum(g1 * g2))

    mse = sq_err_sum / total_values
    psnr = float("inf") if mse == 0 else float(10 * np.log10((255 ** 2) / mse))

    c1, c2 = 6.5025, 58.5225
    mu1 = g1_sum / total_pixels
    mu2 = g2_sum / total_pixels
    var1 = max(0.0, (g1_sq_sum / total_pixels) - mu1 * mu1)
    var2 = max(0.0, (g2_sq_sum / total_pixels) - mu2 * mu2)
    cov = (g12_sum / total_pixels) - mu1 * mu2
    ssim = ((2 * mu1 * mu2 + c1) * (2 * cov + c2)) / ((mu1 ** 2 + mu2 ** 2 + c1) * (var1 + var2 + c2))

    return {
        "original_size_bytes": original_size,
        "stego_size_bytes": stego_size,
        "mse": round(mse, 6),
        "psnr_db": round(psnr, 3) if np.isfinite(psnr) else 99.0,
        "ssim": round(float(ssim), 6),
        "image_width": int(w),
        "image_height": int(h),
        "capacity_bytes": int(message_capacity // 8),
    }
