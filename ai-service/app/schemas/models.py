from typing import Literal
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    service: str = "nutrilens-ai-service"
    status: str = "ok"
    tesseractAvailable: bool
    tesseractPath: str | None = None
    llmConfigured: bool


class NutritionFieldsSchema(BaseModel):
    brand: str | None = None
    productName: str | None = None
    servingSize: str | None = None
    calories: float | None = None
    proteinG: float | None = None
    carbohydratesG: float | None = None
    dietaryFiberG: float | None = None
    totalFatG: float | None = None
    saturatedFatG: float | None = None
    transFatG: float | None = None
    totalSugarG: float | None = None
    addedSugarG: float | None = None
    sodiumMg: float | None = None


class ImageQualityResult(BaseModel):
    filename: str
    isAcceptable: bool
    width: int
    height: int
    blurScore: float
    brightness: float
    glareRatio: float
    issues: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)


class FoodLabelExtractionResponse(BaseModel):
    extractedNutrition: NutritionFieldsSchema
    ingredients: list[str] = Field(default_factory=list)
    allergens: list[str] = Field(default_factory=list)
    confidence: float | None = None
    fieldConfidence: dict[str, float] = Field(default_factory=dict)
    fieldStatus: dict[str, Literal["high", "low", "missing"]] = Field(default_factory=dict)
    missingFields: list[str] = Field(default_factory=list)
    rawOcrText: str | None = None
    imageQuality: list[ImageQualityResult] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class ExtractedLabMarker(BaseModel):
    markerName: str
    value: str | None = None
    unit: str | None = None
    referenceRange: str | None = None
    uncertain: bool = False


class LabReportExtractionResponse(BaseModel):
    reportDate: str | None = None
    extractionMethod: Literal["pymupdf", "tesseract"]
    markers: list[ExtractedLabMarker] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class ExplainItemInput(BaseModel):
    name: str
    score: float
    reason: str


class ExplainNutritionRequest(BaseModel):
    topic: str
    items: list[ExplainItemInput] = Field(default_factory=list)
    goals: list[str] = Field(default_factory=list)


class ExplainNutritionResponse(BaseModel):
    summary: str
    explanations: dict[str, str] = Field(default_factory=dict)
    disclaimer: str = (
        "General nutrition explanation only — does not replace clinical advice."
    )


class ChatHistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatUserContext(BaseModel):
    dietaryPreferences: list[str] = Field(default_factory=list)
    allergies: list[str] = Field(default_factory=list)
    healthGoals: list[str] = Field(default_factory=list)
    attachedScanSummary: str | None = None
    attachedReportSummary: str | None = None


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=800)
    userContext: ChatUserContext = Field(default_factory=ChatUserContext)
    history: list[ChatHistoryItem] = Field(default_factory=list)
    allowExternalProcessing: bool = False


class ChatSourceItem(BaseModel):
    title: str
    organization: str
    snippet: str


class ChatResponse(BaseModel):
    answer: str
    sources: list[ChatSourceItem] = Field(default_factory=list)
    disclaimer: str = (
        "General nutrition information only — not medical diagnosis or treatment."
    )


OllamaLanguage = Literal["en", "kn", "hi"]


class NutriGradeLabelInfo(BaseModel):
    grade: Literal["A", "B", "C", "D"]
    score: int | None = None
    sugarPercent: float | None = None
    totalSugarG: float | None = None
    servingSize: str | None = None
    productName: str | None = None


class OllamaAgentStatusResponse(BaseModel):
    available: bool
    baseUrl: str
    model: str
    installedModels: list[str] = Field(default_factory=list)
    supportedLanguages: list[str] = Field(default_factory=lambda: ["en", "kn", "hi"])


class OllamaAgentChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=800)
    language: OllamaLanguage = "en"
    userContext: ChatUserContext = Field(default_factory=ChatUserContext)
    history: list[ChatHistoryItem] = Field(default_factory=list)
    nutriGrade: NutriGradeLabelInfo | None = None


class OllamaAgentScanGradeRequest(BaseModel):
    language: OllamaLanguage = "en"
    userContext: ChatUserContext = Field(default_factory=ChatUserContext)
    nutriGrade: NutriGradeLabelInfo


class OllamaAgentChatResponse(BaseModel):
    answer: str
    language: OllamaLanguage = "en"
    modelUsed: str
    responseTimeMs: int
    usedOllama: bool = True
    nutriGrade: NutriGradeLabelInfo | None = None
    sources: list[ChatSourceItem] = Field(default_factory=list)
    disclaimer: str = (
        "General nutrition information only — not medical diagnosis or treatment."
    )


class OllamaTtsRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1500)
    language: OllamaLanguage = "en"
