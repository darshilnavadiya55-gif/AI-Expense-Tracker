import math
from asyncio import Semaphore, to_thread

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from PIL import Image

from app.auth.security import get_current_user
from app.services.ocr_service import ScannerUnavailable, extract_text
from app.ai.ai_service import ai_service

router = APIRouter(prefix="/receipts", tags=["Receipt scanning"])
scanner = Semaphore(1)


@router.post("/upload", dependencies=[Depends(get_current_user)])
async def upload_receipt(file: UploadFile):
    """Preview only. The expense endpoint saves confirmed data."""
    limit = 5 * 1024 * 1024
    content = await file.read(limit + 1)
    if len(content) > limit:
        raise HTTPException(413, "Choose an image up to 5 MB.")
    try:
        async with scanner:
            text = await to_thread(extract_text, content)
    except ScannerUnavailable:
        raise HTTPException(503, "Scanner unavailable. Enter the expense manually.")
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, "Choose a valid PNG or JPEG up to 16 megapixels.")
    if not text:
        raise HTTPException(422, "No text detected. Try a clearer image.")
    parsed = await ai_service.parse_receipt_text(text)
    if not math.isfinite(parsed["amount"]) or parsed["amount"] <= 0:
        parsed["amount"] = None  # Keep the other fields available for review.
    return {"parsed_data": parsed, "receipt": {"extracted_text": text}}
