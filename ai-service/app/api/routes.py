from fastapi import APIRouter, File, HTTPException, UploadFile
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
from app.schemas.models import (
    ChatRequest,
    ChatResponse,
    ExplainNutritionRequest,
    ExplainNutritionResponse,
    FoodLabelExtractionResponse,
    HealthResponse,
    LabReportExtractionResponse,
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
