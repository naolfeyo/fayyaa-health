import { GoogleGenAI } from '@google/genai';
import { ChatMessage, PatientSession } from './db';

const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
let ai: GoogleGenAI | null = null;
let isMockLLM = false;

if (apiKey) {
  try {
    ai = new GoogleGenAI({ apiKey });
    console.log('Successfully initialized Google Gen AI Client.');
  } catch (error) {
    console.error('Failed to initialize Google Gen AI Client:', error);
    isMockLLM = true;
  }
} else {
  console.warn('No GEMINI_API_KEY or GOOGLE_API_KEY environment variable found. Falling back to local Mock Triage LLM.');
  isMockLLM = true;
}

// Fallback Model constant
const MODEL_NAME = 'gemini-2.5-flash';

/**
 * Translates non-English patient text into English.
 */
export async function translateToEnglish(text: string, fromLang: 'en' | 'am' | 'om'): Promise<string> {
  if (fromLang === 'en' || !text.trim()) {
    return text;
  }

  if (isMockLLM || !ai) {
    return `[Mock Translation to EN from ${fromLang.toUpperCase()}]: ${text}`;
  }

  try {
    const langName = fromLang === 'am' ? 'Amharic' : 'Afaan Oromo';
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `You are a professional medical translator. Translate the following text from ${langName} to English. 
Return ONLY the direct English translation without any comments, explanations, or quotes.
Text to translate:
"${text}"`,
    });
    return response.text?.trim() || text;
  } catch (error) {
    console.error(`Error translating from ${fromLang} to English:`, error);
    return text;
  }
}

/**
 * Translates English triage text back to the patient's language.
 */
export async function translateFromEnglish(text: string, toLang: 'en' | 'am' | 'om'): Promise<string> {
  if (toLang === 'en' || !text.trim()) {
    return text;
  }

  if (isMockLLM || !ai) {
    return `[Mock Translation to ${toLang.toUpperCase()}]: ${text}`;
  }

  try {
    const langName = toLang === 'am' ? 'Amharic' : 'Afaan Oromo';
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `You are a professional medical translator. Translate the following English text to ${langName}. 
Translate accurately and maintain a compassionate, patient-friendly tone suitable for healthcare communication.
Return ONLY the direct translation without any comments, notes, or quotes.
Text to translate:
"${text}"`,
    });
    return response.text?.trim() || text;
  } catch (error) {
    console.error(`Error translating from English to ${toLang}:`, error);
    return text;
  }
}

export interface TriageResult {
  nextQuestion: string | null;
  triageTier: '🟢 Self-care' | '🟡 See a doctor soon' | '🔴 Emergency' | null;
  explanation: string;
  recommendations: string[];
}

/**
 * Core symptom triage agent. Resolves the next triage step or reaches a recommendation.
 */
export async function triageSymptoms(
  messages: ChatMessage[],
  historySessions: PatientSession[]
): Promise<TriageResult> {
  // Format past history for context
  let historyContext = 'No past medical visits found for this patient.';
  if (historySessions && historySessions.length > 0) {
    historyContext = historySessions
      .map((s, idx) => {
        return `${idx + 1}. Date: ${new Date(s.timestamp).toLocaleDateString()}, Symptoms reported: "${s.symptomsEnglish}", Triage decision: "${s.triageTier}".`;
      })
      .join('\n');
  }

  // Format current session messages
  const chatContext = messages
    .map(m => `${m.role === 'user' ? 'Patient' : 'Triage Nurse'}: "${m.content}"`)
    .join('\n');

  if (isMockLLM || !ai) {
    return runMockTriage(messages);
  }

  const systemInstruction = `You are a professional, compassionate medical triage nurse hotline operator.
Your job is to triage patient symptoms into one of three urgency tiers:
- 🟢 Self-care (Safe to manage at home, monitor)
- 🟡 See a doctor soon (Not urgent, but needs professional medical evaluation)
- 🔴 Emergency (Seek immediate emergency care, e.g., chest pain, breathing difficulty, sudden severe pain)

Follow these rules:
1. Conduct a safe intake. Ask clarifying follow-up questions one by one (e.g., about severity, duration, onset, and key red-flag associated symptoms).
2. Avoid overwhelming the patient. Never ask more than 1 or 2 clear questions at once.
3. Review the patient's historical records. If they have repeated symptoms (e.g. 3rd time reporting headaches this month), factor this into your reasoning (e.g., escalating from Self-care to See a doctor soon) and mention the pattern to them.
4. When you have enough information, decide on the triage tier. If you are borderline or uncertain, ALWAYS default to the more cautious tier (Never under-triage).
5. Explain your reasoning in simple, plain language. Explain *why* you chose the tier.
6. Provide a list of actionable next steps/recommendations.
7. Output your response ONLY as a JSON object matching this schema:
{
  "nextQuestion": string | null, // The follow-up question to ask the patient. Null if a triage decision has been reached.
  "triageTier": "🟢 Self-care" | "🟡 See a doctor soon" | "🔴 Emergency" | null, // Set to the tier if decision is reached, else null.
  "explanation": string, // Explanation of your thinking (if decision reached) or a reassurance (if still asking questions).
  "recommendations": string[] // Next steps (if decision reached, e.g. "Drink plenty of water", "Go to the nearest ER"), empty array if still asking questions.
}`;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `
=== PATIENT VISITS HISTORY ===
${historyContext}

=== CURRENT TRIAGE CHAT DIALOGUE ===
${chatContext}

============================
Analyze the symptoms and reply in JSON format only.
`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      }
    });

    const rawText = response.text?.trim() || '';
    const parsed: TriageResult = JSON.parse(rawText);
    return parsed;
  } catch (error) {
    console.error('Error in Gemini triage agent:', error);
    // Graceful fallback to mock triage on error
    return runMockTriage(messages);
  }
}

