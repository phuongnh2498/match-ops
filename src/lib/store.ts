import type { AuditEntry, CaseStatus, ReconciliationCase } from './schemas'
import { reconcileThreeWay } from './reconcile'
import { SAMPLE_SCENARIOS } from './samples'

declare global {
  // eslint-disable-next-line no-var
  var __matchOpsCases: ReconciliationCase[] | undefined
}

function seedInitialCases(): ReconciliationCase[] {
  return SAMPLE_SCENARIOS.map((s, idx) => {
    const out = reconcileThreeWay(s.expectedPacket, {
      existingInvoiceNumbers: s.existingInvoiceNumbers,
    })
    const createdAt = new Date(Date.now() - (SAMPLE_SCENARIOS.length - idx) * 3600 * 1000).toISOString()
    return {
      id: s.id,
      createdAt,
      industry: s.industry,
      vendorName: s.expectedPacket.vendorInvoice.vendorName,
      poNumber: s.expectedPacket.purchaseOrder.poNumber,
      invoiceNumber: s.expectedPacket.vendorInvoice.invoiceNumber,
      status: out.status,
      recommendedAction: out.recommendedAction,
      extractionMode: 'deterministic_seed',
      modelUsed: 'seed-fixture',
      confidence: s.expectedPacket.extractionConfidence,
      poTotalUsd: out.poTotalUsd,
      invoiceTotalUsd: out.invoiceTotalUsd,
      expectedPayableUsd: out.expectedPayableUsd,
      varianceUsd: out.varianceUsd,
      latencyMs: 1240 + idx * 180,
      estimatedCostUsd: 0.00042,
      findings: out.findings,
      packet: s.expectedPacket,
      rawDocs: s.rawDocs,
      disputeEmailDraft: out.disputeEmailDraft,
      trace: [
        { step: 'Ingest & Normalize', status: 'ok', durationMs: 6, detail: 'Loaded PO, Delivery Receipt, and Vendor Invoice' },
        { step: 'LLM Structured Extract', status: 'ok', durationMs: 1120 + idx * 140, detail: `Extracted ${s.expectedPacket.vendorInvoice.lineItems.length} invoice lines · confidence ${Math.round(s.expectedPacket.extractionConfidence * 100)}%` },
        { step: 'Zod Schema Guard', status: 'ok', durationMs: 2, detail: 'Strict schema validation passed on attempt 1' },
        { step: 'Deterministic 3-Way Match', status: 'ok', durationMs: 3, detail: `${out.findings.length} finding(s) · variance $${Math.abs(out.varianceUsd).toLocaleString()}` },
        { step: 'Policy Router', status: 'ok', durationMs: 1, detail: out.status === 'auto_approved' ? 'Auto-approved (0 variance, high confidence)' : `Routed to Human-in-the-Loop (${out.recommendedAction})` },
      ],
      auditLog: [
        {
          id: `aud-${s.id}-1`,
          timestamp: createdAt,
          actor: 'MatchOps Agent',
          action: out.status === 'auto_approved' ? 'AUTO_APPROVED' : 'FLAGGED_FOR_REVIEW',
          note:
            out.findings.length === 0
              ? 'Clean 3-way match ($0 variance). Scheduled for ERP payout.'
              : `Held payment: ${out.findings.length} discrepancy finding(s) totaling $${Math.abs(out.varianceUsd).toLocaleString()}.`,
        },
      ],
    }
  })
}

export function getCases(): ReconciliationCase[] {
  if (!globalThis.__matchOpsCases) {
    globalThis.__matchOpsCases = seedInitialCases()
  }
  return globalThis.__matchOpsCases
}

export function addCase(c: ReconciliationCase): ReconciliationCase {
  const list = getCases()
  list.unshift(c)
  return c
}

export function resolveCase(
  id: string,
  decision: Extract<CaseStatus, 'approved' | 'disputed'>,
  note?: string
): ReconciliationCase | null {
  const list = getCases()
  const found = list.find((c) => c.id === id)
  if (!found) return null
  found.status = decision
  const entry: AuditEntry = {
    id: `aud-${Date.now()}`,
    timestamp: new Date().toISOString(),
    actor: 'Ops Reviewer',
    action: decision === 'approved' ? 'HUMAN_APPROVED' : 'VENDOR_DISPUTED',
    note:
      note?.trim() ||
      (decision === 'approved'
        ? `Manually approved for payment ($${found.expectedPayableUsd.toLocaleString()}).`
        : `Dispute email queued to ${found.packet.vendorInvoice.vendorEmail || found.vendorName} for $${Math.abs(found.varianceUsd).toLocaleString()} credit memo.`),
  }
  found.auditLog.unshift(entry)
  return found
}

export function getKnownPaidInvoices(): string[] {
  return ['SH-88412']
}
