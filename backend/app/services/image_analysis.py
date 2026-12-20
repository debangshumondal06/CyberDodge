import numpy as np

ALGORITHM_VERSION = "adaptive-lsb-v1"

# Exact uint16 cutoffs matching:
#   score = np.float32(s) / np.float32(65535.0)
#   3 bits if score >= 0.66  <=>  s >= 43254
#   2 bits if score >= 0.33  <=>  s >= 21627
#   1 bit  otherwise
_THRESHOLD_3_BITS = 43254
_THRESHOLD_2_BITS = 21627
_MAX_PAYLOAD_BYTES = 50_000_000


def _score_map_u16(h: int, w: int) -> np.ndarray:
    """Compute the exact dimension-seeded coordinate hash map (uint16)."""
    yy = np.arange(h, dtype=np.uint32)[:, None]
    xx = np.arange(w, dtype=np.uint32)[None, :]
    with np.errstate(over="ignore"):
        hash_value = xx * np.uint32(374761393) + yy * np.uint32(668265263) + np.uint32(w * 31 + h * 17)
        hash_value ^= hash_value >> np.uint32(13)
        hash_value *= np.uint32(1274126177)
    return (hash_value & np.uint32(0xFFFF)).astype(np.uint16)


def _bits_for_score_u16(score: int) -> int:
    if score >= _THRESHOLD_3_BITS:
        return 3
    if score >= _THRESHOLD_2_BITS:
        return 2
    return 1


def _capacity_from_counts(counts: np.ndarray) -> int:
    c3 = int(counts[_THRESHOLD_3_BITS:].sum())
    c2 = int(counts[_THRESHOLD_2_BITS:_THRESHOLD_3_BITS].sum())
    c1 = int(counts[:_THRESHOLD_2_BITS].sum())
    return (c3 * 3 + c2 * 2 + c1) * 3


def _select_top_pixels(flat_scores: np.ndarray, counts: np.ndarray, needed_bits: int):
    """
    Return pixel indices in exact descending (score, -index) stable order,
    stopping at the minimum score bucket required to provide >= needed_bits.
    Avoids sorting the entire image when the payload is smaller than capacity.
    """
    # Find highest score threshold `min_score` whose cumulative bit capacity >= needed_bits
    bits_acc = 0
    min_score = 0
    for score in range(65535, -1, -1):
        cnt = int(counts[score])
        if cnt == 0:
            continue
        bits_acc += cnt * _bits_for_score_u16(score) * 3
        if bits_acc >= needed_bits:
            min_score = score
            break

    # Number of pixels strictly above min_score
    above_idx = np.flatnonzero(flat_scores > min_score)
    if above_idx.size > 1:
        above_scores = flat_scores[above_idx]
        # Stable descending sort on uint16 (negate in int32 to avoid unsigned wrap)
        above_idx = above_idx[np.argsort(-above_scores.astype(np.int32), kind="stable")]

    # Bits already supplied by pixels strictly above min_score
    c3_above = int(counts[max(_THRESHOLD_3_BITS, min_score + 1):].sum())
    c2_above = int(counts[max(_THRESHOLD_2_BITS, min_score + 1):_THRESHOLD_3_BITS].sum()) if min_score + 1 < _THRESHOLD_3_BITS else 0
    c1_above = int(counts[min_score + 1:_THRESHOLD_2_BITS].sum()) if min_score + 1 < _THRESHOLD_2_BITS else 0
    above_bits = (c3_above * 3 + c2_above * 2 + c1_above) * 3

    remaining_bits = needed_bits - above_bits
    if remaining_bits <= 0:
        return above_idx

    eq_bits_per_pixel = _bits_for_score_u16(min_score) * 3
    eq_needed = (remaining_bits + eq_bits_per_pixel - 1) // eq_bits_per_pixel
    eq_idx = np.flatnonzero(flat_scores == min_score)[:eq_needed]
    if above_idx.size == 0:
        return eq_idx
    return np.concatenate((above_idx, eq_idx))


def _row_histogram_and_capacity(h: int, w: int) -> int:
    """Compute exact bit capacity in O(chunk) extra memory."""
    chunk = 256
    xx = np.arange(w, dtype=np.uint32)[None, :]
    seed = np.uint32(w * 31 + h * 17)
    total = 0
    with np.errstate(over="ignore"):
        for y0 in range(0, h, chunk):
            y1 = min(h, y0 + chunk)
            yy = np.arange(y0, y1, dtype=np.uint32)[:, None]
            hv = xx * np.uint32(374761393) + yy * np.uint32(668265263) + seed
            hv ^= hv >> np.uint32(13)
            hv *= np.uint32(1274126177)
            s = (hv & np.uint32(0xFFFF)).astype(np.uint16)
            total += (
                int((s >= _THRESHOLD_3_BITS).sum()) * 3
                + int(((s >= _THRESHOLD_2_BITS) & (s < _THRESHOLD_3_BITS)).sum()) * 2
                + int((s < _THRESHOLD_2_BITS).sum())
            )
    return total * 3


