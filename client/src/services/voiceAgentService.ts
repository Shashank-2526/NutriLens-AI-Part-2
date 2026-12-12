import { apiClient } from './apiClient'

export type VoiceLang = 'en' | 'hi' | 'kn'

export interface ClinicalGuidance {
  doctorType: string
  urgency: 'Routine' | 'Prompt'
  supplementOptions: string[]
  dietaryAction: string
  disclaimer: string
}

export interface VoiceAgentReply {
  reply: string
  language: VoiceLang
  model: string
  latencyMs: number
  matchedFoods?: Array<{
    name: string
    quantity: number
    calories: number
    proteinG: number
  }>
  clinicalGuidance?: ClinicalGuidance
}

const LOCAL_FOODS = [
  {
    name: 'Idli',
    hiName: 'इडली',
    knName: 'ಇಡ್ಲಿ',
    aliases: ['idli', 'idlis', 'इडली', 'ಇಡ್ಲಿ'],
    calories: 58,
    proteinG: 2.0,
    carbsG: 11.8,
    fatG: 0.3,
    fiberG: 0.8,
  },
  {
    name: 'Sambar',
    hiName: 'सांभर',
    knName: 'ಸಾಂಬಾರ್',
    aliases: ['sambar', 'सांभर', 'ಸಾಂಬಾರ್'],
    calories: 112,
    proteinG: 4.8,
    carbsG: 16.5,
    fatG: 2.8,
    fiberG: 3.4,
  },
  {
    name: 'Masala Dosa',
    hiName: 'मसाला डोसा',
    knName: 'ಮಸಾಲೆ ದೋಸೆ',
    aliases: ['dosa', 'masala dosa', 'डोसा', 'ದೋಸೆ'],
    calories: 250,
    proteinG: 5.8,
    carbsG: 38.0,
    fatG: 8.2,
    fiberG: 2.9,
  },
  {
    name: 'Rolled Oats',
    hiName: 'ओट्स',
    knName: 'ಓಟ್ಸ್',
    aliases: ['oats', 'oatmeal', 'rolled oats', 'ओट्स', 'ಓಟ್ಸ್'],
    calories: 152,
    proteinG: 5.4,
    carbsG: 27.0,
    fatG: 2.8,
    fiberG: 4.2,
  },
  {
    name: 'Chickpea Quinoa Bowl',
    hiName: 'छोले क्विनोआ बाउल',
    knName: 'ಕಡಲೆ ಕ್ವಿನೋವಾ ಬೌಲ್',
    aliases: ['chickpea', 'quinoa', 'chana', 'chole', 'छोले'],
    calories: 420,
    proteinG: 18.0,
    carbsG: 54.0,
    fatG: 14.0,
    fiberG: 11.0,
  },
  {
    name: 'Paneer Tikka',
    hiName: 'पनीर टिक्का',
    knName: 'ಪನೀರ್ ಟಿಕ್ಕಾ',
    aliases: ['paneer', 'पनीर', 'ಪನೀರ್'],
    calories: 265,
    proteinG: 18.3,
    carbsG: 4.5,
    fatG: 19.5,
    fiberG: 0.5,
  },
  {
    name: 'Roti / Chapati',
    hiName: 'रोटी',
    knName: 'ರೊಟ್ಟಿ',
    aliases: ['roti', 'rotis', 'chapati', 'phulka', 'रोटी', 'ರೊಟ್ಟಿ'],
    calories: 104,
    proteinG: 3.3,
    carbsG: 20.5,
    fatG: 1.1,
    fiberG: 2.7,
  },
  {
    name: 'Almonds',
    hiName: 'बादाम',
    knName: 'ಬಾದಾಮಿ',
    aliases: ['almond', 'almonds', 'बादाम', 'ಬಾದಾಮಿ'],
    calories: 82,
    proteinG: 3.0,
    carbsG: 3.0,
    fatG: 7.1,
    fiberG: 1.8,
  },
]

