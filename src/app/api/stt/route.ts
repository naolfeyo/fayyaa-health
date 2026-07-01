import { NextRequest, NextResponse } from 'next/server';
import { SpeechClient } from '@google-cloud/speech';

let speechClient: SpeechClient | null = null;
let isSttAvailable = false;

// Only initialize STT if GCP credentials are available
const hasGcpCredentials =
  !!(process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT);

if (hasGcpCredentials) {
  try {
    speechClient = new SpeechClient();
    isSttAvailable = true;
    console.log('Successfully initialized Google Cloud Speech-to-Text Client.');
  } catch (error) {
    console.warn(
      'Google Cloud Speech-to-Text Client could not be initialized. Falling back to mock transcription.',
      error instanceof Error ? error.message : error
    );
  }
} else {
  console.log(
    'No GCP credentials detected. Speech-to-Text will use mock transcription.'
  );
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const audioFile = formData.get('audio') as File | null;
    const language = formData.get('language') as string || 'en';

    if (!audioFile) {
      return NextResponse.json({ error: 'Missing audio file in form data.' }, { status: 400 });
    }

    // Map internal language codes to GCP Speech API language codes
    let languageCode = 'en-US';
    let useChirp = false;

    if (language === 'am') {
      languageCode = 'am-ET';
    } else if (language === 'om') {
      languageCode = 'om-ET';
      useChirp = true; // Afaan Oromo is supported by Chirp model
    }

    // Convert File to Buffer
    const arrayBuffer = await audioFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const audioBytes = buffer.toString('base64');

    if (!isSttAvailable || !speechClient) {
      // Mock transcription for offline development
      return NextResponse.json({
        transcript: `[STT Mock Transcription for ${languageCode}]: (GCP Speech credentials not configured. Please use text typing or configure Google Cloud credentials.)`,
        isMock: true
      });
    }

    // Build the request
    const audio = {
      content: audioBytes,
    };

    const config: any = {
      encoding: 'WEBM_OPUS', // Standard browser MediaRecorder output
      sampleRateHertz: 48000,
      languageCode: languageCode,
    };

    // If using Afaan Oromo, use the Chirp model (represented by model: 'chirp' or v2 endpoints)
    // For general compatibility, we specify the model if required
    if (useChirp) {
      config.model = 'chirp_2';
    }

    const request = {
      audio: audio,
      config: config,
    };

    // Performs speech recognition on the audio file
    const [response] = await speechClient.recognize(request);
    const transcription = response.results
      ?.map(result => result.alternatives?.[0]?.transcript)
      .join('\n');

    if (!transcription) {
      return NextResponse.json({ transcript: '', message: 'No speech recognized. Please try again.' });
    }

    return NextResponse.json({ transcript: transcription, isMock: false });
  } catch (error) {
    console.error('Error in POST /api/stt:', error);
    // Gracefully degrade — return mock transcription
    return NextResponse.json({
      transcript: '[STT service error]: Please use text input instead, or configure Google Cloud credentials.',
      isMock: true
    });
  }
}
