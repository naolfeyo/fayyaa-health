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

const MODEL_NAME = 'gemini-2.0-flash-lite';

/**
 * Translates non-English patient text into English for internal processing only.
 */
export async function translateToEnglish(text: string, fromLang: 'en' | 'am' | 'om'): Promise<string> {
  if (fromLang === 'en' || !text.trim()) return text;
  if (isMockLLM || !ai) return `[Mock Translation to EN from ${fromLang.toUpperCase()}]: ${text}`;

  try {
    const langName = fromLang === 'am' ? 'Amharic' : 'Afaan Oromo';
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `You are an expert Ethiopian medical translator.
Translate this ${langName} text to English accurately.
Preserve all medical meaning. Return ONLY the English translation, nothing else.
Text: "${text}"`,
    });
    return response.text?.trim() || text;
  } catch (error) {
    console.error(`Error translating from ${fromLang} to English:`, error);
    return text;
  }
}

/**
 * NOT USED ANYMORE - AI now responds directly in the patient language.
 * Kept for backwards compatibility only.
 */
export async function translateFromEnglish(text: string, toLang: 'en' | 'am' | 'om'): Promise<string> {
  if (toLang === 'en' || !text.trim()) return text;
  if (isMockLLM || !ai) return `[Mock Translation to ${toLang.toUpperCase()}]: ${text}`;

  try {
    const langName = toLang === 'am' ? 'Amharic' : 'Afaan Oromo';
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `You are an expert Ethiopian medical translator fluent in ${langName}.
Translate this English medical text to ${langName}.
Use natural, warm, simple everyday ${langName} that any patient can understand.
Do NOT leave any English words untranslated.
Return ONLY the ${langName} translation, nothing else.
Text: "${text}"`,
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
 * Core symptom triage agent.
 * Now responds DIRECTLY in the patient language - no translation step needed.
 */
export async function triageSymptoms(
  messages: ChatMessage[],
  historySessions: PatientSession[],
  patientLanguage: 'en' | 'am' | 'om' = 'en'
): Promise<TriageResult> {

  // Build history context
  let historyContext = 'No past medical visits found for this patient.';
  if (historySessions && historySessions.length > 0) {
    historyContext = historySessions
      .map((s, idx) => `${idx + 1}. Date: ${new Date(s.timestamp).toLocaleDateString()}, Symptoms: "${s.symptomsEnglish}", Triage: "${s.triageTier}".`)
      .join('\n');
  }

  // Build chat context using English translations for reasoning
  const chatContext = messages
    .map(m => `${m.role === 'user' ? 'Patient' : 'Triage Nurse'}: "${m.contentEnglish || m.content}"`)
    .join('\n');

  if (isMockLLM || !ai) return runMockTriage(messages, patientLanguage);

  // Determine the response language instructions
  const languageInstructions = patientLanguage === 'am'
    ? `RESPONSE LANGUAGE: You MUST respond entirely in Amharic (አማርኛ).
- Use natural, warm, conversational Amharic that a patient in Ethiopia would easily understand
- Use proper Amharic script (Ge'ez/Ethiopic alphabet)
- Use simple everyday words, not complex medical jargon
- Keep the tone caring and reassuring like a trusted health worker
- Do NOT include any English words in your response
- Do NOT transliterate English into Amharic script`
    : patientLanguage === 'om'
    ? `RESPONSE LANGUAGE: You MUST respond entirely in Afaan Oromo.
- Use natural, warm, conversational Afaan Oromo that a patient in Ethiopia/Oromia would easily understand
- Use proper Afaan Oromo grammar and spelling
- Use simple everyday words, not complex medical jargon
- Keep the tone caring and reassuring like a trusted health worker
- Do NOT include any English words in your response`
    : `RESPONSE LANGUAGE: Respond in clear, simple English.`;

  const systemInstruction = `You are Fayyaa, a professional and compassionate health triage assistant serving patients in Ethiopia.
You help patients understand the urgency of their symptoms and guide them to the right level of care.

${languageInstructions}

CRITICAL SAFETY RULE - CHECK THIS FIRST:
If the patient mentions ANY of these, IMMEDIATELY classify as Emergency without asking questions:
- Chest pain or tightness
- Cannot breathe or difficulty breathing
- Unconscious, fainting, or collapsed
- Stroke symptoms (sudden numbness, confusion, vision loss, severe headache)
- Severe uncontrolled bleeding
- Seizure or convulsion
- Poisoning or overdose
- Severe allergic reaction or throat swelling
- Severe burns

SYMPTOM VALIDATION RULE:
- If the patient message is NOT describing a medical symptom (greetings, random text, questions about you), gently redirect them:
  Ask them to describe their symptoms in the response language
- Set nextQuestion to the redirection message, triageTier to null

HISTORY AWARENESS:
- Review patient visit history carefully
- If the same symptom appears 3+ times this month, escalate the tier and mention the pattern warmly
- Example in Amharic: "ባለፈው ወር ሦስት ጊዜ ራስ ምታት ሪፖርት አድርገዋል - ሀኪምን ማማከር ያስፈልጋል"

TRIAGE CONDUCT:
1. Ask ONE clear follow-up question at a time (severity 1-10, duration, other symptoms)
2. Gather enough information before deciding - at least 2-3 exchanges
3. When uncertain, ALWAYS choose the more cautious tier
4. Explain your reasoning warmly and simply
5. Give practical, actionable recommendations

TRIAGE TIERS:
- Self-care (🟢): Safe to manage at home with rest and monitoring
- See a doctor soon (🟡): Needs medical evaluation within 1-3 days
- Emergency (🔴): Seek immediate care RIGHT NOW - potentially life threatening

OUTPUT: Respond ONLY as valid JSON, nothing else before or after:
{
  "nextQuestion": string | null,
  "triageTier": "🟢 Self-care" | "🟡 See a doctor soon" | "🔴 Emergency" | null,
  "explanation": string,
  "recommendations": string[]
}

IMPORTANT: All text values in the JSON (nextQuestion, explanation, recommendations) 
MUST be written in the patient's language as specified above.`;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `
=== PATIENT VISIT HISTORY ===
${historyContext}

=== CURRENT CONVERSATION ===
${chatContext}

===========================
Analyze carefully and respond in JSON format only.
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
    return runMockTriage(messages, patientLanguage);
  }
}

/**
 * Summarizes the session symptoms in English for storage.
 */
export async function summarizeSymptomsEnglish(messages: ChatMessage[]): Promise<string> {
  const chatContext = messages
    .filter(m => m.role === 'user')
    .map(m => m.contentEnglish || m.content)
    .join('; ');

  if (isMockLLM || !ai || !chatContext.trim()) {
    return chatContext.slice(0, 100) || 'General health consultation';
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Summarize the patient's symptoms in one short English phrase under 10 words.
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
 * Mock triage fallback when no API key is available.
 */
function runMockTriage(messages: ChatMessage[], lang: 'en' | 'am' | 'om' = 'en'): TriageResult {
  const userMessages = messages.filter(m => m.role === 'user');
  const lastMsg = userMessages[userMessages.length - 1]?.content.toLowerCase() || '';

  const emergencyKeywords = ['chest', 'breath', 'breathing', 'unconscious', 'faint', 'collapsed', 'seizure', 'stroke', 'overdose', 'bleeding heavily', 'severe'];
  if (emergencyKeywords.some(kw => lastMsg.includes(kw))) {
    return {
      nextQuestion: null,
      triageTier: '🔴 Emergency',
      explanation: lang === 'am'
        ? 'የተገለጹት ምልክቶች አስቸኳይ የሕክምና እርዳታ የሚያስፈልጋቸው ናቸው።'
        : lang === 'om'
        ? 'Mallattooleen ibsitan gargaarsa fayyaa hatattamaa barbaada.'
        : 'The symptoms you described require immediate emergency medical attention.',
      recommendations: lang === 'am'
        ? ['አሁኑኑ የአደጋ ጊዜ አገልግሎት ይደውሉ።', 'ብቻዎን ሆስፒታል አይሂዱ።', 'ተቀምጠው ሰው ይጠራሉ።']
        : lang === 'om'
        ? ['Amma tajaajila hatattamaa bilbilaa.', 'Hospitaala kophaa hin deemina.', 'Teessee nama biraa waamaa.']
        : ['Call emergency services immediately.', 'Do not drive yourself.', 'Stay calm and sit down.'],
    };
  }

  if (userMessages.length === 1) {
    return {
      nextQuestion: lang === 'am'
        ? 'ይህ ምልክት ለምን ያህል ጊዜ ቆይቷል? ከ1-10 ደረጃ ቢሰጡ ምን ያህል ከባድ ነው?'
        : lang === 'om'
        ? 'Mallattoon kun yeroo meeqa ture? Sadarkaa 1-10 irratti cimina isaa meeqa?'
        : 'How long have you been experiencing this? On a scale of 1-10, how severe is it?',
      triageTier: null,
      explanation: '',
      recommendations: [],
    };
  }

  if (lastMsg.includes('day') || lastMsg.includes('week') || lastMsg.includes('fever') || lastMsg.includes('pain')) {
    return {
      nextQuestion: null,
      triageTier: '🟡 See a doctor soon',
      explanation: lang === 'am'
        ? 'ምልክቶቹ ሀኪም ማማከር የሚያስፈልጉ ናቸው። አስቸኳይ አይደሉም ነገር ግን በ1-2 ቀን ውስጥ ሀኪም ያማክሩ።'
        : lang === 'om'
        ? 'Mallattooleen kee hakiima argachuu barbaadu. Ariifachiisaa miti garuu guyyaa 1-2 keessatti hakiima argadhu.'
        : 'Your symptoms need medical evaluation. Not urgent but see a doctor within 1-2 days.',
      recommendations: lang === 'am'
        ? ['በ24-48 ሰዓት ውስጥ ሀኪም ያማክሩ።', 'ሙቀትዎን ያዘወትሩ ይለኩ።', 'ብዙ ውሃ ይጠጡ እና ያርፉ።']
        : lang === 'om'
        ? ['Saatii 24-48 keessatti hakiima argadhu.', 'Ho\'a qaamaa kee yeroo yeroon madaali.', 'Bishaan baay\'ee dhugii boqodhu.']
        : ['See a doctor within 24-48 hours.', 'Monitor your temperature.', 'Rest and drink plenty of water.'],
    };
  }

  return {
    nextQuestion: null,
    triageTier: '🟢 Self-care',
    explanation: lang === 'am'
      ? 'ምልክቶቹ ቀላል ናቸው። በቤት ውስጥ ሆነው ማረፍና ውሃ መጠጣት ይረዳዎታል።'
      : lang === 'om'
      ? 'Mallattooleen kee salphaa dha. Boqonnaa fi bishaan dhuguu si gargaara.'
      : 'Your symptoms appear mild and can be managed at home with rest.',
    recommendations: lang === 'am'
      ? ['ያርፉ እና ብዙ ውሃ ይጠጡ።', 'ምልክቶቹ ቢቀጥሉ ለ3 ቀናት በላይ ሀኪም ያማክሩ።']
      : lang === 'om'
      ? ['Boqodhu fi bishaan baay\'ee dhugii.', 'Mallattooleen guyyaa 3 ol yoo itti fufe hakiima argadhu.']
      : ['Rest and drink plenty of water.', 'If symptoms persist more than 3 days, see a doctor.'],
  };
}