const NUMBER_WORDS: Record<string, number> = {
  one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, half: 0.5,
  ek: 1, एक: 1, do: 2, दो: 2, teen: 3, तीन: 3, char: 4, चार: 4,
  ondu: 1, ಒಂದು: 1, eradu: 2, ಎರಡು: 2, mooru: 3, ಮೂರು: 3, nalku: 4, ನಾಲ್ಕು: 4,
}

function extractQty(text: string, keyword: string): number {
  const lower = text.toLowerCase()
  const idx = lower.indexOf(keyword.toLowerCase())
  if (idx === -1) return 1
  const prefix = lower.slice(Math.max(0, idx - 22), idx).trim()
  const tokens = prefix.split(/\s+/)
  const last = tokens[tokens.length - 1] || ''
  const num = Number.parseFloat(last)
  if (!Number.isNaN(num) && num > 0 && num <= 20) return num
  return NUMBER_WORDS[last] ?? 1
}

function runLocalVoiceFallback(message: string, language: VoiceLang): VoiceAgentReply {
  const start = performance.now()
  const lang: VoiceLang = /[\u0900-\u097F]/.test(message)
    ? 'hi'
    : /[\u0C80-\u0CFF]/.test(message)
      ? 'kn'
      : language
  const lower = message.toLowerCase()

  const matched = LOCAL_FOODS.flatMap((food) => {
    const hit = food.aliases.find(
      (a) => lower.includes(a.toLowerCase()) || message.includes(a),
    )
    if (!hit) return []
    const quantity = extractQty(message, hit)
    return [
      {
        food,
        quantity,
        calories: Math.round(food.calories * quantity),
        proteinG: Math.round(food.proteinG * quantity * 10) / 10,
        carbsG: Math.round(food.carbsG * quantity * 10) / 10,
        fatG: Math.round(food.fatG * quantity * 10) / 10,
        fiberG: Math.round(food.fiberG * quantity * 10) / 10,
      },
    ]
  })

  if (matched.length > 0) {
    const totals = matched.reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        proteinG: Math.round((acc.proteinG + m.proteinG) * 10) / 10,
        carbsG: Math.round((acc.carbsG + m.carbsG) * 10) / 10,
        fatG: Math.round((acc.fatG + m.fatG) * 10) / 10,
        fiberG: Math.round((acc.fiberG + m.fiberG) * 10) / 10,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
    )

    const reply =
      lang === 'hi'
        ? `${matched.map((m) => `${m.quantity} ${m.food.hiName} (${m.calories} kcal)`).join(', ')}। कुल: ${totals.calories} कैलोरी, ${totals.proteinG}g प्रोटीन, ${totals.carbsG}g कार्ब्स, ${totals.fatG}g फैट।`
        : lang === 'kn'
          ? `${matched.map((m) => `${m.quantity} ${m.food.knName} (${m.calories} kcal)`).join(', ')}. ಒಟ್ಟು: ${totals.calories} ಕ್ಯಾಲೋರಿ, ${totals.proteinG}g ಪ್ರೋಟೀನ್, ${totals.carbsG}g ಕಾರ್ಬ್ಸ್, ${totals.fatG}g ಕೊಬ್ಬು.`
          : `${matched.map((m) => `${m.quantity}x ${m.food.name} (${m.calories} kcal)`).join(', ')}. Total: ${totals.calories} kcal · ${totals.proteinG}g protein · ${totals.carbsG}g carbs · ${totals.fatG}g fat · ${totals.fiberG}g fibre.`

    return {
      reply,
      language: lang,
      model: 'nutrivoice-local-instant',
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      matchedFoods: matched.map((m) => ({
        name: m.food.name,
        quantity: m.quantity,
        calories: m.calories,
        proteinG: m.proteinG,
      })),
    }
  }

  if (lower.includes('vitamin d') || lower.includes('22 ng') || lower.includes('bone')) {
    return {
      reply:
        'Vitamin D at 22 ng/mL is mildly insufficient (optimal: 30–100 ng/mL). Alongside morning sunlight and fortified foods, a clinician typically evaluates Cholecalciferol (Vitamin D3) supplementation.',
      language: lang,
      model: 'nutrivoice-clinical-instant',
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      clinicalGuidance: {
        doctorType: 'General Physician or Endocrinologist',
        urgency: 'Routine',
        supplementOptions: [
          'Cholecalciferol (Vitamin D3) 1,000–2,000 IU daily or clinician-prescribed 60,000 IU weekly',
          'Take with a healthy-fat meal (e.g. almonds or yogurt) for better absorption',
        ],
        dietaryAction: '15–20 min morning sun exposure + fortified milk/yogurt.',
        disclaimer: 'Educational guidance only — confirm exact dosage with your doctor.',
      },
    }
  }

  if (lower.includes('haemoglobin') || lower.includes('hemoglobin') || lower.includes('iron') || lower.includes('anemia') || lower.includes('fatigue')) {
    return {
      reply:
        'Low haemoglobin or persistent fatigue often points to iron, folate, or B12 depletion. Pair iron-rich meals (chana masala, spinach, lentils) with Vitamin C and review your CBC + ferritin with a doctor.',
      language: lang,
      model: 'nutrivoice-clinical-instant',
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      clinicalGuidance: {
        doctorType: 'General Physician or Hematologist',
        urgency: 'Prompt',
        supplementOptions: [
          'Ferrous Ascorbate or Ferrous Bisglycinate + Folic Acid (if lab-confirmed iron deficiency)',
          'Pair with Vitamin C (lemon/amla) and avoid tea/coffee within 1 hour of iron',
        ],
        dietaryAction: 'Include Chana Masala, quinoa, pumpkin seeds, and citrus-dressed greens.',
        disclaimer: 'Never self-start high-dose iron without a ferritin/CBC check.',
      },
    }
  }

  if (lower.includes('hba1c') || lower.includes('glucose') || lower.includes('sugar') || lower.includes('diabetes')) {
    return {
      reply:
        'Fasting glucose (normal 70–99 mg/dL) and HbA1c (<5.7%) measure glycemic control. Focus on low-GI, high-fibre meals and consult a specialist if readings stay elevated.',
      language: lang,
      model: 'nutrivoice-clinical-instant',
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      clinicalGuidance: {
        doctorType: 'Endocrinologist / Diabetologist',
        urgency: 'Prompt',
        supplementOptions: [
          'Physician-evaluated glycemic therapy (e.g. Metformin) when clinically indicated',
          'Soluble fibre (beta-glucan oats / psyllium husk) before carb-heavy meals',
        ],
        dietaryAction: 'Swap sweetened granola for Wholegrain Rolled Oats (93/100) and walk 15 min after meals.',
        disclaimer: 'Medication changes must always be supervised by your physician.',
      },
    }
  }

  if (lower.includes('vitamin b') || lower.includes('b12') || lower.includes('tingling') || lower.includes('numbness')) {
    return {
      reply:
        'Low Vitamin B (especially B12, B6, or folate) can cause fatigue, low mood, or tingling. Vegetarian sources include fermented idli/dosa, paneer, yogurt, nutritional yeast, whole grains, and leafy greens.',
      language: lang,
      model: 'nutrivoice-clinical-instant',
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      clinicalGuidance: {
        doctorType: 'General Physician or Neurologist (if tingling/numbness)',
        urgency: 'Routine',
        supplementOptions: [
          'Methylcobalamin (Vitamin B12) 500–1,500 mcg or B-Complex (B1, B6, B9, B12)',
          'Fortified nutritional yeast, dairy paneer, and yogurt',
        ],
        dietaryAction: 'Include fermented foods, paneer, and fortified dairy daily.',
        disclaimer: 'Confirm B12 & folate levels with a clinician.',
      },
    }
  }

  if (lower.includes('acidity') || lower.includes('bloat') || lower.includes('reflux') || lower.includes('stomach')) {
    return {
      reply:
        'Frequent acidity or bloating improves with smaller, earlier dinners, fermented foods like steamed idli, and avoiding late-night fried snacks.',
      language: lang,
      model: 'nutrivoice-clinical-instant',
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      clinicalGuidance: {
        doctorType: 'Gastroenterologist',
        urgency: 'Routine',
        supplementOptions: [
          'Short-term OTC alginate/antacid or clinician-guided PPI if symptoms persist >2 weeks',
          'Probiotic yogurt / fermented batter foods',
        ],
        dietaryAction: 'Eat dinner 2.5–3 hours before sleep; choose Steamed Idli with Sambar.',
        disclaimer: 'Seek prompt care for severe abdominal pain or persistent reflux.',
      },
    }
  }

  let reply =
    'Ask me about any meal (e.g. "2 idlis and 1 bowl sambar"), a food label score, or a lab marker like Vitamin D, Haemoglobin, B12, or HbA1c—I will give you a quick breakdown plus doctor & supplement guidance.'
  if (lower.includes('granola') || lower.includes('49/100') || lower.includes('65/100')) {
    reply =
      'Honey Nut Granola scores 49/100 (Grade D) mainly because 18% of its weight comes from added glucose & honey syrup (~9.8g added sugar per 45g serving) plus refined palmolein oil. Swap to Wholegrain Rolled Oats (93/100) for sustained energy.'
  } else if (lower.includes('compare') || lower.includes('cereal')) {
    reply =
      'Wholegrain Rolled Oats (93/100, 0g added sugar, 10.5g fibre/100g) beats Honey Nut Granola (49/100, 21.8g added sugar/100g) for steady blood sugar and higher satiety.'
  } else if (lower.includes('snack') || lower.includes('healthier') || lower.includes('alternative')) {
    reply =
      'Try Dry Roasted Almonds (82/100, 6g protein per 28g) or a Fresh Fruit & Yogurt Bowl (240 kcal, 13g protein) instead of sweetened granola.'
  } else if (lower.includes('ingredient')) {
    reply =
      'Ingredients are listed heaviest-first. Watch for free sugars (glucose syrup, honey, invert sugar) or palmolein oil in the top three items—whole grains, nuts, and pulses at the top indicate cleaner nutrition.'
  } else if (lang === 'hi') {
    reply =
      'मैं न्यूट्रीवॉइस हूँ! मुझसे किसी भी भोजन (जैसे "2 इडली और 1 कटोरी सांभर"), विटामिन D, हीमोग्लोबिन या डॉक्टर परामर्श के बारे में पूछें।'
  } else if (lang === 'kn') {
    reply =
      'ನಾನು ನ್ಯೂಟ್ರಿವಾಯ್ಸ್! ನೀವು ತಿಂದ ಆಹಾರ (ಉದಾ: "2 ಇಡ್ಲಿ ಮತ್ತು 1 ಬೌಲ್ ಸಾಂಬಾರ್"), ವಿಟಮಿನ್ D, ಹಿಮೋಗ್ಲೋಬಿನ್ ಅಥವಾ ವೈದ್ಯರ ಸಲಹೆಯ ಬಗ್ಗೆ ಕೇಳಿ.'
  }

  return {
    reply,
    language: lang,
    model: 'nutrivoice-local-instant',
    latencyMs: Math.max(1, Math.round(performance.now() - start)),
  }
}

