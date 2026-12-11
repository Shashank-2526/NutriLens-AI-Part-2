import time
import httpx
from app.core.config import get_settings
from app.llm.explainer import SYSTEM_GUARDRAIL
from app.retrieval.rag_store import retrieve_relevant_sources
from app.schemas.models import (
    NutriGradeLabelInfo,
    OllamaAgentChatRequest,
    OllamaAgentChatResponse,
    OllamaAgentScanGradeRequest,
    OllamaAgentStatusResponse,
    OllamaLanguage,
)

LANGUAGE_INSTRUCTIONS: dict[OllamaLanguage, str] = {
    "en": (
        "Respond in clear, natural English in 2-3 short sentences suitable for voice playback. "
        "Be direct and helpful."
    ),
    "kn": (
        "Respond ONLY in natural Kannada (ಕನ್ನಡ script) in 2 short sentences suitable for voice playback. "
        "Do NOT add English translations or markdown. If a Nutri-Grade (A/B/C/D) is given, mention the grade clearly."
    ),
    "hi": (
        "Respond ONLY in natural Hindi (हिन्दी Devanagari script) in 2 short sentences suitable for voice playback. "
        "Do NOT add English translations or markdown. If a Nutri-Grade (A/B/C/D) is given, mention the grade clearly."
    ),
}

GRADE_FALLBACK_MESSAGES: dict[OllamaLanguage, dict[str, str]] = {
    "en": {
        "A": "Nutri-Grade A — Great choice with very low sugar.",
        "B": "Nutri-Grade B — Good option with moderate sugar.",
        "C": "Nutri-Grade C — Consume in moderation due to higher sugar.",
        "D": "Nutri-Grade D — Limit intake due to high sugar content.",
    },
    "kn": {
        "A": "ನ್ಯೂಟ್ರಿ-ಗ್ರೇಡ್ A — ಕಡಿಮೆ ಸಕ್ಕರೆ ಇರುವ ಉತ್ತಮ ಆಯ್ಕೆ.",
        "B": "ನ್ಯೂಟ್ರಿ-ಗ್ರೇಡ್ B — ಮಧ್ಯಮ ಸಕ್ಕರೆ ಇರುವ ಒಳ್ಳೆಯ ಆಯ್ಕೆ.",
        "C": "ನ್ಯೂಟ್ರಿ-ಗ್ರೇಡ್ C — ಸಕ್ಕರೆ ಪ್ರಮಾಣ ಸ್ವಲ್ಪ ಹೆಚ್ಚಿದೆ, ಮಿತವಾಗಿ ಸೇವಿಸಿ.",
        "D": "ನ್ಯೂಟ್ರಿ-ಗ್ರೇಡ್ D — ಸಕ್ಕರೆ ಪ್ರಮಾಣ ಹೆಚ್ಚಾಗಿದೆ, ಇದನ್ನು ಕಡಿಮೆ ಸೇವಿಸಿ.",
    },
    "hi": {
        "A": "न्यूट्री-ग्रेड A — बहुत कम चीनी वाला बेहतरीन विकल्प।",
        "B": "न्यूट्री-ग्रेड B — मध्यम चीनी वाला अच्छा विकल्प।",
        "C": "न्यूट्री-ग्रेड C — चीनी अधिक होने के कारण इसे सीमित मात्रा में लें।",
        "D": "न्यूट्री-ग्रेड D — इसमें चीनी बहुत अधिक है, इसका सेवन कम करें।",
    },
}


async def get_ollama_status() -> OllamaAgentStatusResponse:
    settings = get_settings()
    base_url = settings.ollama_base_url.rstrip("/")
    installed: list[str] = []
    available = False
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            resp = await client.get(f"{base_url}/api/tags")
            resp.raise_for_status()
            data = resp.json()
            installed = [
                m.get("name", "")
                for m in data.get("models", [])
                if m.get("name") and "embed" not in m.get("name", "").lower()
            ]
            available = True
    except Exception:
        available = False

    selected_model = settings.ollama_model
    if installed and selected_model not in installed:
        selected_model = installed[0]

    return OllamaAgentStatusResponse(
        available=available,
        baseUrl=base_url,
        model=selected_model,
        installedModels=installed,
    )