/**
 * Summarizes the current session's symptoms in English.
 */
export async function summarizeSymptomsEnglish(messages: ChatMessage[]): Promise<string> {
  const chatContext = messages
    .filter(m => m.role === 'user')
    .map(m => m.content)
    .join('; ');

  if (isMockLLM || !ai || !chatContext.trim()) {
    return chatContext.slice(0, 100) || 'General health consultation';
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Summarize the patient's symptoms mentioned in the following text in one short phrase (under 10 words).
Text: "${chatContext}"
Summary:`,
    });
    return response.text?.trim() || 'General symptoms';
  } catch (error) {
    console.error('Error generating symptom summary:', error);
    return chatContext.slice(0, 50);
  }
}

/**
 * Local mock logic to run triage offline without API keys
 */
function runMockTriage(messages: ChatMessage[]): TriageResult {
  const userMessages = messages.filter(m => m.role === 'user');
  const lastMsg = userMessages[userMessages.length - 1]?.content.toLowerCase() || '';

  // Step 1: Intake - Ask details
  if (userMessages.length === 1) {
    return {
      nextQuestion: 'How long have you been experiencing this, and are you having any other symptoms like fever or shortness of breath?',
      triageTier: null,
      explanation: 'Gathering more context regarding symptom onset and associated severity markers.',
      recommendations: [],
    };
  }

  // Step 2: Urgency Triage Reasoning
  if (lastMsg.includes('chest') || lastMsg.includes('breath') || lastMsg.includes('severe') || lastMsg.includes('numb')) {
    return {
      nextQuestion: null,
      triageTier: '🔴 Emergency',
      explanation: 'The symptoms reported (potential chest discomfort, breathing difficulty, or sudden severe onset) are high-risk indicators that require immediate medical evaluation.',
      recommendations: [
        'Call your local emergency services immediately.',
        'Do not drive yourself to the hospital; await an ambulance.',
        'Stay calm and sit down in a comfortable position.'
      ],
    };
  }

  if (lastMsg.includes('day') || lastMsg.includes('week') || lastMsg.includes('fever') || lastMsg.includes('pain')) {
    return {
      nextQuestion: null,
      triageTier: '🟡 See a doctor soon',
      explanation: 'Your symptoms have persisted or include systemic signs (like fever or pain) which should be checked by a healthcare provider, though they do not appear immediately life-threatening.',
      recommendations: [
        'Schedule an appointment with your primary care doctor within the next 24-48 hours.',
        'Monitor your temperature regularly.',
        'Get plenty of rest and stay hydrated.',
        'If symptoms worsen suddenly, seek emergency care.'
      ],
    };
  }

  // Default to Self-Care
  return {
    nextQuestion: null,
    triageTier: '🟢 Self-care',
    explanation: 'Your symptoms appear mild and of short duration. They are safe to manage at home with self-care measures and monitoring.',
    recommendations: [
      'Get ample rest and avoid strenuous physical activity.',
      'Stay well hydrated by drinking water or herbal teas.',
      'Monitor your symptoms closely. If they persist for more than 3 days or get worse, see a doctor.'
    ],
  };
}