export function sanitizePlainText(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/gs, '$1')
    .replace(/__(.+?)__/gs, '$1')
    .replace(/^\s*[*•-]\s+/gm, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export async function askVoiceNutritionAgent(
  message: string,
  language: VoiceLang = 'en',
  labContext?: string,
): Promise<VoiceAgentReply> {
  try {
    const res = await apiClient.post<{ success: boolean; data: VoiceAgentReply }>(
      '/voice-agent/chat',
      { message, language, labContext },
      { timeout: 22000 },
    )
    if (res.data?.success && res.data.data?.reply) {
      return {
        ...res.data.data,
        reply: sanitizePlainText(res.data.data.reply),
      }
    }
  } catch {
    // Backend unavailable or timed out — use instant deterministic local engine
  }
  return runLocalVoiceFallback(message, language)
}

export async function analyzeImageWithVoiceAgent(
  imageBase64: string,
  prompt: string,
  language: VoiceLang = 'en',
): Promise<VoiceAgentReply> {
  try {
    const res = await apiClient.post<{ success: boolean; data: VoiceAgentReply }>(
      '/voice-agent/vision',
      { imageBase64, prompt, language },
      { timeout: 20000 },
    )
    if (res.data?.success && res.data.data?.reply) {
      return {
        ...res.data.data,
        reply: sanitizePlainText(res.data.data.reply),
      }
    }
  } catch {
    // Fallback if backend is offline
  }
  return {
    reply:
      language === 'hi'
        ? 'छवि प्राप्त हुई। सटीक विश्लेषण के लिए कृपया NutriLens सर्वर चालू करें या भोजन का नाम बताएं।'
        : language === 'kn'
          ? 'ಚಿತ್ರವನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ನಿಖರವಾದ ವಿಶ್ಲೇಷಣೆಗಾಗಿ ದಯವಿಟ್ಟು ಆಹಾರದ ಹೆಸರನ್ನು ಹೇಳಿ.'
          : 'Image captured! Start the NutriLens server with Ollama (gemma4:e2b) for live visual food & label analysis.',
    language,
    model: 'nutrivoice-vision-offline',
    latencyMs: 1,
  }
}

export interface IndianFoodSearchResult {
  barcode: string
  name: string
  brand: string
  servingSize: string
  calories: number | null
  proteinG: number | null
  carbsG: number | null
  fatG: number | null
  sugarG: number | null
  fiberG?: number | null
  saturatedFatG?: number | null
  sodiumMg: number | null
  grade?: string
  score?: number
  imageUrl?: string
  source: string
}

export function toProductScanItem(
  item: IndianFoodSearchResult,
  fallbackImage: string,
): {
  id: string
  name: string
  brand: string
  score: number
  grade: 'A' | 'B' | 'C' | 'D'
  retailer: 'Amazon' | 'Flipkart' | 'Blinkit'
  price: string
  image: string
  servingSize: string
  perServing: {
    calories: number
    protein: number
    carbs: number
    sugar: number
    addedSugar: number
    fat: number
    satFat: number
    fiber: number
    sodiumMg: number
  }
  per100g: {
    calories: number
    protein: number
    carbs: number
    sugar: number
    addedSugar: number
    fat: number
    satFat: number
    fiber: number
    sodiumMg: number
  }
  scoreDrivers: Array<{
    label: string
    impact: string
    percent: number
    tone: 'sage' | 'sand' | 'clay'
  }>
  ingredients: Array<{
    name: string
    note: string
    status: 'good' | 'moderate' | 'watch'
  }>
} {
  const calories = item.calories ?? 0
  const protein = item.proteinG ?? 0
  const carbs = item.carbsG ?? 0
  const sugar = item.sugarG ?? 0
  const fat = item.fatG ?? 0
  const satFat = item.saturatedFatG ?? Math.round(fat * 0.25 * 10) / 10
  const fiber = item.fiberG ?? 0
  const sodiumMg = item.sodiumMg ?? 0

  let score = item.score ?? 72
  if (item.score === undefined) {
    if (protein >= 10) score += 10
    if (fiber >= 4) score += 10
    if (sugar > 10) score -= Math.min(25, Math.round((sugar - 10) * 1.4))
    if (satFat > 4) score -= Math.min(15, Math.round((satFat - 4) * 2))
    if (sodiumMg > 350) score -= Math.min(20, Math.round((sodiumMg - 350) / 30))
    score = Math.max(20, Math.min(98, score))
  }

  const grade: 'A' | 'B' | 'C' | 'D' =
    item.grade === 'A' || item.grade === 'B' || item.grade === 'C' || item.grade === 'D'
      ? item.grade
      : score >= 80
        ? 'A'
        : score >= 65
          ? 'B'
          : score >= 50
            ? 'C'
            : 'D'

  const slug = (item.barcode || item.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

  const metrics = {
    calories,
    protein,
    carbs,
    sugar,
    addedSugar: Math.round(sugar * 0.6 * 10) / 10,
    fat,
    satFat,
    fiber,
    sodiumMg,
  }

  return {
    id: `dataset-${slug}`,
    name: item.name,
    brand: `${item.brand} (${item.source === 'usda-fdc' ? 'USDA FDC' : 'Open Food Facts'})`,
    score,
    grade,
    retailer: 'Blinkit',
    price: 'Verified Dataset',
    image: item.imageUrl || fallbackImage,
    servingSize: item.servingSize || '100 g',
    perServing: metrics,
    per100g: metrics,
    scoreDrivers: [
      {
        label: 'Protein & Fibre',
        impact: protein >= 8 || fiber >= 3 ? '+Positive' : 'Moderate',
        percent: Math.min(95, Math.round((protein * 4 + fiber * 6))),
        tone: protein >= 8 || fiber >= 3 ? 'sage' : 'sand',
      },
      {
        label: 'Total Sugar',
        impact: sugar > 12 ? '-High sugar' : sugar > 5 ? 'Moderate' : 'Low sugar',
        percent: Math.min(95, Math.round(sugar * 4)),
        tone: sugar > 12 ? 'clay' : sugar > 5 ? 'sand' : 'sage',
      },
      {
        label: 'Sodium',
        impact: sodiumMg > 400 ? '-High sodium' : 'Balanced',
        percent: Math.min(95, Math.round(sodiumMg / 8)),
        tone: sodiumMg > 400 ? 'clay' : 'sage',
      },
    ],
    ingredients: [
      {
        name: `Dataset Source: ${item.source === 'usda-fdc' ? 'USDA FoodData Central' : 'Open Food Facts'}`,
        note: `Barcode / ID: ${item.barcode || 'N/A'} · Serving: ${item.servingSize}`,
        status: 'good',
      },
    ],
  }
}

export async function searchIndianFoods(
  query: string,
): Promise<IndianFoodSearchResult[]> {
  try {
    const res = await apiClient.get<{
      success: boolean
      data: { items: IndianFoodSearchResult[] }
    }>('/nutriscan/search', { params: { q: query }, timeout: 8000 })
    if (res.data?.success && Array.isArray(res.data.data?.items)) {
      return res.data.data.items
    }
  } catch {
    // Fallback below
  }
  return []
}

export function speakInLanguage(text: string, lang: VoiceLang): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const cleanText = sanitizePlainText(text)
  const utter = new SpeechSynthesisUtterance(cleanText)
  const targetLocale =
    lang === 'hi' ? 'hi-IN' : lang === 'kn' ? 'kn-IN' : 'en-IN'
  utter.lang = targetLocale
  utter.rate = 1.02

  const voices = window.speechSynthesis.getVoices()
  const exact = voices.find((v) =>
    v.lang.toLowerCase().startsWith(targetLocale.toLowerCase()),
  )
  const langPrefix = voices.find((v) =>
    v.lang.toLowerCase().startsWith(lang.toLowerCase()),
  )
  if (exact) utter.voice = exact
  else if (langPrefix) utter.voice = langPrefix

  window.speechSynthesis.speak(utter)
}
