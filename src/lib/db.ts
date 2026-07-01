import { Firestore } from '@google-cloud/firestore';
import fs from 'fs';
import path from 'path';

export interface ChatMessage {
  role: 'user' | 'model' | 'system';
  content: string;
  contentEnglish?: string;
  timestamp: string;
}

export interface PatientSession {
  sessionId: string;
  timestamp: string;
  language: 'en' | 'am' | 'om';
  symptomsRaw: string;
  symptomsEnglish: string;
  triageTier: '🟢 Self-care' | '🟡 See a doctor soon' | '🔴 Emergency' | 'Pending';
  explanation: string;
  recommendations: string[];
  messages: ChatMessage[];
  completed: boolean;
}

export interface PatientRecord {
  patientId: string;
  createdAt: string;
  updatedAt: string;
  sessions: PatientSession[];
}

let firestore: Firestore | null = null;
let isMockDb = false;
const MOCK_DB_PATH = path.join(process.cwd(), 'data', 'mock_db.json');

// Helper to ensure data directory exists for mock DB
const ensureMockDbDir = () => {
  const dir = path.dirname(MOCK_DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

// Check for GCP credentials BEFORE constructing the Firestore client.
// Firestore's constructor succeeds even without credentials, but then every
// actual API call throws — flooding the console with errors.
const hasGcpCredentials =
  !!(process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT);

if (hasGcpCredentials) {
  try {
    firestore = new Firestore();
    console.log('Successfully initialized Google Cloud Firestore connection.');
  } catch (error) {
    console.warn(
      'Failed to initialize Google Cloud Firestore. Falling back to local JSON Mock Database.',
      error instanceof Error ? error.message : error
    );
    isMockDb = true;
    ensureMockDbDir();
  }
} else {
  console.log(
    'No GCP credentials detected (GOOGLE_APPLICATION_CREDENTIALS / GCLOUD_PROJECT not set). ' +
    'Using local JSON Mock Database.'
  );
  isMockDb = true;
  ensureMockDbDir();
}


// Low-level helper to read mock DB file
const readMockDb = (): Record<string, PatientRecord> => {
  ensureMockDbDir();
  if (!fs.existsSync(MOCK_DB_PATH)) {
    return {};
  }
  try {
    const data = fs.readFileSync(MOCK_DB_PATH, 'utf8');
    return JSON.parse(data || '{}');
  } catch (error) {
    console.error('Error reading mock database file:', error);
    return {};
  }
};

// Low-level helper to write mock DB file
const writeMockDb = (data: Record<string, PatientRecord>) => {
  ensureMockDbDir();
  try {
    fs.writeFileSync(MOCK_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (error) {
    console.error('Error writing to mock database file:', error);
  }
};

/**
 * Retrieves the complete triage history for a given patient ID.
 */
export async function getPatientRecord(patientId: string): Promise<PatientRecord | null> {
  if (isMockDb || !firestore) {
    const db = readMockDb();
    return db[patientId] || null;
  }

  try {
    const doc = await firestore.collection('patients').doc(patientId).get();
    if (!doc.exists) {
      return null;
    }
    return doc.data() as PatientRecord;
  } catch (error) {
    console.error(`Error fetching patient record for ${patientId} from Firestore:`, error);
    // Dynamic fallback to mock DB in case Firestore calls fail at runtime
    const db = readMockDb();
    return db[patientId] || null;
  }
}

/**
 * Creates or updates a patient session record.
 */
export async function savePatientSession(patientId: string, session: PatientSession): Promise<void> {
  if (isMockDb || !firestore) {
    const db = readMockDb();
    let record = db[patientId];
    
    if (!record) {
      record = {
        patientId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        sessions: []
      };
    }

    const sessionIndex = record.sessions.findIndex(s => s.sessionId === session.sessionId);
    if (sessionIndex > -1) {
      record.sessions[sessionIndex] = session;
    } else {
      record.sessions.push(session);
    }
    
    record.updatedAt = new Date().toISOString();
    db[patientId] = record;
    writeMockDb(db);
    return;
  }

  try {
    const docRef = firestore.collection('patients').doc(patientId);
    await firestore.runTransaction(async (transaction) => {
      const doc = await transaction.get(docRef);
      let record: PatientRecord;
      
      if (!doc.exists) {
        record = {
          patientId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          sessions: [session]
        };
      } else {
        const existingData = doc.data() as PatientRecord;
        const sessions = [...existingData.sessions];
        const idx = sessions.findIndex(s => s.sessionId === session.sessionId);
        
        if (idx > -1) {
          sessions[idx] = session;
        } else {
          sessions.push(session);
        }
        
        record = {
          ...existingData,
          updatedAt: new Date().toISOString(),
          sessions
        };
      }
      
      transaction.set(docRef, record);
    });
  } catch (error) {
    console.error(`Error saving session to Firestore for patient ${patientId}:`, error);
    // Fall back to local mock DB
    const db = readMockDb();
    let record = db[patientId];
    if (!record) {
      record = {
        patientId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        sessions: [session]
      };
    } else {
      const idx = record.sessions.findIndex(s => s.sessionId === session.sessionId);
      if (idx > -1) {
        record.sessions[idx] = session;
      } else {
        record.sessions.push(session);
      }
      record.updatedAt = new Date().toISOString();
    }
    db[patientId] = record;
    writeMockDb(db);
  }
}
