/**
 * POST /api/agent/rotate — rotate a paired Local Agent's device credential
 */

import { NextRequest, NextResponse } from 'next/server';
import { rotateDeviceCredential } from '@/lib/agent/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') ?? '';
    const token      = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';

    const rotated = await rotateDeviceCredential(token);
    if (!rotated) {
      return NextResponse.json(
        { error: 'Invalid, expired, or revoked device credential' },
        { status: 401 },
      );
    }

    return NextResponse.json(rotated);
  } catch (err: any) {
    console.error('[/api/agent/rotate POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to rotate device credential' },
      { status: 500 },
    );
  }
}