def _format_nutri_grade_context(grade_info: NutriGradeLabelInfo | None) -> str:
    if not grade_info:
        return ""
    parts = [f"Nutri-Grade: {grade_info.grade}"]
    if grade_info.productName:
        parts.append(f"Product: {grade_info.productName}")
    if grade_info.score is not None:
        parts.append(f"Score: {grade_info.score}/100")
    if grade_info.sugarPercent is not None:
        parts.append(f"Sugar: {grade_info.sugarPercent}%")
    if grade_info.totalSugarG is not None:
        parts.append(f"Total Sugar: {grade_info.totalSugarG}g")
    if grade_info.servingSize:
        parts.append(f"Serving: {grade_info.servingSize}")
    return " | ".join(parts)


async def _call_ollama_chat(
    messages: list[dict[str, str]],
    preferred_model: str,
    base_url: str,
    timeout_s: float,
) -> tuple[str | None, str]:
    model_to_use = preferred_model
    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            resp = await client.post(
                f"{base_url}/api/chat",
                json={
                    "model": model_to_use,
                    "messages": messages,
                    "stream": False,
                    "keep_alive": "10m",
                    "options": {
                        "temperature": 0.2,
                        "num_predict": 100,
                        "num_ctx": 2048,
                    },
                },
            )
            if resp.status_code == 404:
                status = await get_ollama_status()
                if status.available and status.installedModels:
                    model_to_use = status.installedModels[0]
                    resp = await client.post(
                        f"{base_url}/api/chat",
                        json={
                            "model": model_to_use,
                            "messages": messages,
                            "stream": False,
                            "keep_alive": "10m",
                            "options": {
                                "temperature": 0.2,
                                "num_predict": 160,
                                "num_ctx": 2048,
                            },
                        },
                    )
            resp.raise_for_status()
            body = resp.json()
            answer = body.get("message", {}).get("content", "").strip()
            return (answer or None), model_to_use
    except Exception:
        return None, model_to_use


def _build_fallback_answer(
    language: OllamaLanguage,
    nutri_grade: NutriGradeLabelInfo | None,
    allergies: list[str],
    sources_snippets: str,
) -> str:
    grade_line = ""
    if nutri_grade:
        grade_msg = GRADE_FALLBACK_MESSAGES.get(language, GRADE_FALLBACK_MESSAGES["en"]).get(
            nutri_grade.grade, ""
        )
        sugar_txt = (
            f" ({nutri_grade.sugarPercent}% sugar)"
            if nutri_grade.sugarPercent is not None
            else ""
        )
        grade_line = f"{grade_msg}{sugar_txt} "

    if language == "kn":
        allergy_note = f"ನಿಮ್ಮ ಅಲರ್ಜಿಗಳನ್ನು ({', '.join(allergies)}) ಗಮನದಲ್ಲಿರಿಸಲಾಗಿದೆ. " if allergies else ""
        return f"{grade_line}{allergy_note}ಸ್ಥಳೀಯ Ollama ಮಾದರಿ ಲಭ್ಯವಿಲ್ಲದ ಕಾರಣ ವಿಶ್ವಾಸಾರ್ಹ ಪೋಷಣೆ ಮಾರ್ಗದರ್ಶಿ ನೀಡಲಾಗಿದೆ: {sources_snippets}".strip()

    if language == "hi":
        allergy_note = f"आपकी एलर्जी ({', '.join(allergies)}) का ध्यान रखा गया है। " if allergies else ""
        return f"{grade_line}{allergy_note}स्थानीय Ollama मॉडल उपलब्ध न होने के कारण विश्वसनीय पोषण जानकारी दी गई है: {sources_snippets}".strip()

    allergy_note = f"Respecting your allergies ({', '.join(allergies)}). " if allergies else ""
    return f"{grade_line}{allergy_note}{sources_snippets}".strip()


