import io
import numpy as np
from PIL import Image, ImageOps


def assess_image_quality(raw_bytes: bytes, filename: str = "image") -> dict:
    """Assess sharpness (Laplacian variance), resolution, brightness, and glare before OCR."""
    image = ImageOps.exif_transpose(Image.open(io.BytesIO(raw_bytes)))
    width, height = image.size
    gray = np.asarray(ImageOps.grayscale(image), dtype=np.float32)

    # 3x3 discrete Laplacian variance for blur detection
    if gray.shape[0] >= 3 and gray.shape[1] >= 3:
        lap = (
            -4.0 * gray[1:-1, 1:-1]
            + gray[:-2, 1:-1]
            + gray[2:, 1:-1]
            + gray[1:-1, :-2]
            + gray[1:-1, 2:]
        )
        blur_score = float(np.var(lap))
    else:
        blur_score = 0.0

    brightness = float(np.mean(gray)) if gray.size else 0.0
    glare_ratio = float(np.mean(gray >= 245.0)) if gray.size else 0.0

    issues: list[str] = []
    suggestions: list[str] = []

    if width < 450 or height < 300:
        issues.append("Low resolution")
        suggestions.append(
            f"Image is {width}×{height}px. Move closer or upload a clearer photo (at least 450×300px)."
        )
    if blur_score < 45.0:
        issues.append("Blurry image")
        suggestions.append(
            "Hold the camera steady and tap to focus directly on the nutrition facts table."
        )
    if brightness < 60.0:
        issues.append("Poor lighting")
        suggestions.append(
            "Photo is too dark. Capture in brighter lighting or enable flash."
        )
    if glare_ratio > 0.78 and brightness > 242.0:
        issues.append("Overexposed image")
        suggestions.append(
            "Image appears washed out; reduce direct light if values are missing."
        )

    return {
        "filename": filename,
        "isAcceptable": len(issues) == 0,
        "width": width,
        "height": height,
        "blurScore": round(blur_score, 2),
        "brightness": round(brightness, 2),
        "glareRatio": round(glare_ratio, 3),
        "issues": issues,
        "suggestions": suggestions,
    }


def preprocess_image_for_ocr(raw_bytes: bytes) -> Image.Image:
    """Normalize orientation, convert to grayscale, and upscale small labels for Tesseract."""
    image = Image.open(io.BytesIO(raw_bytes))
    image = ImageOps.exif_transpose(image)
    gray = ImageOps.grayscale(image)
    width, height = gray.size
    if width < 900:
        scale = 900 / max(width, 1)
        gray = gray.resize((int(width * scale), int(height * scale)))
    return ImageOps.autocontrast(gray)
