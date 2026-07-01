import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getPatientRecord, savePatientSession, PatientSession, ChatMessage } from '@/lib/db';
import { translateToEnglish, translateFromEnglish, triageSymptoms, summarizeSymptomsEnglish } from '@/lib/gemini';

const generateId = () => crypto.randomBytes(8).toString('hex');

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { text, language, patientId: reqPatientId, sessionId: reqSessionId } = body;

    if (!text || !language) {
      return NextResponse.json(
        { error: 'Missing required parameters: text and language.' },
        { status: 400 }
      );
    }

    const patientId = reqPatientId || `pat_${generateId()}`;
    const sessionId = reqSessionId || `ses_${generateId()}`;

    // 1. Fetch patient records (history of past sessions)
    const patientRecord = await getPatientRecord(patientId);
    const pastSessions = patientRecord ? patientRecord.sessions.filter(s => s.completed) : [];

    // Find the active session or initialize a new one
    let session: PatientSession | undefined;
    if (patientRecord && reqSessionId) {
      session = patientRecord.sessions.find(s => s.sessionId === sessionId);
    }

    if (!session) {
      session = {
        sessionId,
        timestamp: new Date().toISOString(),
        language: language as 'en' | 'am' | 'om',
        symptomsRaw: text,
        symptomsEnglish: '',
        triageTier: 'Pending',
        explanation: '',
        recommendations: [],
        messages: [],
        completed: false,
      };
    }

    // 2. Translate the patient's new message to English
    const englishText = await translateToEnglish(text, language);

    // 3. Append user message to history (with translation cached)
    const userMessage: ChatMessage = {
      role: 'user',
      content: text,
      contentEnglish: englishText,
      timestamp: new Date().toISOString(),
    };
    session.messages.push(userMessage);

    // Set initial symptoms if this is the first message
    if (session.messages.filter(m => m.role === 'user').length === 1) {
      session.symptomsRaw = text;
      session.symptomsEnglish = englishText;
    }

    // 4. Prepare English chat logs for the triage agent
    const englishMessagesForAgent = session.messages.map(m => ({
      role: m.role,
      content: m.contentEnglish || m.content,
      timestamp: m.timestamp,
    }));

    // 5. Invoke the Core Triage Agent (Gemini) in English, passing history
    const triageResult = await triageSymptoms(englishMessagesForAgent, pastSessions);

    let modelResponseContent = '';
    let translatedExplanation = '';
    let translatedRecs: string[] = [];

    if (triageResult.nextQuestion) {
      // Still in Intake phase: translate follow-up question to patient's language
      modelResponseContent = await translateFromEnglish(triageResult.nextQuestion, language);
      
      const modelMessage: ChatMessage = {
        role: 'model',
        content: modelResponseContent,
        contentEnglish: triageResult.nextQuestion,
        timestamp: new Date().toISOString(),
      };
      session.messages.push(modelMessage);

      // Save intermediate state
      await savePatientSession(patientId, session);

      return NextResponse.json({
        message: modelMessage,
        triageTier: null,
        explanation: null,
        recommendations: [],
        completed: false,
        sessionId,
        patientId,
      });
    } else if (triageResult.triageTier) {
      // Triage tier determined: translate explanation and recommendations
      translatedExplanation = await translateFromEnglish(triageResult.explanation, language);
      translatedRecs = await Promise.all(
        triageResult.recommendations.map(r => translateFromEnglish(r, language))
      );

      modelResponseContent = translatedExplanation;

      const modelMessage: ChatMessage = {
        role: 'model',
        content: modelResponseContent,
        contentEnglish: triageResult.explanation,
        timestamp: new Date().toISOString(),
      };
      session.messages.push(modelMessage);

      // Generate a consolidated summary of the session symptoms in English
      const finalSummary = await summarizeSymptomsEnglish(session.messages);

      // Update session to completed status
      session.triageTier = triageResult.triageTier;
      session.explanation = translatedExplanation;
      session.recommendations = translatedRecs;
      session.symptomsEnglish = finalSummary;
      session.completed = true;

      // Save final state
      await savePatientSession(patientId, session);

      return NextResponse.json({
        message: modelMessage,
        triageTier: triageResult.triageTier,
        explanation: translatedExplanation,
        recommendations: translatedRecs,
        completed: true,
        sessionId,
        patientId,
      });
    } else {
      throw new Error('Triage agent returned an invalid response (neither nextQuestion nor triageTier was provided).');
    }
  } catch (error) {
    console.error('Error in POST /api/triage:', error);
    return NextResponse.json(
      { error: 'An internal server error occurred while processing your symptoms.' },
      { status: 500 }
    );
  }
}
