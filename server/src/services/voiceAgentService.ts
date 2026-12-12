import axios from 'axios'
import mongoose from 'mongoose'
import { ChatSessionModel } from '../models/ChatSession.js'

export type VoiceLang = 'en' | 'hi' | 'kn'

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/chat'
const OLLAMA_TEXT_MODEL = process.env.OLLAMA_TEXT_MODEL || 'gemma3:1b'
const OLLAMA_VISION_MODEL = process.env.OLLAMA_VISION_MODEL || 'gemma4:e2b'

export function warmUpOllamaModel(): void {
  void axios
    .post(
      OLLAMA_URL,
      {
        model: OLLAMA_TEXT_MODEL,
        stream: false,
        keep_alive: '30m',
        options: { num_predict: 1 },
        messages: [{ role: 'user', content: 'hi' }],
      },
      { timeout: 25000 },
    )
    .then(() => {
      console.log(`Ollama model ${OLLAMA_TEXT_MODEL} warmed up (keep_alive: 30m).`)
    })
    .catch(() => {
      // Ollama optional; deterministic engine still handles queries
    })
}

export interface ClinicalGuidance {
  doctorType: string
  urgency: 'Routine' | 'Prompt'
  supplementOptions: string[]
  dietaryAction: string
  disclaimer: string
}

