import { NextResponse } from 'next/server'
import { getAvailableProviders } from '@/lib/ai-wars/api-keys'

export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json(getAvailableProviders())
}
