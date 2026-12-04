import { NextResponse } from 'next/server';
import { getDraftOrder } from '@/lib/bsb-draft-order';

export const dynamic = 'force-dynamic';

// Update this year when ready to roll to a new season.
//
// Current season only, on purpose: MFL's 2025 week-14 matchups were changed
// after that season, so recomputing 2025 from MFL now gives wrong records and
// a draft order that never happened. The 2025 result of record is the
// commissioners' tracker workbook.
const SEASON_YEAR = '2026';

export async function GET() {
  try {
    return NextResponse.json({ ...(await getDraftOrder(SEASON_YEAR)), fetchedAt: new Date().toISOString() });
  } catch (error: any) {
    console.error('BSB Draft Order API Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
