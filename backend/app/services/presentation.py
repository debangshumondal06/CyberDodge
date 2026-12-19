import base64

def png_data_uri(image_bytes: bytes) -> str:
    return "data:image/png;base64," + base64.b64encode(image_bytes).decode("ascii")

def format_history_row(row):
    return {
        "id": row.id,
        "operation": row.operation,
        "original_filename": row.original_filename,
        "output_filename": row.output_filename,
        "image_width": row.image_width,
        "image_height": row.image_height,
        "message_size": row.message_size,
        "encryption_algorithm": row.encryption_algorithm,
        "created_at": row.created_at.isoformat(),
    }