def selection_plan(image: np.ndarray):
    """Kept for backward compatibility; prefer vectorized embed/extract helpers."""
    h, w = image.shape[:2]
    flat = _score_map_u16(h, w).ravel()
    order = np.argsort(-flat.astype(np.int32), kind="stable")
    plan = []
    for index in order:
        y, x = divmod(int(index), w)
        bits = _bits_for_score_u16(int(flat[index]))
        for channel in range(3):
            plan.append((y, x, channel, bits))
    return plan


def capacity_bits(image: np.ndarray) -> int:
    h, w = image.shape[:2]
    return _row_histogram_and_capacity(h, w)


def _unpack_bits(data: bytes) -> np.ndarray:
    return np.unpackbits(np.frombuffer(data, dtype=np.uint8), bitorder="big")


def _pack_bits(bits: np.ndarray) -> bytes:
    usable = (bits.size // 8) * 8
    if usable == 0:
        return b""
    return np.packbits(bits[:usable], bitorder="big").tobytes()


def embed_payload(image: np.ndarray, payload: bytes, capacity: int | None = None) -> np.ndarray:
    framed = len(payload).to_bytes(4, "big") + payload
    needed_bits = len(framed) * 8

    h, w = image.shape[:2]
    flat_scores = _score_map_u16(h, w).ravel()
    counts = np.bincount(flat_scores, minlength=65536)
    max_bits = capacity if capacity is not None else _capacity_from_counts(counts)
    if needed_bits > max_bits:
        raise ValueError("This image does not have enough capacity for the message.")

    pixel_indices = _select_top_pixels(flat_scores, counts, needed_bits)
    bit_stream = _unpack_bits(framed)
    total_bits = int(bit_stream.size)

    result = image.copy()
    flat_img = result.reshape(-1, 3)

    bit_pos = 0
    for idx in pixel_indices:
        if bit_pos >= total_bits:
            break
        count = _bits_for_score_u16(int(flat_scores[idx]))
        mask = (1 << count) - 1
        px = flat_img[idx]
        for ch in range(3):
            if bit_pos >= total_bits:
                break
            replacement = 0
            for _ in range(count):
                replacement = (replacement << 1) | (int(bit_stream[bit_pos]) if bit_pos < total_bits else 0)
                bit_pos += 1
            px[ch] = (int(px[ch]) & ~mask) | replacement
    return result


def extract_payload(image: np.ndarray) -> bytes:
    h, w = image.shape[:2]
    flat_scores = _score_map_u16(h, w).ravel()
    counts = np.bincount(flat_scores, minlength=65536)
    max_bits = _capacity_from_counts(counts)
    if max_bits < 32:
        raise ValueError("Image is too small to contain a payload.")

    flat_img = image.reshape(-1, 3)

    # Phase 1: read the 32-bit length header from just the top few pixels
    header_indices = _select_top_pixels(flat_scores, counts, 32)
    header_bits = []
    for idx in header_indices:
        count = _bits_for_score_u16(int(flat_scores[idx]))
        px = flat_img[idx]
        for ch in range(3):
            val = int(px[ch])
            for shift in range(count - 1, -1, -1):
                header_bits.append((val >> shift) & 1)
            if len(header_bits) >= 32:
                break
        if len(header_bits) >= 32:
            break

    if len(header_bits) < 32:
        raise ValueError("Image is too small to contain a payload.")

    length = int.from_bytes(_pack_bits(np.asarray(header_bits[:32], dtype=np.uint8)), "big")
    if length <= 0 or length > _MAX_PAYLOAD_BYTES:
        raise ValueError("No valid hidden message was found in this image.")

    needed_bits = 32 + length * 8
    if needed_bits > max_bits:
        raise ValueError("The embedded payload is incomplete.")

    # Phase 2: extract exact payload bits in the exact same order
    pixel_indices = _select_top_pixels(flat_scores, counts, needed_bits)
    out = bytearray()
    cur_byte = 0
    cur_count = 0
    total_read = 0

    for idx in pixel_indices:
        if total_read >= needed_bits:
            break
        count = _bits_for_score_u16(int(flat_scores[idx]))
        px = flat_img[idx]
        for ch in range(3):
            val = int(px[ch])
            for shift in range(count - 1, -1, -1):
                if total_read >= needed_bits:
                    break
                bit = (val >> shift) & 1
                total_read += 1
                if total_read > 32:
                    cur_byte = (cur_byte << 1) | bit
                    cur_count += 1
                    if cur_count == 8:
                        out.append(cur_byte)
                        cur_byte = 0
                        cur_count = 0
            if total_read >= needed_bits:
                break

    if total_read < needed_bits or len(out) != length:
        raise ValueError("The embedded payload is incomplete.")
    return bytes(out)
