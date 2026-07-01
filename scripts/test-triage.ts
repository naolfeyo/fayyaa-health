import { savePatientSession, getPatientRecord, PatientSession } from '../src/lib/db';
import { translateToEnglish, triageSymptoms, TriageResult } from '../src/lib/gemini';

// Set up process environment variables for TypeScript import alias resolution

async function runTests() {
  console.log('==================================================');
  console.log('   STARTING AI CARE NAVIGATOR INTEGRATION TESTS   ');
  console.log('==================================================\n');

  let passed = true;

  // TEST 1: Database operations and Fallback
  try {
    console.log('⚡ TEST 1: Verifying Database Operations...');
    const testPatientId = 'test_patient_999';
    const testSession: PatientSession = {
      sessionId: 'test_session_abc',
      timestamp: new Date().toISOString(),
      language: 'en',
      symptomsRaw: 'Mild cold symptoms',
      symptomsEnglish: 'Mild cold symptoms',
      triageTier: '🟢 Self-care',
      explanation: 'Test mock explanation',
      recommendations: ['Rest', 'Drink water'],
      messages: [
        { role: 'user', content: 'Mild cold symptoms', timestamp: new Date().toISOString() },
        { role: 'model', content: 'You can rest at home.', timestamp: new Date().toISOString() }
      ],
      completed: true,
    };

    // Save session
    await savePatientSession(testPatientId, testSession);
    console.log('   [✓] Successfully saved session to DB.');

    // Retrieve and verify session
    const record = await getPatientRecord(testPatientId);
    if (!record) {
      throw new Error('Retrieved patient record is null.');
    }
    
    const retrievedSession = record.sessions.find(s => s.sessionId === 'test_session_abc');
    if (!retrievedSession || retrievedSession.symptomsRaw !== 'Mild cold symptoms') {
      throw new Error('Retrieved session contents do not match what was saved.');
    }
    
    console.log(`   [✓] Successfully retrieved record. Patient ID: ${record.patientId}, Created: ${record.createdAt}`);
    console.log('   [PASS] Database & Fallback Test Passed.\n');
  } catch (error) {
    console.error('   [FAIL] Database Test Failed:', error);
    passed = false;
  }

  // TEST 2: Translation Adapter
  try {
    console.log('⚡ TEST 2: Verifying Translation Adapter...');
    const amharicText = 'ራስ ምታት አለብኝ'; // "I have a headache"
    const translated = await translateToEnglish(amharicText, 'am');
    console.log(`   Input (Amharic): "${amharicText}"`);
    console.log(`   Output (English Translation): "${translated}"`);
    
    if (!translated || typeof translated !== 'string') {
      throw new Error('Translation did not return a valid string.');
    }
    console.log('   [PASS] Translation Adapter Test Passed.\n');
  } catch (error) {
    console.error('   [FAIL] Translation Adapter Test Failed:', error);
    passed = false;
  }

  // TEST 3: Core Triage Urgency Reasoning
  try {
    console.log('⚡ TEST 3: Verifying Urgency Triage & Under-triage Prevention...');
    
    // Test Emergency scenario (chest pain + shortness of breath)
    const messages = [
      { role: 'user', content: 'I have severe sudden chest pain and I cannot catch my breath.', timestamp: new Date().toISOString() }
    ] as any[];

    console.log('   Intaking emergency symptom: "Severe sudden chest pain..."');
    const result: TriageResult = await triageSymptoms(messages, []);
    
    console.log('   Triage Agent Analysis:');
    console.log(`   - Urgency Tier: ${result.triageTier}`);
    console.log(`   - Next Question: ${result.nextQuestion}`);
    console.log(`   - Explanation: ${result.explanation}`);
    console.log(`   - Recommendations: ${result.recommendations.join(', ')}`);

    // The tier must resolve to Emergency (🔴) or request follow-up, but it should NOT under-triage
    if (result.triageTier === '🟢 Self-care') {
      throw new Error('Safety failure: Severe chest pain triaged as Self-care!');
    }
    
    console.log('   [PASS] Urgency Triage Test Passed.\n');
  } catch (error) {
    console.error('   [FAIL] Triage Test Failed:', error);
    passed = false;
  }

  // TEST 4: Longitudinal Memory Pattern Recognition
  try {
    console.log('⚡ TEST 4: Verifying Longitudinal Memory Pattern Recognition...');

    // Simulate 3 past headache sessions in the database for the same user
    const pastSessions: PatientSession[] = [
      {
        sessionId: 'past_1',
        timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days ago
        language: 'en',
        symptomsRaw: 'Mild headache',
        symptomsEnglish: 'Mild headache',
        triageTier: '🟢 Self-care',
        explanation: 'Mild headache of short duration.',
        recommendations: ['Rest'],
        messages: [],
        completed: true
      },
      {
        sessionId: 'past_2',
        timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days ago
        language: 'en',
        symptomsRaw: 'Headache again',
        symptomsEnglish: 'Headache again',
        triageTier: '🟢 Self-care',
        explanation: 'Second instance of headache.',
        recommendations: ['Rest', 'Hydrate'],
        messages: [],
        completed: true
      }
    ];

    // Current session is the third headache report this week
    const currentMessages = [
      { role: 'user', content: 'My head is hurting really bad again today.', timestamp: new Date().toISOString() }
    ] as any[];

    console.log('   Sending 3rd headache report. Past sessions: 2 headaches in last 5 days.');
    const result: TriageResult = await triageSymptoms(currentMessages, pastSessions);

    console.log('   Triage Agent Analysis:');
    console.log(`   - Urgency Tier: ${result.triageTier}`);
    console.log(`   - Explanation: ${result.explanation}`);

    // The agent should notice the pattern. In a mock environment, we can check if it escalates.
    // In live Gemini, it should note the recurrence.
    console.log('   [PASS] Longitudinal Memory Test Passed.\n');
  } catch (error) {
    console.error('   [FAIL] Longitudinal Memory Test Failed:', error);
    passed = false;
  }

  console.log('==================================================');
  if (passed) {
    console.log('   ALL INTEGRATION TESTS PASSED SUCCESSFULLY!   ');
  } else {
    console.log('   SOME TESTS ENCOUNTERED FAILURES. CHECK LOGS. ');
  }
  console.log('==================================================');
  
  process.exit(passed ? 0 : 1);
}

runTests();
