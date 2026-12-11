import re
from typing import Literal
import pytesseract
from PIL import Image
from app.core.config import resolve_tesseract_path
from app.schemas.models import (
    FoodLabelExtractionResponse,
    ImageQualityResult,
    NutritionFieldsSchema,
)
from app.utils.image_utils import assess_image_quality, preprocess_image_for_ocr

COMMON_ALLERGENS = [
    "milk",
    "dairy",
    "peanuts",
    "tree nuts",
    "almonds",
    "cashews",
    "soy",
    "wheat",
    "gluten",
    "egg",
    "eggs",
    "fish",
    "shellfish",
    "sesame",
]

CORE_NUTRITION_KEYS = [
    "servingSize",
    "calories",
    "proteinG",
    "carbohydratesG",
    "dietaryFiberG",
    "totalFatG",
    "saturatedFatG",
    "totalSugarG",
    "sodiumMg",
]


def _extract_number(pattern: str, text: str) -> float | None:
    match = re.search(pattern, text, flags=re.IGNORECASE)
    if not match:
        return None
    try:
        return float(match.group(1))
    except (ValueError, IndexError):
        return None


def _compute_field_metadata(
    fields: NutritionFieldsSchema,
    quality_acceptable: bool = True,
) -> tuple[
    dict[str, float],
    dict[str, Literal["high", "low", "missing"]],
    list[str],
]:
    field_confidence: dict[str, float] = {}
    field_status: dict[str, Literal["high", "low", "missing"]] = {}
    missing_fields: list[str] = []

    data = fields.model_dump()
    for key in [
        "brand",
        "productName",
        "servingSize",
        "calories",
        "proteinG",
        "carbohydratesG",
        "dietaryFiberG",
        "totalFatG",
        "saturatedFatG",
        "transFatG",
        "totalSugarG",
        "addedSugarG",
        "sodiumMg",
    ]:
        val = data.get(key)
        if val is None or (isinstance(val, str) and not val.strip()):
            field_confidence[key] = 0.0
            field_status[key] = "missing"
            if key in CORE_NUTRITION_KEYS:
                missing_fields.append(key)
        else:
            conf = 0.9 if quality_acceptable else 0.65
            field_confidence[key] = conf
            field_status[key] = "high" if conf >= 0.8 else "low"

    return field_confidence, field_status, missing_fields


def parse_food_label_text(
    raw_text: str,
    quality_acceptable: bool = True,
    image_quality: list[ImageQualityResult] | None = None,
) -> FoodLabelExtractionResponse:
    """Parse OCR text into structured nutrition fields. Unavailable values stay None (null)."""
    normalized = re.sub(r"[ \t]+", " ", raw_text).strip()
    warnings: list[str] = []

    brand_match = re.search(
        r"(?:brand|mfg\.?\s*by|manufactured\s*by)[:\s]*([^\n\r,]{2,40})",
        normalized,
        flags=re.IGNORECASE,
    )
    brand = brand_match.group(1).strip() if brand_match else None

    serving_match = re.search(
        r"serving\s*size[:\s]*([^\n\r]{2,40})", normalized, flags=re.IGNORECASE
    )
    serving_size = serving_match.group(1).strip() if serving_match else None

    fields = NutritionFieldsSchema(
        brand=brand,
        productName=None,
        servingSize=serving_size,
        calories=_extract_number(
            r"(?:calories|energy)\D{0,15}(\d+(?:\.\d+)?)\s*(?:kcal)?", normalized
        ),
        proteinG=_extract_number(
            r"protein\D{0,15}(\d+(?:\.\d+)?)\s*g", normalized
        ),
        carbohydratesG=_extract_number(
            r"(?:total\s*)?carbohydrate[s]?\D{0,15}(\d+(?:\.\d+)?)\s*g",
            normalized,
        ),
        dietaryFiberG=_extract_number(
            r"(?:dietary\s*)?fib(?:er|re)\D{0,15}(\d+(?:\.\d+)?)\s*g",
            normalized,
        ),
        totalFatG=_extract_number(
            r"total\s*fat\D{0,15}(\d+(?:\.\d+)?)\s*g", normalized
        ),
        saturatedFatG=_extract_number(
            r"saturated\s*fat\D{0,15}(\d+(?:\.\d+)?)\s*g", normalized
        ),
        transFatG=_extract_number(
            r"trans\s*fat\D{0,15}(\d+(?:\.\d+)?)\s*g", normalized
        ),
        totalSugarG=_extract_number(
            r"(?:total\s*)?sugars?\D{0,15}(\d+(?:\.\d+)?)\s*g", normalized
        ),
        addedSugarG=_extract_number(
            r"(?:includes\s*)?added\s*sugars?\D{0,15}(\d+(?:\.\d+)?)\s*g",
            normalized,
        ),
        sodiumMg=_extract_number(
            r"sodium\D{0,15}(\d+(?:\.\d+)?)\s*mg", normalized
        ),
    )

    ingredients: list[str] = []
    ing_match = re.search(
        r"ingredients[:\s]*([^\n\r]+)", normalized, flags=re.IGNORECASE
    )
    if ing_match:
        ingredients = [
            item.strip(" .")
            for item in ing_match.group(1).split(",")
            if item.strip(" .")
        ][:25]

    lowered = normalized.lower()
    allergens = [a for a in COMMON_ALLERGENS if a in lowered]

    populated_count = sum(
        1
        for value in [
            fields.calories,
            fields.proteinG,
            fields.carbohydratesG,
            fields.totalFatG,
            fields.totalSugarG,
            fields.sodiumMg,
        ]
        if value is not None
    )
    if populated_count == 0:
        warnings.append(
            "No nutrition values could be confidently read from the image. Please verify or enter fields manually."
        )
    elif populated_count < 4:
        warnings.append(
            "Some nutrition fields were not detected and remain null. Please confirm all values."
        )

    field_confidence, field_status, missing_fields = _compute_field_metadata(
        fields, quality_acceptable=quality_acceptable
    )

    confidence = round(min(0.95, 0.35 + populated_count * 0.1), 2)
    return FoodLabelExtractionResponse(
        extractedNutrition=fields,
        ingredients=ingredients,
        allergens=allergens,
        confidence=confidence if populated_count > 0 else 0.0,
        fieldConfidence=field_confidence,
        fieldStatus=field_status,
        missingFields=missing_fields,
        rawOcrText=normalized or None,
        imageQuality=image_quality or [],
        warnings=warnings,
    )


