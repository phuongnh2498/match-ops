import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getActiveModel, hasOpenRouterKey } from '@/lib/llm'
import { SAMPLE_SCENARIOS } from '@/lib/samples'
import { getCases, resolveCase } from '@/lib/store'

export async function GET() {
  const cases = getCases()
  const totalProcessedUsd = cases.reduce((s, c) => s + c.invoiceTotalUsd, 0)
  const leakagePreventedUsd = cases.reduce((s, c) => s + Math.max(0, c.varianceUsd), 0)
  const openExceptions = cases.filter((c) => c.status === 'needs_review').length
  const autoApproved = cases.filter((c) => c.status === 'auto_approved').length
  const avgLatencyMs = Math.round(
    cases.reduce((s, c) => s + c.latencyMs, 0) / Math.max(cases.length, 1)
  )

  return NextResponse.json({
    cases,
    samples: SAMPLE_SCENARIOS.map((s) => ({
      id: s.id,
      label: s.label,
      industry: s.industry,
      summary: s.summary,
      rawDocs: s.rawDocs,
      existingInvoiceNumbers: s.existingInvoiceNumbers || [],
    })),
    metrics: {
      totalCases: cases.length,
      totalProcessedUsd: Math.round(totalProcessedUsd * 100) / 100,
      leakagePreventedUsd: Math.round(leakagePreventedUsd * 100) / 100,
      openExceptions,
      autoApproveRatePct: Math.round((autoApproved / Math.max(cases.length, 1)) * 100),
      avgLatencyMs,
    },
    runtime: {
      openRouterConfigured: hasOpenRouterKey(),
      model: getActiveModel(),
    },
  })
}

const ResolveBodySchema = z.object({
  id: z.string().min(1),
  decision: z.enum(['approved', 'disputed']),
  note: z.string().optional(),
})

export async function POST(req: Request) {
  try {
    const body = ResolveBodySchema.parse(await req.json())
    const updated = resolveCase(body.id, body.decision, body.note)
    if (!updated) {
      return NextResponse.json({ error: 'Case not found' }, { status: 404 })
    }
    return NextResponse.json({ case: updated })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid request' },
      { status: 400 }
    )
  }
}
