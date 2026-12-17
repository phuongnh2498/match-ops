import { NextResponse } from 'next/server'
import { z } from 'zod'
import { runEvalSuite } from '@/lib/evals'

const EvalBodySchema = z.object({
  mode: z.enum(['deterministic', 'openrouter_live']).default('deterministic'),
})

export async function POST(req: Request) {
  try {
    const body = EvalBodySchema.parse(await req.json().catch(() => ({})))
    const report = await runEvalSuite(body.mode)
    return NextResponse.json(report)
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Eval run failed' },
      { status: 500 }
    )
  }
}
