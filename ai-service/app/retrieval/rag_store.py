import re
from app.schemas.models import ChatSourceItem

TRUSTED_CORPUS: list[ChatSourceItem] = [
    ChatSourceItem(
        title="Healthy Diet Fact Sheet — Sugars, Fats & Salt",
        organization="WHO",
        snippet=(
            "Limit free sugars to less than 10% of total energy intake (ideally under 5%), "
            "keep saturated fats below 10%, avoid industrial trans fats, and limit salt to under 5 g/day (about 2,000 mg sodium)."
        ),
    ),
    ChatSourceItem(
        title="How to Understand and Use the Nutrition Facts Label",
        organization="FDA",
        snippet=(
            "Always check serving size and servings per container first. Use % Daily Value as a quick guide: "
            "5% DV or less is low, and 20% DV or more is high for nutrients like added sugars, sodium, and saturated fat."
        ),
    ),
    ChatSourceItem(
        title="Protein, Fiber, and Whole-Food Nutrient Density",
        organization="USDA FoodData Central",
        snippet=(
            "Legumes, oats, dairy or fortified soy, seeds, vegetables, and lean proteins support satiety and micronutrient adequacy "
            "when balanced across daily meals."
        ),
    ),
    ChatSourceItem(
        title="Adult BMI Screening Classification",
        organization="WHO",
        snippet=(
            "BMI is a simple screening index (kg/m^2): under 18.5 underweight, 18.5–24.9 normal range, "
            "25.0–29.9 overweight, 30.0+ obesity. It does not directly measure body fat or diagnose illness."
        ),
    ),
    ChatSourceItem(
        title="Dietary Guidelines for Indians — Balanced Plate & Millets",
        organization="ICMR-NIN",
        snippet=(
            "Combine whole grains or millets (ragi, jowar, bajra) with pulses/legumes, seasonal vegetables, "
            "and curd for complete amino acid balance, dietary fiber, and steady glycemic control."
        ),
    ),
    ChatSourceItem(
        title="Packaged Food Label Reading & Ultra-Processed Limits",
        organization="ICMR-NIN",
        snippet=(
            "Check ingredient order, added sugars, sodium, and palm or hydrogenated oils on packaged snacks. "
            "Limit salt to <= 5 g/day and prefer minimally processed whole foods."
        ),
    ),
]


def retrieve_relevant_sources(query: str, top_k: int = 2) -> list[ChatSourceItem]:
    tokens = set(re.findall(r"[a-z]{3,}", query.lower()))
    if not tokens:
        return TRUSTED_CORPUS[:top_k]

    scored: list[tuple[int, ChatSourceItem]] = []
    for item in TRUSTED_CORPUS:
        haystack = f"{item.title} {item.organization} {item.snippet}".lower()
        overlap = sum(1 for tok in tokens if tok in haystack)
        scored.append((overlap, item))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    selected = [item for score, item in scored if score > 0][:top_k]
    return selected if selected else TRUSTED_CORPUS[:top_k]
