import { NextRequest, NextResponse } from 'next/server';
import { getPatientRecord } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const patientId = searchParams.get('patientId');

    if (!patientId) {
      return NextResponse.json({ error: 'Missing patientId parameter.' }, { status: 400 });
    }

    const record = await getPatientRecord(patientId);

    if (!record) {
      return NextResponse.json({ patientId, sessions: [] });
    }

    return NextResponse.json(record);
  } catch (error) {
    console.error('Error in GET /api/history:', error);
    return NextResponse.json({ error: 'Failed to fetch patient history.' }, { status: 500 });
  }
}