export interface VoiceAgentResponse {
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

interface FoodNutritionEntry {
  name: string
  hiName: string
  knName: string
  aliases: string[]
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  fiberG: number
}

const VERIFIED_FOODS: FoodNutritionEntry[] = [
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

export function sanitizePlainText(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/gs, '$1')
    .replace(/__(.+?)__/gs, '$1')
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,!?;:]|$)/g, '$1$2')
    .replace(/^\s*[*•-]\s+/gm, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function detectVoiceLanguage(text: string, preferred: VoiceLang = 'en'): VoiceLang {
  if (/[\u0900-\u097F]/.test(text)) return 'hi'
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn'
  return preferred
}

function extractQuantity(text: string, keyword: string): number {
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

export function runQuickVoiceAgent(
  message: string,
  preferredLanguage: VoiceLang = 'en',
): VoiceAgentResponse {
  const start = Date.now()
  const lang = detectVoiceLanguage(message, preferredLanguage)
  const lower = message.toLowerCase()

  // 1. Instant verified food & quantity calculation
  const matched = VERIFIED_FOODS.flatMap((food) => {
    const hit = food.aliases.find(
      (alias) => lower.includes(alias.toLowerCase()) || message.includes(alias),
    )
    if (!hit) return []
    const quantity = extractQuantity(message, hit)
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
        ? `${matched.map((m) => `${m.quantity} ${m.food.hiName} (${m.calories} kcal)`).join(', ')}। कुल: ${totals.calories} कैलोरी, ${totals.proteinG}g प्रोटीन, ${totals.carbsG}g कार्ब्स, ${totals.fatG}g फैट और ${totals.fiberG}g फाइबर।`
        : lang === 'kn'
          ? `${matched.map((m) => `${m.quantity} ${m.food.knName} (${m.calories} kcal)`).join(', ')}. ಒಟ್ಟು: ${totals.calories} ಕ್ಯಾಲೋರಿ, ${totals.proteinG}g ಪ್ರೋಟೀನ್, ${totals.carbsG}g ಕಾರ್ಬ್ಸ್, ${totals.fatG}g ಕೊಬ್ಬು ಮತ್ತು ${totals.fiberG}g ಫೈಬರ್.`
          : `${matched.map((m) => `${m.quantity}x ${m.food.name} (${m.calories} kcal)`).join(', ')}. Total: ${totals.calories} kcal · ${totals.proteinG}g protein · ${totals.carbsG}g carbs · ${totals.fatG}g fat · ${totals.fiberG}g fibre.`

    return {
      reply,
      language: lang,
      model: 'nutrivoice-verified-engine',
      latencyMs: Math.max(1, Date.now() - start),
      matchedFoods: matched.map((m) => ({
        name: m.food.name,
        quantity: m.quantity,
        calories: m.calories,
        proteinG: m.proteinG,
      })),
    }
  }

  // 2. Clinical / Lab / Supplement / Doctor Specialist Guidance
  if (lower.includes('vitamin d') || lower.includes('22 ng') || lower.includes('bone')) {
    return {
      reply:
        'Vitamin D at 22 ng/mL is mildly insufficient (optimal: 30–100 ng/mL). Alongside morning sunlight and fortified foods, a clinician typically evaluates Cholecalciferol (Vitamin D3) supplementation.',
      language: lang,
      model: 'nutrivoice-clinical-engine',
      latencyMs: Math.max(1, Date.now() - start),
      clinicalGuidance: {
        doctorType: 'General Physician or Endocrinologist',
        urgency: 'Routine',
        supplementOptions: [
          'Cholecalciferol (Vitamin D3) 1,000–2,000 IU daily maintenance or clinician-prescribed 60,000 IU weekly',
          'Take with a healthy-fat meal (e.g. almonds or yogurt) for better absorption',
        ],
        dietaryAction: '15–20 min morning sun exposure + fortified milk/yogurt or UV-exposed mushrooms.',
        disclaimer: 'Educational guidance only — confirm exact dosage with your doctor.',
      },
    }
  }

  if (lower.includes('haemoglobin') || lower.includes('hemoglobin') || lower.includes('iron') || lower.includes('anemia') || lower.includes('fatigue')) {
    return {
      reply:
        'Low haemoglobin or persistent fatigue often points to iron, folate, or B12 depletion. Pair iron-rich meals (chana masala, spinach, lentils) with Vitamin C and review your CBC + ferritin with a doctor.',
      language: lang,
      model: 'nutrivoice-clinical-engine',
      latencyMs: Math.max(1, Date.now() - start),
      clinicalGuidance: {
        doctorType: 'General Physician or Hematologist',
        urgency: 'Prompt',
        supplementOptions: [
          'Ferrous Ascorbate or Ferrous Bisglycinate + Folic Acid (only if lab-confirmed iron deficiency)',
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
      model: 'nutrivoice-clinical-engine',
      latencyMs: Math.max(1, Date.now() - start),
      clinicalGuidance: {
        doctorType: 'Endocrinologist / Diabetologist',
        urgency: 'Prompt',
        supplementOptions: [
          'Physician-evaluated glycemic medication (e.g. Metformin) when clinically indicated',
          'Soluble fibre (beta-glucan oats / psyllium husk) before carb-heavy meals',
        ],
        dietaryAction: 'Swap sweetened granola for Wholegrain Rolled Oats (93/100) and walk 15 min after meals.',
        disclaimer: 'Medication changes must always be supervised by your physician.',
      },
    }
  }

  if (lower.includes('b12') || lower.includes('tingling') || lower.includes('numbness')) {
    return {
      reply:
        'Vitamin B12 supports nerve health and red blood cell formation—vegetarians should monitor B12 levels annually.',
      language: lang,
      model: 'nutrivoice-clinical-engine',
      latencyMs: Math.max(1, Date.now() - start),
      clinicalGuidance: {
        doctorType: 'General Physician or Neurologist (if tingling/numbness)',
        urgency: 'Routine',
        supplementOptions: [
          'Methylcobalamin (Vitamin B12) 500–1,500 mcg oral/sublingual',
          'Fortified nutritional yeast, dairy paneer, and yogurt',
        ],
        dietaryAction: 'Include fermented foods, paneer, and fortified dairy daily.',
        disclaimer: 'Confirm B12 & homocysteine levels with a clinician.',
      },
    }
  }

  if (lower.includes('acidity') || lower.includes('bloat') || lower.includes('reflux') || lower.includes('stomach')) {
    return {
      reply:
        'Frequent acidity or bloating improves with smaller, earlier dinners, fermented foods like steamed idli, and avoiding late-night fried snacks.',
      language: lang,
      model: 'nutrivoice-clinical-engine',
      latencyMs: Math.max(1, Date.now() - start),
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

  // 3. General nutrition & product score Q&A
  let reply =
    'Ask me about any meal (e.g. "2 idlis and 1 bowl sambar"), a food label score, or a lab marker like Vitamin D, Haemoglobin, B12, or HbA1c—I will give you a quick breakdown plus doctor & supplement guidance.'
  if (lower.includes('granola') || lower.includes('49/100') || lower.includes('65/100')) {
    reply =
      'Honey Nut Granola scores 49/100 (Grade D) mainly because 18% of its weight comes from added glucose & honey syrup (~9.8g added sugar per 45g serving) plus refined palmolein oil. Swap to Wholegrain Rolled Oats (93/100) with fresh berries.'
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
    model: 'nutrivoice-verified-engine',
    latencyMs: Math.max(1, Date.now() - start),
  }
}

function detectClinicalGuidance(lower: string): ClinicalGuidance | undefined {
  if (lower.includes('vitamin d') || lower.includes('22 ng') || lower.includes('bone')) {
    return {
      doctorType: 'General Physician or Endocrinologist',
      urgency: 'Routine',
      supplementOptions: [
        'Cholecalciferol (Vitamin D3) 1,000–2,000 IU daily or clinician-prescribed 60,000 IU weekly',
        'Take with a healthy-fat meal for better absorption',
      ],
      dietaryAction: '15–20 min morning sun exposure + fortified milk/yogurt.',
      disclaimer: 'Educational guidance only — confirm exact dosage with your doctor.',
    }
  }
  if (lower.includes('haemoglobin') || lower.includes('hemoglobin') || lower.includes('iron') || lower.includes('anemia') || lower.includes('fatigue')) {
    return {
      doctorType: 'General Physician or Hematologist',
      urgency: 'Prompt',
      supplementOptions: [
        'Ferrous Ascorbate or Ferrous Bisglycinate + Folic Acid (if lab-confirmed)',
        'Pair with Vitamin C (lemon/amla); avoid tea/coffee within 1 hr',
      ],
      dietaryAction: 'Include Chana Masala, quinoa, pumpkin seeds, and citrus-dressed greens.',
      disclaimer: 'Never self-start high-dose iron without a ferritin/CBC check.',
    }
  }
  if (lower.includes('hba1c') || lower.includes('glucose') || lower.includes('sugar') || lower.includes('diabetes')) {
    return {
      doctorType: 'Endocrinologist / Diabetologist',
      urgency: 'Prompt',
      supplementOptions: [
        'Physician-evaluated glycemic therapy when clinically indicated',
        'Soluble fibre (oats / psyllium) before carb-heavy meals',
      ],
      dietaryAction: 'Choose Wholegrain Rolled Oats (93/100) and walk 15 min after meals.',
      disclaimer: 'Medication changes must always be supervised by your physician.',
    }
  }
  if (lower.includes('vitamin b') || lower.includes('b12') || lower.includes('b-complex') || lower.includes('folate')) {
    return {
      doctorType: 'General Physician or Neurologist (if tingling/fatigue)',
      urgency: 'Routine',
      supplementOptions: [
        'Methylcobalamin (Vitamin B12) 500–1,500 mcg or B-Complex (B1, B6, B9, B12)',
        'Take with breakfast; confirm B12 & folate levels via blood test',
      ],
      dietaryAction: 'Include fermented idli/dosa, paneer, yogurt, whole grains, and leafy greens.',
      disclaimer: 'Educational guidance only — confirm exact dosage with your doctor.',
    }
  }
  return undefined
}

export async function runOllamaVoiceAgent(params: {
  message: string
  preferredLanguage?: VoiceLang
  labContext?: string
}): Promise<VoiceAgentResponse> {
  const start = Date.now()
  const lang = detectVoiceLanguage(params.message, params.preferredLanguage ?? 'en')
  const lower = params.message.toLowerCase()

  // Fast deterministic path for exact meal logging (e.g. "2 idlis and 1 bowl sambar")
  const quick = runQuickVoiceAgent(params.message, lang)
  if (quick.matchedFoods && quick.matchedFoods.length > 0) {
    return quick
  }

  const langInstruction =
    lang === 'hi'
      ? 'Reply strictly in simple, natural Hindi (Devanagari script).'
      : lang === 'kn'
        ? 'Reply strictly in simple, natural Kannada (Kannada script).'
        : 'Reply in clear, simple English.'

  const systemPrompt = [
    'You are Nutri, a concise and accurate clinical nutrition assistant for Indian & global foods.',
    langInstruction,
    'Write in clean plain text only. Never use markdown asterisks (* or **), hashtags, or bullet symbols.',
    'Keep answers short (2 to 4 crisp sentences), practical, and easy to speak aloud.',
    'If lab markers or symptoms are mentioned, include Possible Specialist and Suggested Steps clearly in plain text without asterisks.',
    params.labContext ? `User lab context: ${params.labContext}` : '',
  ]
    .filter(Boolean)
    .join(' ')

  const userPromptForOllama =
    lang === 'kn' && !/[\u0C80-\u0CFF]/.test(params.message)
      ? `${params.message}\n(ದಯವಿಟ್ಟು ಕನ್ನಡದಲ್ಲಿಯೇ ಸರಳ ಮತ್ತು ಸ್ಪಷ್ಟವಾಗಿ ಉತ್ತರಿಸಿ.)`
      : lang === 'hi' && !/[\u0900-\u097F]/.test(params.message)
        ? `${params.message}\n(कृपया केवल हिन्दी में सरल और स्पष्ट उत्तर दें।)`
        : params.message

  try {
    const { data } = await axios.post<{
      message?: { content?: string }
    }>(
      OLLAMA_URL,
      {
        model: OLLAMA_TEXT_MODEL,
        stream: false,
        keep_alive: '30m',
        options: { temperature: 0.3, num_predict: 160 },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPromptForOllama },
        ],
      },
      { timeout: 20000 },
    )

    const rawContent = data?.message?.content?.trim()
    const content = rawContent ? sanitizePlainText(rawContent) : ''
    if (content) {
      const response: VoiceAgentResponse = {
        reply: content,
        language: lang,
        model: `ollama/${OLLAMA_TEXT_MODEL}`,
        latencyMs: Math.max(1, Date.now() - start),
        clinicalGuidance: detectClinicalGuidance(lower),
      }
      if (mongoose.connection.readyState === 1) {
        void ChatSessionModel.create({
          userId: new mongoose.Types.ObjectId('000000000000000000000001'),
          title: params.message.slice(0, 60),
          messages: [
            { role: 'user', content: params.message },
            { role: 'assistant', content },
          ],
        }).catch(() => {})
      }
      return response
    }
  } catch {
    // Fall back seamlessly to instant deterministic engine
  }

  return quick
}

export async function runOllamaVisionAnalysis(params: {
  imageBase64: string
  prompt?: string
  preferredLanguage?: VoiceLang
}): Promise<VoiceAgentResponse> {
  const start = Date.now()
  const lang = params.preferredLanguage ?? 'en'
  const cleanBase64 = params.imageBase64.replace(/^data:image\/\w+;base64,/, '')

  const langInstruction =
    lang === 'hi'
      ? 'Respond in simple Hindi (Devanagari script).'
      : lang === 'kn'
        ? 'Respond in simple Kannada (Kannada script).'
        : 'Respond in simple, clear English.'

  const userPrompt =
    params.prompt?.trim() ||
    'Identify the food, nutrition label, or lab report in this image. Estimate calories/macros or key findings in 2-4 concise sentences.'

  try {
    const { data } = await axios.post<{
      message?: { content?: string }
    }>(
      OLLAMA_URL,
      {
        model: OLLAMA_VISION_MODEL,
        stream: false,
        options: { temperature: 0.25, num_predict: 200 },
        messages: [
          {
            role: 'system',
            content: `You are NutriLens Live Vision AI. ${langInstruction} Be concise, accurate, and practical. Write in plain text without any markdown asterisks (* or **).`,
          },
          {
            role: 'user',
            content: userPrompt,
            images: [cleanBase64],
          },
        ],
      },
      { timeout: 18000 },
    )

    const rawContent = data?.message?.content?.trim()
    const content = rawContent ? sanitizePlainText(rawContent) : ''
    if (content) {
      return {
        reply: content,
        language: lang,
        model: `ollama/${OLLAMA_VISION_MODEL}`,
        latencyMs: Math.max(1, Date.now() - start),
        clinicalGuidance: detectClinicalGuidance(content.toLowerCase()),
      }
    }
  } catch {
    // Fallback if vision model is busy or offline
  }

  const fallbackReply =
    lang === 'hi'
      ? 'छवि प्राप्त हुई। कृपया भोजन या लेबल का नाम लिखें या बोलें ताकि मैं सटीक कैलोरी और पोषण बता सकूँ।'
      : lang === 'kn'
        ? 'ಚಿತ್ರವನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ನಿಖರವಾದ ಕ್ಯಾಲೋರಿ ಮತ್ತು ಪೋಷಕಾಂಶಗಳಿಗಾಗಿ ಆಹಾರ ಅಥವಾ ಲೇಬಲ್ ಹೆಸರನ್ನು ಹೇಳಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.'
        : 'Image captured! I can analyze Indian meals, packaged labels, and lab reports via Ollama Vision (gemma4:e2b). Ask a specific question or try again in a moment.'

  return {
    reply: fallbackReply,
    language: lang,
    model: 'nutrivoice-vision-fallback',
    latencyMs: Math.max(1, Date.now() - start),
  }
}
