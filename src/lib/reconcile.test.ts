import { describe, expect, it } from 'vitest'
import { EVAL_CASES, runEvalSuite } from './evals'
import { reconcileThreeWay } from './reconcile'
import { SAMPLE_SCENARIOS } from './samples'

describe('MatchOps 3-Way Reconciliation Engine', () => {
  it('passes all 8 deterministic adversarial eval cases with 100% accuracy', async () => {
    const { summary, results } = await runEvalSuite('deterministic')
    for (const r of results) {
      expect(r.passed, `${r.id}: expected ${r.expectedFindingTypes.join(',')} / $${r.expectedVarianceUsd}, got ${r.actualFindingTypes.join(',')} / $${r.actualVarianceUsd}`).toBe(true)
    }
    expect(summary.total).toBe(EVAL_CASES.length)
    expect(summary.passRatePct).toBe(100)
  })

  it('catches price overcharge and unapproved freight on SteelBeam sample', () => {
    const steel = SAMPLE_SCENARIOS.find((s) => s.id === 'case-steelbeam')!
    const out = reconcileThreeWay(steel.expectedPacket)
    expect(out.status).toBe('needs_review')
    expect(out.recommendedAction).toBe('dispute_vendor')
    expect(out.varianceUsd).toBe(3440) // 200 * $13 ($2,600) + $840 freight
    expect(out.findings.map((f) => f.type)).toEqual(
      expect.arrayContaining(['price_overcharge', 'unapproved_freight'])
    )
  })

  it('catches short-ship and UOM trap on Pacific Electrical sample', () => {
    const pac = SAMPLE_SCENARIOS.find((s) => s.id === 'case-pacific-elec')!
    const out = reconcileThreeWay(pac.expectedPacket)
    expect(out.status).toBe('needs_review')
    expect(out.varianceUsd).toBe(2360) // 15 spools * $112 ($1,680) + $680 UOM diff ($1400 - $720)
    expect(out.findings.map((f) => f.type)).toEqual(
      expect.arrayContaining(['short_ship', 'uom_mismatch'])
    )
  })

  it('auto-approves Apex Concrete clean 3-way match', () => {
    const apex = SAMPLE_SCENARIOS.find((s) => s.id === 'case-apex-concrete')!
    const out = reconcileThreeWay(apex.expectedPacket)
    expect(out.status).toBe('auto_approved')
    expect(out.varianceUsd).toBe(0)
    expect(out.findings).toHaveLength(0)
  })

  it('blocks duplicate invoice and unapproved SKU on Summit HVAC sample', () => {
    const hvac = SAMPLE_SCENARIOS.find((s) => s.id === 'case-summit-hvac')!
    const out = reconcileThreeWay(hvac.expectedPacket, {
      existingInvoiceNumbers: hvac.existingInvoiceNumbers,
    })
    expect(out.status).toBe('needs_review')
    expect(out.expectedPayableUsd).toBe(0)
    expect(out.varianceUsd).toBe(9050)
    expect(out.findings.map((f) => f.type)).toEqual(
      expect.arrayContaining(['duplicate_invoice', 'unapproved_sku'])
    )
  })
})