def extract_food_label_from_image(
    raw_bytes: bytes, filename: str = "image"
) -> FoodLabelExtractionResponse:
    quality_dict = assess_image_quality(raw_bytes, filename=filename)
    quality_item = ImageQualityResult(**quality_dict)

    tesseract_path = resolve_tesseract_path()
    if not tesseract_path:
        fields = NutritionFieldsSchema()
        fc, fs, missing = _compute_field_metadata(fields, quality_acceptable=False)
        return FoodLabelExtractionResponse(
            extractedNutrition=fields,
            ingredients=[],
            allergens=[],
            confidence=0.0,
            fieldConfidence=fc,
            fieldStatus=fs,
            missingFields=missing,
            rawOcrText=None,
            imageQuality=[quality_item],
            warnings=[
                "Tesseract OCR executable is not installed on this machine. Install Tesseract OCR or enter label values manually.",
                *quality_item.suggestions,
            ],
        )

    pytesseract.pytesseract.tesseract_cmd = tesseract_path
    processed: Image.Image = preprocess_image_for_ocr(raw_bytes)
    text = pytesseract.image_to_string(processed)
    result = parse_food_label_text(
        text,
        quality_acceptable=quality_item.isAcceptable,
        image_quality=[quality_item],
    )
    if not quality_item.isAcceptable and (result.confidence or 0.0) == 0.0:
        result.warnings = [*quality_item.suggestions, *result.warnings]
    return result


def extract_food_label_from_images(
    files: list[tuple[str, bytes]],
) -> FoodLabelExtractionResponse:
    """Run pre-OCR quality checks and OCR on up to 5 images, merging best non-null fields."""
    if not files:
        fields = NutritionFieldsSchema()
        fc, fs, missing = _compute_field_metadata(fields, quality_acceptable=False)
        return FoodLabelExtractionResponse(
            extractedNutrition=fields,
            fieldConfidence=fc,
            fieldStatus=fs,
            missingFields=missing,
            warnings=["No images were provided."],
        )

    per_image_results = [
        extract_food_label_from_image(raw_bytes, filename=name)
        for name, raw_bytes in files
    ]

    merged_data: dict[str, object] = {}
    merged_conf: dict[str, float] = {}
    merged_status: dict[str, Literal["high", "low", "missing"]] = {}
    all_ingredients: list[str] = []
    all_allergens: list[str] = []
    all_quality: list[ImageQualityResult] = []
    all_warnings: list[str] = []
    raw_texts: list[str] = []

    for res in per_image_results:
        all_quality.extend(res.imageQuality)
        for w in res.warnings:
            if w not in all_warnings:
                all_warnings.append(w)
        if res.rawOcrText:
            raw_texts.append(res.rawOcrText)
        for ing in res.ingredients:
            if ing not in all_ingredients:
                all_ingredients.append(ing)
        for alg in res.allergens:
            if alg not in all_allergens:
                all_allergens.append(alg)

        res_dict = res.extractedNutrition.model_dump()
        for key, val in res_dict.items():
            cand_conf = res.fieldConfidence.get(key, 0.0)
            prev_val = merged_data.get(key)
            prev_conf = merged_conf.get(key, -1.0)
            if val is not None and (prev_val is None or cand_conf > prev_conf):
                merged_data[key] = val
                merged_conf[key] = cand_conf
                merged_status[key] = res.fieldStatus.get(key, "low")
            elif key not in merged_data:
                merged_data[key] = None
                merged_conf[key] = 0.0
                merged_status[key] = "missing"

    merged_fields = NutritionFieldsSchema(**merged_data)
    missing_fields = [
        k for k in CORE_NUTRITION_KEYS if getattr(merged_fields, k) is None
    ]
    populated = sum(
        1
        for val in [
            merged_fields.calories,
            merged_fields.proteinG,
            merged_fields.carbohydratesG,
            merged_fields.totalFatG,
            merged_fields.totalSugarG,
            merged_fields.sodiumMg,
        ]
        if val is not None
    )
    overall_conf = (
        round(min(0.96, 0.35 + populated * 0.1), 2) if populated > 0 else 0.0
    )

    return FoodLabelExtractionResponse(
        extractedNutrition=merged_fields,
        ingredients=all_ingredients[:30],
        allergens=all_allergens,
        confidence=overall_conf,
        fieldConfidence=merged_conf,
        fieldStatus=merged_status,
        missingFields=missing_fields,
        rawOcrText="\n---\n".join(raw_texts) if raw_texts else None,
        imageQuality=all_quality,
        warnings=all_warnings,
    )
