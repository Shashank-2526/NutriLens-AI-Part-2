import re
import edge_tts
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import Response
from app.core.config import get_settings, resolve_tesseract_path
from app.extractors.food_label_extractor import (
    extract_food_label_from_image,
    extract_food_label_from_images,
)
from app.extractors.lab_report_extractor import extract_lab_report
from app.llm.explainer import (
    generate_grounded_chat_reply,
    generate_nutrition_explanations,
)
from app.llm.ollama_agent import (
    generate_ollama_chat_reply,
    generate_ollama_scan_grade_reply,
    get_ollama_status,
)
from app.schemas.models import (
    ChatRequest,
    ChatResponse,
    ExplainNutritionRequest,
    ExplainNutritionResponse,
    FoodLabelExtractionResponse,
    HealthResponse,
    LabReportExtractionResponse,
    OllamaAgentChatRequest,
    OllamaAgentChatResponse,
    OllamaAgentScanGradeRequest,
    OllamaAgentStatusResponse,
    OllamaTtsRequest,
)

router = APIRouter()

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_REPORT_TYPES = {"application/pdf", "image/jpeg", "image/png", "image/webp"}


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    settings = get_settings()
    tess_path = resolve_tesseract_path()
    return HealthResponse(
        tesseractAvailable=tess_path is not None,
        tesseractPath=tess_path,
        llmConfigured=bool(settings.llm_api_key),
    )


@router.post("/extract/food-label", response_model=FoodLabelExtractionResponse)
async def extract_food_label(
    file: UploadFile = File(...),
) -> FoodLabelExtractionResponse:
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400, detail="Only JPG, PNG, and WebP images are supported."
        )
    raw = await file.read()
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image exceeds 5 MB limit.")
    return extract_food_label_from_image(raw, filename=file.filename or "image")


@router.post(
    "/extract/food-label/multi", response_model=FoodLabelExtractionResponse
)
async def extract_food_label_multi(
    files: list[UploadFile] = File(...),
) -> FoodLabelExtractionResponse:
    if not files or len(files) > 5:
        raise HTTPException(
            status_code=400, detail="Attach between 1 and 5 images per product."
        )
    loaded: list[tuple[str, bytes]] = []
    for f in files:
        if f.content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type for {f.filename}. Only JPG, PNG, and WebP are supported.",
            )
        raw = await f.read()
        if len(raw) > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=400, detail=f"{f.filename} exceeds 5 MB limit."
            )
        loaded.append((f.filename or "image", raw))
    return extract_food_label_from_images(loaded)


@router.post("/extract/lab-report", response_model=LabReportExtractionResponse)
async def extract_lab_report_endpoint(
    file: UploadFile = File(...),
) -> LabReportExtractionResponse:
    if file.content_type not in ALLOWED_REPORT_TYPES:
        raise HTTPException(
            status_code=400, detail="Only PDF, JPG, PNG, and WebP files are supported."
        )
    raw = await file.read()
    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Report exceeds 10 MB limit.")
    return extract_lab_report(raw, file.filename or "report", file.content_type or "")


@router.post("/explain/nutrition", response_model=ExplainNutritionResponse)
async def explain_nutrition_endpoint(
    payload: ExplainNutritionRequest,
) -> ExplainNutritionResponse:
    return await generate_nutrition_explanations(payload)


@router.post("/chat", response_model=ChatResponse)
async def chat_endpoint(payload: ChatRequest) -> ChatResponse:
    return await generate_grounded_chat_reply(payload)


@router.get("/ollama-agent/status", response_model=OllamaAgentStatusResponse)
async def ollama_agent_status_endpoint() -> OllamaAgentStatusResponse:
    return await get_ollama_status()


@router.post("/ollama-agent/chat", response_model=OllamaAgentChatResponse)
async def ollama_agent_chat_endpoint(
    payload: OllamaAgentChatRequest,
) -> OllamaAgentChatResponse:
    return await generate_ollama_chat_reply(payload)


@router.post("/ollama-agent/scan-grade", response_model=OllamaAgentChatResponse)
async def ollama_agent_scan_grade_endpoint(
    payload: OllamaAgentScanGradeRequest,
) -> OllamaAgentChatResponse:
    return await generate_ollama_scan_grade_reply(payload)


TTS_VOICE_BY_LANG = {
    "hi": "hi-IN-SwaraNeural",
    "en": "en-IN-NeerjaNeural",
}


@router.post("/ollama-agent/tts")
async def ollama_agent_tts_endpoint(payload: OllamaTtsRequest) -> Response:
    cleaned = re.sub(r"[*_`#]+", " ", payload.text).strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Text is empty.")
    voice = TTS_VOICE_BY_LANG.get(payload.language, "en-IN-NeerjaNeural")
    try:
        communicate = edge_tts.Communicate(cleaned, voice=voice)
        audio_chunks: list[bytes] = []
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_chunks.append(chunk["data"])
        audio_bytes = b"".join(audio_chunks)
        if not audio_bytes:
            raise HTTPException(status_code=502, detail="Empty TTS audio.")
        return Response(content=audio_bytes, media_type="audio/mpeg")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"TTS unavailable: {exc}")
