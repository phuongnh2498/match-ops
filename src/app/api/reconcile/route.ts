import { NextResponse } from 'next/server'
import { z } from 'zod'
import { extractPacketWithOpenRouter } from '@/lib/llm'
import { reconcileThreeWay } from '@/lib/reconcile'
import type { ReconciliationCase } from '@/lib/schemas'
import { addCase, getKnownPaidInvoices } from '@/lib/store'

const ReconcileRequestSchema = z.object({
  poText: z.string().min(10),
  receiptText: z.string().min(10),
  invoiceText: z.string().min(10),
  industry: z.string().default('Physical Economy / Distribution'),
  checkDuplicates: z.boolean().default(true),
})

export async function POST(req: Request) {
  try {
    const input = ReconcileRequestSchema.parse(await req.json())
    const extracted = await extractPacketWithOpenRouter({
      poText: input.poText,
      receiptText: input.receiptText,
      invoiceText: input.invoiceText,
    })

    const tMatch = Date.now()
    const out = reconcileThreeWay(extracted.packet, {
      existingInvoiceNumbers: input.checkDuplicates ? getKnownPaidInvoices() : [],
    })
    const matchMs = Math.max(1, Date.now() - tMatch)

    const trace = [
      ...extracted.trace,
      {
        step: 'Deterministic 3-Way Match',
        status: 'ok' as const,
        durationMs: matchMs,
        detail: `${out.findings.length} finding(s) · variance $${Math.abs(out.varianceUsd).toLocaleString()}`,
      },
      {
        step: 'Policy Router',
        status: 'ok' as const,
        durationMs: 1,
        detail:
          out.status === 'auto_approved'
            ? 'Auto-approved (0 variance, high confidence)'
            : `Held for Human-in-the-Loop (${out.recommendedAction})`,
      },
    ]

    const now = new Date().toISOString()
    const newCase: ReconciliationCase = {
      id: `live-${Date.now()}`,
      createdAt: now,
      industry: input.industry,
      vendorName: extracted.packet.vendorInvoice.vendorName,
      poNumber: extracted.packet.purchaseOrder.poNumber,
      invoiceNumber: extracted.packet.vendorInvoice.invoiceNumber,
      status: out.status,
      recommendedAction: out.recommendedAction,
      extractionMode: 'openrouter_live',
      modelUsed: extracted.modelUsed,
      confidence: extracted.packet.extractionConfidence,
      poTotalUsd: out.poTotalUsd,
      invoiceTotalUsd: out.invoiceTotalUsd,
      expectedPayableUsd: out.expectedPayableUsd,
      varianceUsd: out.varianceUsd,
      latencyMs: extracted.latencyMs + matchMs,
      estimatedCostUsd: extracted.estimatedCostUsd,
      findings: out.findings,
      packet: extracted.packet,
      rawDocs: {
        poText: input.poText,
        receiptText: input.receiptText,
        invoiceText: input.invoiceText,
      },
      disputeEmailDraft: out.disputeEmailDraft,
      trace,
      auditLog: [
        {
          id: `aud-live-${Date.now()}`,
          timestamp: now,
          actor: `MatchOps Agent (${extracted.modelUsed})`,
          action: out.status === 'auto_approved' ? 'AUTO_APPROVED' : 'FLAGGED_FOR_REVIEW',
          note:
            out.findings.length === 0
              ? 'Live OpenRouter extraction passed Zod validation with $0 variance.'
              : `Live OpenRouter extraction flagged ${out.findings.length} issue(s) totaling $${Math.abs(out.varianceUsd).toLocaleString()}.`,
        },
      ],
    }

    addCase(newCase)
    return NextResponse.json({ case: newCase })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Reconciliation failed' },
      { status: 500 }
    )
  }
}