async def generate_ollama_chat_reply(
    payload: OllamaAgentChatRequest,
) -> OllamaAgentChatResponse:
    started = time.perf_counter()
    settings = get_settings()
    base_url = settings.ollama_base_url.rstrip("/")

    query_for_rag = payload.message
    if payload.nutriGrade and payload.nutriGrade.productName:
        query_for_rag = f"{payload.message} {payload.nutriGrade.productName} sugar label"
    sources = retrieve_relevant_sources(query_for_rag, top_k=2)

    context_block = "\n".join(
        f"- [{s.organization} | {s.title}]: {s.snippet}" for s in sources
    )
    user_ctx = (
        f"Dietary preferences: {', '.join(payload.userContext.dietaryPreferences) or 'none'}; "
        f"Allergies (strictly avoid): {', '.join(payload.userContext.allergies) or 'none'}; "
        f"Goals: {', '.join(payload.userContext.healthGoals) or 'general wellness'}."
    )
    attached_parts: list[str] = []
    if payload.userContext.attachedScanSummary:
        attached_parts.append(f"Scanned Product: {payload.userContext.attachedScanSummary}")
    if payload.userContext.attachedReportSummary:
        attached_parts.append(f"Lab Report: {payload.userContext.attachedReportSummary}")
    grade_ctx = _format_nutri_grade_context(payload.nutriGrade)
    if grade_ctx:
        attached_parts.append(grade_ctx)

    system_context = (
        f"{SYSTEM_GUARDRAIL}\n"
        f"{LANGUAGE_INSTRUCTIONS[payload.language]}\n"
        f"User context: {user_ctx}\n"
        f"{('Scan/Label Context: ' + ' ; '.join(attached_parts) + chr(10)) if attached_parts else ''}"
        f"Trusted references:\n{context_block}"
    )

    messages: list[dict[str, str]] = [
        {"role": "system", "content": system_context},
        *[
            {"role": h.role, "content": h.content[:400]}
            for h in payload.history[-4:]
        ],
        {"role": "user", "content": payload.message},
    ]

    answer, model_used = await _call_ollama_chat(
        messages=messages,
        preferred_model=settings.ollama_model,
        base_url=base_url,
        timeout_s=settings.ollama_timeout_seconds,
    )
    elapsed_ms = int((time.perf_counter() - started) * 1000)

    if answer:
        return OllamaAgentChatResponse(
            answer=answer,
            language=payload.language,
            modelUsed=model_used,
            responseTimeMs=elapsed_ms,
            usedOllama=True,
            nutriGrade=payload.nutriGrade,
            sources=sources,
        )

    snippets = " ".join(f"[{s.organization}] {s.snippet}" for s in sources)
    fallback = _build_fallback_answer(
        language=payload.language,
        nutri_grade=payload.nutriGrade,
        allergies=payload.userContext.allergies,
        sources_snippets=snippets,
    )
    return OllamaAgentChatResponse(
        answer=fallback,
        language=payload.language,
        modelUsed=model_used,
        responseTimeMs=elapsed_ms,
        usedOllama=False,
        nutriGrade=payload.nutriGrade,
        sources=sources,
    )


async def generate_ollama_scan_grade_reply(
    payload: OllamaAgentScanGradeRequest,
) -> OllamaAgentChatResponse:
    grade_ctx = _format_nutri_grade_context(payload.nutriGrade)
    if payload.language == "kn":
        prompt = (
            f"ಈ ಆಹಾರದ ಸ್ಕ್ಯಾನ್ ವಿವರ: {grade_ctx}. "
            "ದಯವಿಟ್ಟು ಕನ್ನಡದಲ್ಲಿಯೇ 2 ಚಿಕ್ಕ ವಾಕ್ಯಗಳಲ್ಲಿ ನ್ಯೂಟ್ರಿ-ಗ್ರೇಡ್ ಮತ್ತು ಸಕ್ಕರೆ ಪ್ರಮಾಣವನ್ನು ವಿವರಿಸಿ, ಒಂದು ಸಲಹೆ ನೀಡಿ."
        )
    elif payload.language == "hi":
        prompt = (
            f"इस उत्पाद का स्कैन विवरण: {grade_ctx}. "
            "कृपया केवल हिन्दी में 2 छोटे वाक्यों में न्यूट्री-ग्रेड और चीनी प्रतिशत बताएं और एक सुझाव दें।"
        )
    else:
        prompt = (
            f"Give a quick voice-friendly label & Nutri-Grade summary for this scanned food: {grade_ctx}. "
            "Mention the Nutri-Grade letter, sugar percentage, and one practical tip."
        )
    chat_req = OllamaAgentChatRequest(
        message=prompt,
        language=payload.language,
        userContext=payload.userContext,
        history=[],
        nutriGrade=payload.nutriGrade,
    )
    return await generate_ollama_chat_reply(chat_req)
