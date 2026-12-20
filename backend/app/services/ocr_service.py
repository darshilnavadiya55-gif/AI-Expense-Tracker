import os
import logging
import shutil
import subprocess
from functools import lru_cache
from io import BytesIO

from PIL import Image, ImageOps

logger = logging.getLogger(__name__)


class ScannerUnavailable(Exception):
    """No configured OCR engine could complete the scan."""


@lru_cache(maxsize=1)
def local_reader():
    import easyocr
    import torch
    torch.set_num_threads(2)
    return easyocr.Reader(["en"], gpu=False, download_enabled=False)


def extract_text(content: bytes) -> str:
    engine = os.getenv("OCR_ENGINE", "auto").strip().lower() or "auto"
    tesseract = shutil.which("tesseract") if engine != "easyocr" else None
    with Image.open(BytesIO(content), formats=["JPEG", "PNG"]) as image:
        if image.width * image.height > 16_000_000:
            raise ValueError("Image too large")
        size = 2200 if tesseract else 1440
        image.thumbnail((size, size))
        image = ImageOps.exif_transpose(image)
        data = BytesIO()
        image.convert("L").save(data, format="PNG")
    if tesseract:
        try:
            result = subprocess.run(
                [tesseract, "stdin", "stdout", "-l", "eng"],
                input=data.getvalue(), capture_output=True, check=True, timeout=25,
            )
            return result.stdout.decode().strip()
        except (OSError, subprocess.SubprocessError) as exc:
            logger.warning("Tesseract scan failed (%s)", type(exc).__name__)
            if engine != "auto":
                raise ScannerUnavailable from exc
    if engine not in ("auto", "easyocr"):
        raise ScannerUnavailable
    try:
        logger.info("Scanning receipt with EasyOCR")
        return "\n".join(local_reader().readtext(data.getvalue(), detail=0))
    except (ImportError, OSError, RuntimeError, ValueError) as exc:
        logger.error("EasyOCR unavailable (%s)", type(exc).__name__)
        raise ScannerUnavailable from exc
