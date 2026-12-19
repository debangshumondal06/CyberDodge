import cv2
import numpy as np

ALGORITHM_VERSION = "adaptive-lsb-v1"

def selection_plan(image: np.ndarray):
    # The schedule must not depend on mutable pixel values: embedding changes
    # pixels and could otherwise change edge/texture scores during extraction.
    # A dimension-seeded coordinate hash gives a repeatable adaptive schedule.
    h, w = image.shape[:2]
    yy, xx = np.indices((h, w), dtype=np.uint32)
    hash_value = xx * np.uint32(374761393) + yy * np.uint32(668265263) + np.uint32(w * 31 + h * 17)
    hash_value ^= hash_value >> np.uint32(13)
    hash_value *= np.uint32(1274126177)
    complexity = (hash_value & np.uint32(0xFFFF)).astype(np.float32) / 65535.0
    flat = complexity.ravel()
    order = np.argsort(-flat, kind="stable")
    plan = []
    for index in order:
        y, x = divmod(int(index), w)
        score = float(flat[index])
        bits = 3 if score >= 0.66 else (2 if score >= 0.33 else 1)
        for channel in range(3):
            plan.append((y, x, channel, bits))
    return plan

def capacity_bits(image: np.ndarray) -> int:
    return sum(bits for _, _, _, bits in selection_plan(image))

def _bits(data: bytes):
    for byte in data:
        for shift in range(7, -1, -1):
            yield (byte >> shift) & 1

def _from_bits(values):
    output = bytearray()
    for start in range(0, len(values), 8):
        chunk = values[start:start + 8]
        if len(chunk) < 8:
            break
        value = 0
        for bit in chunk:
            value = (value << 1) | bit
        output.append(value)
    return bytes(output)

def embed_payload(image: np.ndarray, payload: bytes) -> np.ndarray:
    framed = len(payload).to_bytes(4, "big") + payload
    bits = _bits(framed)
    plan = selection_plan(image)
    if len(framed) * 8 > capacity_bits(image):
        raise ValueError("This image does not have enough capacity for the message.")
    result = image.copy()
    bit_index = 0
    for y, x, channel, count in plan:
        if bit_index >= len(framed) * 8:
            break
        value = int(result[y, x, channel])
        mask = (1 << count) - 1
        replacement = 0
        for _ in range(count):
            replacement = (replacement << 1) | (next(bits) if bit_index < len(framed) * 8 else 0)
            bit_index += 1
        result[y, x, channel] = (value & ~mask) | replacement
    return result

def extract_payload(image: np.ndarray) -> bytes:
    plan = selection_plan(image)
    header_bits = []
    bit_iter = iter(plan)
    for y, x, channel, count in bit_iter:
        value = int(image[y, x, channel])
        for shift in range(count - 1, -1, -1):
            header_bits.append((value >> shift) & 1)
        if len(header_bits) >= 32:
            break
    if len(header_bits) < 32:
        raise ValueError("Image is too small to contain a payload.")
    length = int.from_bytes(_from_bits(header_bits[:32]), "big")
    if length <= 0 or length > 50_000_000:
        raise ValueError("No valid hidden message was found in this image.")
    needed = 32 + length * 8
    values = header_bits[:]
    for y, x, channel, count in bit_iter:
        value = int(image[y, x, channel])
        for shift in range(count - 1, -1, -1):
            values.append((value >> shift) & 1)
        if len(values) >= needed:
            break
    if len(values) < needed:
        raise ValueError("The embedded payload is incomplete.")
    return _from_bits(values[32:needed])
