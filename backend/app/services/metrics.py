import cv2
import numpy as np

def calculate_metrics(original: np.ndarray, stego: np.ndarray, original_size: int, stego_size: int, message_capacity: int):
    a = original.astype(np.float64)
    b = stego.astype(np.float64)
    mse = float(np.mean((a - b) ** 2))
    psnr = float("inf") if mse == 0 else float(10 * np.log10((255 ** 2) / mse))
    g1 = cv2.cvtColor(original, cv2.COLOR_BGR2GRAY).astype(np.float64)
    g2 = cv2.cvtColor(stego, cv2.COLOR_BGR2GRAY).astype(np.float64)
    c1, c2 = 6.5025, 58.5225
    mu1, mu2 = g1.mean(), g2.mean()
    var1, var2 = g1.var(), g2.var()
    cov = np.mean((g1 - mu1) * (g2 - mu2))
    ssim = ((2 * mu1 * mu2 + c1) * (2 * cov + c2)) / ((mu1**2 + mu2**2 + c1) * (var1 + var2 + c2))
    return {"original_size_bytes": original_size, "stego_size_bytes": stego_size, "mse": round(mse, 6), "psnr_db": round(psnr, 3) if np.isfinite(psnr) else 99.0, "ssim": round(float(ssim), 6), "image_width": int(original.shape[1]), "image_height": int(original.shape[0]), "capacity_bytes": int(message_capacity // 8)}
