import { NextRequest, NextResponse } from 'next/server';
import { TextToSpeechClient } from '@google-cloud/text-to-speech';

let ttsClient: TextToSpeechClient | null = null;
let isTtsAvailable = false;

// Only initialize TTS if GCP credentials are available
const hasGcpCredentials =
  !!(process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT);

if (hasGcpCredentials) {
  try {
    ttsClient = new TextToSpeechClient();
    isTtsAvailable = true;
    console.log('Successfully initialized Google Cloud Text-to-Speech Client.');
  } catch (error) {
    console.warn(
      'Google Cloud Text-to-Speech Client could not be initialized. Falling back to client-side speech synthesis.',
      error instanceof Error ? error.message : error
    );
  }
} else {
  console.log(
    'No GCP credentials detected. Text-to-Speech will use client-side browser synthesis.'
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { text, language } = body;

    if (!text) {
      return NextResponse.json({ error: 'Missing text parameter.' }, { status: 400 });
    }

    // Amharic (am) and Afaan Oromo (om) are not supported by GCP TTS API
    if (language === 'am' || language === 'om') {
      return NextResponse.json({
        voiceSupported: false,
        message: 'Google Cloud TTS does not support Amharic or Afaan Oromo. Using client-side browser synthesis.'
      });
    }

    if (!isTtsAvailable || !ttsClient) {
      return NextResponse.json({
        voiceSupported: false,
        message: 'Google Cloud TTS credentials are not configured. Using client-side browser synthesis.'
      });
    }

    // Perform Text-to-Speech request for English
    const request = {
      input: { text },
      voice: { languageCode: 'en-US', name: 'en-US-Journey-F' }, // Natural sounding English voice
      audioConfig: { audioEncoding: 'MP3' as const },
    };

    const [response] = await ttsClient.synthesizeSpeech(request);
    const audioContent = response.audioContent;

    if (!audioContent) {
      return NextResponse.json({ error: 'Failed to generate audio content.' }, { status: 500 });
    }

    const base64Audio = Buffer.from(audioContent as Uint8Array).toString('base64');

    return NextResponse.json({
      voiceSupported: true,
      audioContent: base64Audio
    });
  } catch (error) {
    console.error('Error in POST /api/tts:', error);
    // Gracefully degrade — let client fall back to browser SpeechSynthesis
    return NextResponse.json({
      voiceSupported: false,
      message: 'TTS service encountered an error. Using client-side browser synthesis.'
    });
  }
}
