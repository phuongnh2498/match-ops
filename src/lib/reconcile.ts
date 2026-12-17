import type {
  ExtractedPacket,
  ReconciliationFinding,
} from './schemas'

export interface ReconcileOptions {
  existingInvoiceNumbers?: string[]
  priceTolerancePct?: number
  autoApproveConfidenceFloor?: number
}

export interface ReconcileOutput {
  findings: ReconciliationFinding[]
  poTotalUsd: number
  invoiceTotalUsd: number
  expectedPayableUsd: number
  varianceUsd: number
  recommendedAction: 'auto_approve' | 'hold_for_review' | 'dispute_vendor'
  status: 'auto_approved' | 'needs_review'
  disputeEmailDraft: string
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function normSku(sku: string): string {
  return sku.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
}

function normUnit(u: string): string {
  const s = u.trim().toUpperCase()
  const map: Record<string, string> = {
    EACH: 'EA',
    UNIT: 'EA',
    PCS: 'EA',
    PC: 'EA',
    PIECE: 'EA',
    PIECES: 'EA',
    BOXES: 'BOX',
    BX: 'BOX',
    CASES: 'CASE',
    CS: 'CASE',
    SPOOLS: 'SPOOL',
    SPL: 'SPOOL',
    TONS: 'TON',
    YARDS: 'YD',
    YD3: 'YD',
    CY: 'YD',
    BEAMS: 'EA',
    BEAM: 'EA',
  }
  return map[s] || s
}

export function reconcileThreeWay(
  packet: ExtractedPacket,
  options: ReconcileOptions = {}
): ReconcileOutput {
  const { purchaseOrder: po, deliveryReceipt: receipt, vendorInvoice: inv } = packet
  const priceTolerancePct = options.priceTolerancePct ?? 0.01 // 1% tolerance
  const autoApproveFloor = options.autoApproveConfidenceFloor ?? 0.92
  const findings: ReconciliationFinding[] = []

  const poMap = new Map(po.lineItems.map((li) => [normSku(li.sku), li]))
  const recMap = new Map(receipt.lineItems.map((li) => [normSku(li.sku), li]))

  // 1. Duplicate invoice check
  const existing = (options.existingInvoiceNumbers || []).map((s) => s.trim().toUpperCase())
  if (existing.includes(inv.invoiceNumber.trim().toUpperCase())) {
    findings.push({
      id: `dup-${inv.invoiceNumber}`,
      type: 'duplicate_invoice',
      severity: 'critical',
      title: `Duplicate invoice detected (${inv.invoiceNumber})`,
      detail: `Invoice ${inv.invoiceNumber} from ${inv.vendorName} already exists in AP history. Paying this would double-pay $${inv.totalAmount.toLocaleString()}.`,
      expectedUsd: 0,
      billedUsd: round2(inv.totalAmount),
      varianceUsd: round2(inv.totalAmount),
      evidence: {
        invoice: `Invoice #${inv.invoiceNumber} — Total $${inv.totalAmount.toLocaleString()} (matches previously processed invoice)`,
      },
    })
  }

  let expectedSubtotal = 0

  // 2. Line-by-line 3-way check
  for (const invLine of inv.lineItems) {
    const key = normSku(invLine.sku)
    const poLine = poMap.get(key)
    const recLine = recMap.get(key)

    // Unapproved SKU
    if (!poLine) {
      findings.push({
        id: `unapproved-${key}`,
        type: 'unapproved_sku',
        severity: 'critical',
        sku: invLine.sku,
        title: `Unapproved line item: ${invLine.sku} (${invLine.description})`,
        detail: `Vendor billed ${invLine.quantity} ${invLine.unit} of "${invLine.description}" ($${invLine.lineTotal.toLocaleString()}), which does not appear on PO ${po.poNumber}.`,
        expectedUsd: 0,
        billedUsd: round2(invLine.lineTotal),
        varianceUsd: round2(invLine.lineTotal),
        evidence: {
          po: `Not present on PO ${po.poNumber}`,
          invoice: invLine.sourceQuote || `${invLine.sku} — ${invLine.quantity} ${invLine.unit} @ $${invLine.unitPrice} = $${invLine.lineTotal}`,
        },
      })
      continue
    }

    const poUnit = normUnit(poLine.unit)
    const invUnit = normUnit(invLine.unit)
    const recQty = recLine ? recLine.quantityReceived : 0

    // Unit-of-measure mismatch
    if (poUnit !== invUnit) {
      const expectedLineUsd = round2(Math.min(poLine.quantity, recQty || poLine.quantity) * poLine.unitPrice)
      const variance = round2(invLine.lineTotal - expectedLineUsd)
      findings.push({
        id: `uom-${key}`,
        type: 'uom_mismatch',
        severity: 'critical',
        sku: invLine.sku,
        title: `Unit-of-measure trap on ${invLine.sku}: PO ordered ${poLine.unit}, Invoice billed ${invLine.unit}`,
        detail: `PO ${po.poNumber} priced ${invLine.sku} in ${poLine.unit} ($${poLine.unitPrice}/${poLine.unit}), but vendor billed in ${invLine.unit} ($${invLine.unitPrice}/${invLine.unit}) resulting in a $${Math.abs(variance).toLocaleString()} discrepancy.`,
        expectedUsd: expectedLineUsd,
        billedUsd: round2(invLine.lineTotal),
        varianceUsd: variance,
        evidence: {
          po: poLine.sourceQuote || `${poLine.sku}: ${poLine.quantity} ${poLine.unit} @ $${poLine.unitPrice}`,
          receipt: recLine?.sourceQuote || (recLine ? `${recLine.sku}: ${recLine.quantityReceived} ${recLine.unit} received` : 'No receipt line'),
          invoice: invLine.sourceQuote || `${invLine.sku}: ${invLine.quantity} ${invLine.unit} @ $${invLine.unitPrice} = $${invLine.lineTotal}`,
        },
      })
      expectedSubtotal += expectedLineUsd
      continue
    }

    // Quantity / Short-ship check
    const payableQty = Math.min(poLine.quantity, recQty)
    if (invLine.quantity > payableQty) {
      const overQty = invLine.quantity - payableQty
      const overUsd = round2(overQty * poLine.unitPrice)
      findings.push({
        id: `qty-${key}`,
        type: 'short_ship',
        severity: 'critical',
        sku: invLine.sku,
        title: `Short-ship overbilling on ${invLine.sku}: billed ${invLine.quantity}, received ${recQty}`,
        detail: `Delivery receipt ${receipt.receiptNumber} confirms only ${recQty} ${poLine.unit} delivered (PO ordered ${poLine.quantity}), yet invoice billed ${invLine.quantity} ${invLine.unit}. Overbilled by ${overQty} ${poLine.unit} ($${overUsd.toLocaleString()}).`,
        expectedUsd: round2(payableQty * poLine.unitPrice),
        billedUsd: round2(invLine.quantity * poLine.unitPrice),
        varianceUsd: overUsd,
        evidence: {
          po: poLine.sourceQuote || `${poLine.sku}: ordered ${poLine.quantity} ${poLine.unit}`,
          receipt: recLine?.sourceQuote || `${recLine?.sku || invLine.sku}: received ${recQty} ${poLine.unit}${recLine?.notes ? ` (${recLine.notes})` : ''}`,
          invoice: invLine.sourceQuote || `${invLine.sku}: billed ${invLine.quantity} ${invLine.unit}`,
        },
      })
    }

    // Price overcharge check
    const maxAllowedPrice = poLine.unitPrice * (1 + priceTolerancePct)
    if (invLine.unitPrice > maxAllowedPrice) {
      const unitDiff = round2(invLine.unitPrice - poLine.unitPrice)
      const priceVariance = round2(unitDiff * invLine.quantity)
      findings.push({
        id: `price-${key}`,
        type: 'price_overcharge',
        severity: 'critical',
        sku: invLine.sku,
        title: `Unit price overcharge on ${invLine.sku}: $${invLine.unitPrice} vs PO $${poLine.unitPrice}`,
        detail: `Vendor charged $${invLine.unitPrice}/${invLine.unit} (+$${unitDiff}/unit above contracted PO rate of $${poLine.unitPrice}) across ${invLine.quantity} ${invLine.unit}.`,
        expectedUsd: round2(invLine.quantity * poLine.unitPrice),
        billedUsd: round2(invLine.quantity * invLine.unitPrice),
        varianceUsd: priceVariance,
        evidence: {
          po: poLine.sourceQuote || `${poLine.sku}: $${poLine.unitPrice}/${poLine.unit}`,
          invoice: invLine.sourceQuote || `${invLine.sku}: $${invLine.unitPrice}/${invLine.unit}`,
        },
      })
    }

    // Invoice line arithmetic check
    const calcLineTotal = round2(invLine.quantity * invLine.unitPrice)
    if (Math.abs(calcLineTotal - invLine.lineTotal) > 0.5) {
      const diff = round2(invLine.lineTotal - calcLineTotal)
      findings.push({
        id: `math-${key}`,
        type: 'math_error',
        severity: 'warning',
        sku: invLine.sku,
        title: `Line arithmetic error on ${invLine.sku}`,
        detail: `${invLine.quantity} × $${invLine.unitPrice} = $${calcLineTotal.toLocaleString()}, but invoice states $${invLine.lineTotal.toLocaleString()}.`,
        expectedUsd: calcLineTotal,
        billedUsd: round2(invLine.lineTotal),
        varianceUsd: diff,
        evidence: {
          invoice: invLine.sourceQuote || `${invLine.sku}: ${invLine.quantity} × $${invLine.unitPrice} listed as $${invLine.lineTotal}`,
        },
      })
    }

    expectedSubtotal += round2(payableQty * poLine.unitPrice)
  }

  // 3. Freight / Surcharge check
  const freightOver = round2(inv.freightAmount - po.approvedFreight)
  if (freightOver > 1) {
    findings.push({
      id: `freight-${inv.invoiceNumber}`,
      type: 'unapproved_freight',
      severity: 'warning',
      title: `Unapproved freight / fuel surcharge (+$${freightOver.toLocaleString()})`,
      detail: `PO ${po.poNumber} approved $${po.approvedFreight.toLocaleString()} freight, but invoice billed $${inv.freightAmount.toLocaleString()}.`,
      expectedUsd: round2(po.approvedFreight),
      billedUsd: round2(inv.freightAmount),
      varianceUsd: freightOver,
      evidence: {
        po: `Approved Freight: $${po.approvedFreight.toLocaleString()}`,
        invoice: `Billed Freight / Surcharge: $${inv.freightAmount.toLocaleString()}`,
      },
    })
  }

  // 4. Invoice footer math check
  const summedLines = round2(inv.lineItems.reduce((s, li) => s + li.lineTotal, 0))
  const expectedInvoiceTotalFromParts = round2(summedLines + inv.freightAmount + inv.taxAmount)
  if (Math.abs(expectedInvoiceTotalFromParts - inv.totalAmount) > 1) {
    const diff = round2(inv.totalAmount - expectedInvoiceTotalFromParts)
    findings.push({
      id: `total-math-${inv.invoiceNumber}`,
      type: 'math_error',
      severity: 'warning',
      title: `Invoice grand total mismatch ($${diff > 0 ? '+' : ''}${diff.toLocaleString()})`,
      detail: `Line items ($${summedLines.toLocaleString()}) + freight ($${inv.freightAmount.toLocaleString()}) + tax ($${inv.taxAmount.toLocaleString()}) = $${expectedInvoiceTotalFromParts.toLocaleString()}, but invoice demands $${inv.totalAmount.toLocaleString()}.`,
      expectedUsd: expectedInvoiceTotalFromParts,
      billedUsd: round2(inv.totalAmount),
      varianceUsd: diff,
      evidence: {
        invoice: `Stated Total: $${inv.totalAmount.toLocaleString()} vs Calculated: $${expectedInvoiceTotalFromParts.toLocaleString()}`,
      },
    })
  }

  const expectedTax = round2(expectedSubtotal * po.taxRate)
  const isDuplicate = findings.some((f) => f.type === 'duplicate_invoice')
  const expectedPayableUsd = isDuplicate
    ? 0
    : round2(expectedSubtotal + po.approvedFreight + (po.taxRate > 0 ? expectedTax : Math.min(inv.taxAmount, expectedSubtotal * 0.12)))
  const varianceUsd = round2(inv.totalAmount - expectedPayableUsd)

  const criticalCount = findings.filter((f) => f.severity === 'critical').length
  const warningCount = findings.filter((f) => f.severity === 'warning').length
  const canAutoApprove =
    criticalCount === 0 &&
    warningCount === 0 &&
    Math.abs(varianceUsd) <= 1 &&
    packet.extractionConfidence >= autoApproveFloor

  const recommendedAction: ReconcileOutput['recommendedAction'] = canAutoApprove
    ? 'auto_approve'
    : criticalCount > 0 || varianceUsd > 50
      ? 'dispute_vendor'
      : 'hold_for_review'

  const disputeEmailDraft = buildDisputeEmail(packet, findings, expectedPayableUsd, varianceUsd)

  return {
    findings,
    poTotalUsd: round2(po.totalAmount),
    invoiceTotalUsd: round2(inv.totalAmount),
    expectedPayableUsd,
    varianceUsd,
    recommendedAction,
    status: canAutoApprove ? 'auto_approved' : 'needs_review',
    disputeEmailDraft,
  }
}

function buildDisputeEmail(
  packet: ExtractedPacket,
  findings: ReconciliationFinding[],
  expectedPayableUsd: number,
  varianceUsd: number
): string {
  const { purchaseOrder: po, deliveryReceipt: receipt, vendorInvoice: inv } = packet
  if (findings.length === 0) {
    return `Subject: Payment Approved — Invoice ${inv.invoiceNumber} (PO ${po.poNumber})\n\nHi ${inv.vendorName} Accounts Receivable,\n\nInvoice ${inv.invoiceNumber} ($${inv.totalAmount.toLocaleString()}) matched PO ${po.poNumber} and Delivery Receipt ${receipt.receiptNumber} with $0.00 variance and has been scheduled for payment.\n\nBest,\nAccounts Payable`
  }

  const bullets = findings
    .map((f, idx) => `${idx + 1}. ${f.title} — ${f.detail}`)
    .join('\n')

  return [
    `Subject: Payment Hold / Credit Memo Request — Invoice ${inv.invoiceNumber} (PO ${po.poNumber})`,
    ``,
    `Hi ${inv.vendorName} Billing Team,`,
    ``,
    `We completed a 3-way reconciliation of Invoice ${inv.invoiceNumber} ($${inv.totalAmount.toLocaleString()}) against PO ${po.poNumber} and signed Delivery Receipt ${receipt.receiptNumber}, and placed payment on hold due to a $${Math.abs(varianceUsd).toLocaleString()} discrepancy:`,
    ``,
    bullets,
    ``,
    `Based on contracted PO pricing and confirmed delivered quantities, our approved payable amount is $${expectedPayableUsd.toLocaleString()}. Please issue a revised invoice or credit memo for $${Math.abs(varianceUsd).toLocaleString()} so we can release payment immediately.`,
    ``,
    `Thank you,`,
    `Accounts Payable Operations`,
  ].join('\n')
}
