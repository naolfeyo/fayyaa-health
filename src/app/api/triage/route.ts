import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getPatientRecord, savePatientSession, PatientSession, ChatMessage } from '@/lib/db';
import { translateToEnglish, triageSymptoms, summarizeSymptomsEnglish } from '@/lib/gemini';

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

    // 1. Fetch patient history
    const patientRecord = await getPatientRecord(patientId);
    const pastSessions = patientRecord ? patientRecord.sessions.filter(s => s.completed) : [];

    // Find active session or create new one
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

    // 2. Translate patient message to English for internal storage/history
    const englishText = await translateToEnglish(text, language);

    // 3. Add user message to session
    const userMessage: ChatMessage = {
      role: 'user',
      content: text,
      contentEnglish: englishText,
      timestamp: new Date().toISOString(),
    };
    session.messages.push(userMessage);

    if (session.messages.filter(m => m.role === 'user').length === 1) {
      session.symptomsRaw = text;
      session.symptomsEnglish = englishText;
    }

    // 4. Call triage agent - NOW passes language so AI responds directly in patient language
    // No translation step needed after this - AI handles it natively
    const triageResult = await triageSymptoms(
      session.messages,
      pastSessions,
      language as 'en' | 'am' | 'om'
    );

    if (triageResult.nextQuestion) {
      // Still gathering information - AI already responded in patient language
      const modelMessage: ChatMessage = {
        role: 'model',
        content: triageResult.nextQuestion, // Already in patient language
        contentEnglish: triageResult.nextQuestion, // Same since AI reasoned in target lang
        timestamp: new Date().toISOString(),
      };
      session.messages.push(modelMessage);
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
      // Triage complete - AI already responded in patient language
      const modelMessage: ChatMessage = {
        role: 'model',
        content: triageResult.explanation, // Already in patient language
        contentEnglish: triageResult.explanation,
        timestamp: new Date().toISOString(),
      };
      session.messages.push(modelMessage);

      const finalSummary = await summarizeSymptomsEnglish(session.messages);

      session.triageTier = triageResult.triageTier;
      session.explanation = triageResult.explanation;
      session.recommendations = triageResult.recommendations;
      session.symptomsEnglish = finalSummary;
      session.completed = true;

      await savePatientSession(patientId, session);

      return NextResponse.json({
        message: modelMessage,
        triageTier: triageResult.triageTier,
        explanation: triageResult.explanation,
        recommendations: triageResult.recommendations,
        completed: true,
        sessionId,
        patientId,
      });

    } else {
      throw new Error('Triage agent returned invalid response.');
    }

  } catch (error) {
    console.error('Error in POST /api/triage:', error);
    return NextResponse.json(
      { error: 'An internal server error occurred while processing your symptoms.' },
      { status: 500 }
    );
  }
}
