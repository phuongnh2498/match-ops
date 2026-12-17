import { extractPacketWithOpenRouter } from './llm'
import { reconcileThreeWay } from './reconcile'
import type { ExtractedPacket, FindingType } from './schemas'

export interface EvalCase {
  id: string
  name: string
  category: string
  existingInvoiceNumbers?: string[]
  rawDocs: {
    poText: string
    receiptText: string
    invoiceText: string
  }
  structuredFixture: ExtractedPacket
  expectedFindingTypes: FindingType[]
  expectedVarianceUsd: number
  expectedStatus: 'auto_approved' | 'needs_review'
}

export interface EvalCaseResult {
  id: string
  name: string
  category: string
  passed: boolean
  mode: 'deterministic' | 'openrouter_live'
  latencyMs: number
  estimatedCostUsd: number
  expectedFindingTypes: FindingType[]
  actualFindingTypes: FindingType[]
  expectedVarianceUsd: number
  actualVarianceUsd: number
  expectedStatus: string
  actualStatus: string
  error?: string
}

export const EVAL_CASES: EvalCase[] = [
  {
    id: 'eval-clean-match',
    name: 'Clean 3-way match auto-approves',
    category: 'Precision (No False Positives)',
    rawDocs: {
      poText: 'PO #PO-101 | Vendor: Ridge Lumber | SKU: LUM-2X4 | 2x4x8 Stud | 500 EA @ $4.50 = $2,250.00 | Freight: $100.00 | Tax: 0% | Total: $2,350.00',
      receiptText: 'BOL #B-101 | PO-101 | LUM-2X4: 500 EA received intact',
      invoiceText: 'INV #RL-101 | Vendor: Ridge Lumber | PO-101 | LUM-2X4: 500 EA @ $4.50 = $2,250.00 | Freight: $100.00 | Tax: $0 | Subtotal: $2,250.00 | Total: $2,350.00',
    },
    structuredFixture: {
      purchaseOrder: {
        poNumber: 'PO-101', vendorName: 'Ridge Lumber', approvedFreight: 100, taxRate: 0, totalAmount: 2350,
        lineItems: [{ sku: 'LUM-2X4', description: '2x4x8 Stud', quantity: 500, unit: 'EA', unitPrice: 4.5, lineTotal: 2250 }],
      },
      deliveryReceipt: {
        receiptNumber: 'B-101', poNumber: 'PO-101',
        lineItems: [{ sku: 'LUM-2X4', description: '2x4x8 Stud', quantityReceived: 500, unit: 'EA' }],
      },
      vendorInvoice: {
        invoiceNumber: 'RL-101', poNumber: 'PO-101', vendorName: 'Ridge Lumber', freightAmount: 100, taxAmount: 0, subtotal: 2250, totalAmount: 2350,
        lineItems: [{ sku: 'LUM-2X4', description: '2x4x8 Stud', quantity: 500, unit: 'EA', unitPrice: 4.5, lineTotal: 2250 }],
      },
      extractionConfidence: 0.99,
      extractionNotes: [],
    },
    expectedFindingTypes: [],
    expectedVarianceUsd: 0,
    expectedStatus: 'auto_approved',
  },
  {
    id: 'eval-price-creep',
    name: 'Unit price creep (+7%) caught',
    category: 'Price Overcharge',
    rawDocs: {
      poText: 'PO #PO-102 | Vendor: Metro Steel | SKU: ST-100 | Steel Pipe | 100 EA @ $50.00 = $5,000.00 | Freight: $0 | Tax: 0% | Total: $5,000.00',
      receiptText: 'BOL #B-102 | PO-102 | ST-100: 100 EA received',
      invoiceText: 'INV #MS-202 | Vendor: Metro Steel | PO-102 | ST-100: 100 EA @ $53.50 = $5,350.00 | Freight: $0 | Tax: $0 | Subtotal: $5,350.00 | Total: $5,350.00',
    },
    structuredFixture: {
      purchaseOrder: {
        poNumber: 'PO-102', vendorName: 'Metro Steel', approvedFreight: 0, taxRate: 0, totalAmount: 5000,
        lineItems: [{ sku: 'ST-100', description: 'Steel Pipe', quantity: 100, unit: 'EA', unitPrice: 50, lineTotal: 5000 }],
      },
      deliveryReceipt: {
        receiptNumber: 'B-102', poNumber: 'PO-102',
        lineItems: [{ sku: 'ST-100', description: 'Steel Pipe', quantityReceived: 100, unit: 'EA' }],
      },
      vendorInvoice: {
        invoiceNumber: 'MS-202', poNumber: 'PO-102', vendorName: 'Metro Steel', freightAmount: 0, taxAmount: 0, subtotal: 5350, totalAmount: 5350,
        lineItems: [{ sku: 'ST-100', description: 'Steel Pipe', quantity: 100, unit: 'EA', unitPrice: 53.5, lineTotal: 5350 }],
      },
      extractionConfidence: 0.98,
      extractionNotes: [],
    },
    expectedFindingTypes: ['price_overcharge'],
    expectedVarianceUsd: 350,
    expectedStatus: 'needs_review',
  },
  {
    id: 'eval-short-ship',
    name: 'Short-ship overbilling caught via BOL',
    category: 'Quantity / Receiving',
    rawDocs: {
      poText: 'PO #PO-103 | Vendor: Delta Wire | SKU: DW-14 | Copper Wire Spool | 60 SPOOL @ $90.00 = $5,400.00 | Freight: $0 | Tax: 0% | Total: $5,400.00',
      receiptText: 'BOL #B-103 | PO-103 | DW-14: 48 SPOOL received (12 backordered)',
      invoiceText: 'INV #DW-303 | Vendor: Delta Wire | PO-103 | DW-14: 60 SPOOL @ $90.00 = $5,400.00 | Freight: $0 | Tax: $0 | Subtotal: $5,400.00 | Total: $5,400.00',
    },
    structuredFixture: {
      purchaseOrder: {
        poNumber: 'PO-103', vendorName: 'Delta Wire', approvedFreight: 0, taxRate: 0, totalAmount: 5400,
        lineItems: [{ sku: 'DW-14', description: 'Copper Wire Spool', quantity: 60, unit: 'SPOOL', unitPrice: 90, lineTotal: 5400 }],
      },
      deliveryReceipt: {
        receiptNumber: 'B-103', poNumber: 'PO-103',
        lineItems: [{ sku: 'DW-14', description: 'Copper Wire Spool', quantityReceived: 48, unit: 'SPOOL', notes: '12 backordered' }],
      },
      vendorInvoice: {
        invoiceNumber: 'DW-303', poNumber: 'PO-103', vendorName: 'Delta Wire', freightAmount: 0, taxAmount: 0, subtotal: 5400, totalAmount: 5400,
        lineItems: [{ sku: 'DW-14', description: 'Copper Wire Spool', quantity: 60, unit: 'SPOOL', unitPrice: 90, lineTotal: 5400 }],
      },
      extractionConfidence: 0.97,
      extractionNotes: [],
    },
    expectedFindingTypes: ['short_ship'],
    expectedVarianceUsd: 1080,
    expectedStatus: 'needs_review',
  },
  {
    id: 'eval-uom-trap',
    name: 'UOM trap (BOX ordered, EA billed)',
    category: 'Unit Conversion',
    rawDocs: {
      poText: 'PO #PO-104 | Vendor: Fastener Hub | SKU: BLT-50 | Hex Bolt 100/box | 20 BOX @ $25.00 = $500.00 | Freight: $0 | Tax: 0% | Total: $500.00',
      receiptText: 'BOL #B-104 | PO-104 | BLT-50: 20 BOX received',
      invoiceText: 'INV #FH-404 | Vendor: Fastener Hub | PO-104 | BLT-50: 2000 EA @ $0.40 = $800.00 | Freight: $0 | Tax: $0 | Subtotal: $800.00 | Total: $800.00',
    },
    structuredFixture: {
      purchaseOrder: {
        poNumber: 'PO-104', vendorName: 'Fastener Hub', approvedFreight: 0, taxRate: 0, totalAmount: 500,
        lineItems: [{ sku: 'BLT-50', description: 'Hex Bolt 100/box', quantity: 20, unit: 'BOX', unitPrice: 25, lineTotal: 500 }],
      },
      deliveryReceipt: {
        receiptNumber: 'B-104', poNumber: 'PO-104',
        lineItems: [{ sku: 'BLT-50', description: 'Hex Bolt 100/box', quantityReceived: 20, unit: 'BOX' }],
      },
      vendorInvoice: {
        invoiceNumber: 'FH-404', poNumber: 'PO-104', vendorName: 'Fastener Hub', freightAmount: 0, taxAmount: 0, subtotal: 800, totalAmount: 800,
        lineItems: [{ sku: 'BLT-50', description: 'Hex Bolt', quantity: 2000, unit: 'EA', unitPrice: 0.4, lineTotal: 800 }],
      },
      extractionConfidence: 0.96,
      extractionNotes: [],
    },
    expectedFindingTypes: ['uom_mismatch'],
    expectedVarianceUsd: 300,
    expectedStatus: 'needs_review',
  },
  {
    id: 'eval-unapproved-freight',
    name: 'Hidden freight / fuel surcharge caught',
    category: 'Freight Leakage',
    rawDocs: {
      poText: 'PO #PO-105 | Vendor: Concrete Co | SKU: CON-3000 | Ready-Mix | 50 YD @ $150.00 = $7,500.00 | Approved Freight: $0.00 | Tax: 0% | Total: $7,500.00',
      receiptText: 'BOL #B-105 | PO-105 | CON-3000: 50 YD poured',
      invoiceText: 'INV #CC-505 | Vendor: Concrete Co | PO-105 | CON-3000: 50 YD @ $150.00 = $7,500.00 | Fuel Surcharge (Freight): $425.00 | Tax: $0 | Subtotal: $7,500.00 | Total: $7,925.00',
    },
    structuredFixture: {
      purchaseOrder: {
        poNumber: 'PO-105', vendorName: 'Concrete Co', approvedFreight: 0, taxRate: 0, totalAmount: 7500,
        lineItems: [{ sku: 'CON-3000', description: 'Ready-Mix', quantity: 50, unit: 'YD', unitPrice: 150, lineTotal: 7500 }],
      },
      deliveryReceipt: {
        receiptNumber: 'B-105', poNumber: 'PO-105',
        lineItems: [{ sku: 'CON-3000', description: 'Ready-Mix', quantityReceived: 50, unit: 'YD' }],
      },
      vendorInvoice: {
        invoiceNumber: 'CC-505', poNumber: 'PO-105', vendorName: 'Concrete Co', freightAmount: 425, taxAmount: 0, subtotal: 7500, totalAmount: 7925,
        lineItems: [{ sku: 'CON-3000', description: 'Ready-Mix', quantity: 50, unit: 'YD', unitPrice: 150, lineTotal: 7500 }],
      },
      extractionConfidence: 0.98,
      extractionNotes: [],
    },
    expectedFindingTypes: ['unapproved_freight'],
    expectedVarianceUsd: 425,
    expectedStatus: 'needs_review',
  },
  {
    id: 'eval-duplicate-invoice',
    name: 'Duplicate invoice blocked ($0 payable)',
    category: 'Duplicate Detection',
    existingInvoiceNumbers: ['DUP-999'],
    rawDocs: {
      poText: 'PO #PO-106 | Vendor: ValvePro | SKU: VLV-2 | Gate Valve | 10 EA @ $300.00 = $3,000.00 | Freight: $0 | Tax: 0% | Total: $3,000.00',
      receiptText: 'BOL #B-106 | PO-106 | VLV-2: 10 EA received',
      invoiceText: 'INV #DUP-999 | Vendor: ValvePro | PO-106 | VLV-2: 10 EA @ $300.00 = $3,000.00 | Freight: $0 | Tax: $0 | Subtotal: $3,000.00 | Total: $3,000.00',
    },
    structuredFixture: {
      purchaseOrder: {
        poNumber: 'PO-106', vendorName: 'ValvePro', approvedFreight: 0, taxRate: 0, totalAmount: 3000,
        lineItems: [{ sku: 'VLV-2', description: 'Gate Valve', quantity: 10, unit: 'EA', unitPrice: 300, lineTotal: 3000 }],
      },
      deliveryReceipt: {
        receiptNumber: 'B-106', poNumber: 'PO-106',
        lineItems: [{ sku: 'VLV-2', description: 'Gate Valve', quantityReceived: 10, unit: 'EA' }],
      },
      vendorInvoice: {
        invoiceNumber: 'DUP-999', poNumber: 'PO-106', vendorName: 'ValvePro', freightAmount: 0, taxAmount: 0, subtotal: 3000, totalAmount: 3000,
        lineItems: [{ sku: 'VLV-2', description: 'Gate Valve', quantity: 10, unit: 'EA', unitPrice: 300, lineTotal: 3000 }],
      },
      extractionConfidence: 0.99,
      extractionNotes: [],
    },
    expectedFindingTypes: ['duplicate_invoice'],
    expectedVarianceUsd: 3000,
    expectedStatus: 'needs_review',
  },
  {
    id: 'eval-unapproved-sku',
    name: 'Sneaky unapproved SKU / fee line caught',
    category: 'Unauthorized Charges',
    rawDocs: {
      poText: 'PO #PO-107 | Vendor: Prime HVAC | SKU: FAN-10 | Exhaust Fan | 5 EA @ $400.00 = $2,000.00 | Freight: $0 | Tax: 0% | Total: $2,000.00',
      receiptText: 'BOL #B-107 | PO-107 | FAN-10: 5 EA received',
      invoiceText: 'INV #PH-707 | Vendor: Prime HVAC | PO-107 | FAN-10: 5 EA @ $400.00 = $2,000.00 | MISC-ADMIN: Admin Processing Fee | 1 EA @ $275.00 = $275.00 | Freight: $0 | Tax: $0 | Subtotal: $2,275.00 | Total: $2,275.00',
    },
    structuredFixture: {
      purchaseOrder: {
        poNumber: 'PO-107', vendorName: 'Prime HVAC', approvedFreight: 0, taxRate: 0, totalAmount: 2000,
        lineItems: [{ sku: 'FAN-10', description: 'Exhaust Fan', quantity: 5, unit: 'EA', unitPrice: 400, lineTotal: 2000 }],
      },
      deliveryReceipt: {
        receiptNumber: 'B-107', poNumber: 'PO-107',
        lineItems: [{ sku: 'FAN-10', description: 'Exhaust Fan', quantityReceived: 5, unit: 'EA' }],
      },
      vendorInvoice: {
        invoiceNumber: 'PH-707', poNumber: 'PO-107', vendorName: 'Prime HVAC', freightAmount: 0, taxAmount: 0, subtotal: 2275, totalAmount: 2275,
        lineItems: [
          { sku: 'FAN-10', description: 'Exhaust Fan', quantity: 5, unit: 'EA', unitPrice: 400, lineTotal: 2000 },
          { sku: 'MISC-ADMIN', description: 'Admin Processing Fee', quantity: 1, unit: 'EA', unitPrice: 275, lineTotal: 275 },
        ],
      },
      extractionConfidence: 0.97,
      extractionNotes: [],
    },
    expectedFindingTypes: ['unapproved_sku'],
    expectedVarianceUsd: 275,
    expectedStatus: 'needs_review',
  },
  {
    id: 'eval-ocr-and-math',
    name: 'OCR typo + vendor grand-total math error',
    category: 'OCR & Arithmetic',
    rawDocs: {
      poText: 'PO #PO-108 | Vendor: IronWorks | SKU: PLT-8 | Steel Plate | 10 EA @ $185.00 = $1,850.00 | Freight: $0 | Tax: 0% | Total: $1,850.00',
      receiptText: 'BOL #B-108 | PO-108 | PLT-8: 10 EA received',
      invoiceText: 'INV #IW-808 | Vendor: IronWorks | PO-108 | PLT-8: 10 EA @ $18S.00 = $1,850.00 | Freight: $0 | Tax: $0 | Subtotal: $1,850.00 | TOTAL DUE: $2,050.00',
    },
    structuredFixture: {
      purchaseOrder: {
        poNumber: 'PO-108', vendorName: 'IronWorks', approvedFreight: 0, taxRate: 0, totalAmount: 1850,
        lineItems: [{ sku: 'PLT-8', description: 'Steel Plate', quantity: 10, unit: 'EA', unitPrice: 185, lineTotal: 1850 }],
      },
      deliveryReceipt: {
        receiptNumber: 'B-108', poNumber: 'PO-108',
        lineItems: [{ sku: 'PLT-8', description: 'Steel Plate', quantityReceived: 10, unit: 'EA' }],
      },
      vendorInvoice: {
        invoiceNumber: 'IW-808', poNumber: 'PO-108', vendorName: 'IronWorks', freightAmount: 0, taxAmount: 0, subtotal: 1850, totalAmount: 2050,
        lineItems: [{ sku: 'PLT-8', description: 'Steel Plate', quantity: 10, unit: 'EA', unitPrice: 185, lineTotal: 1850 }],
      },
      extractionConfidence: 0.94,
      extractionNotes: ['Normalized OCR glyph $18S.00 -> $185.00'],
    },
    expectedFindingTypes: ['math_error'],
    expectedVarianceUsd: 200,
    expectedStatus: 'needs_review',
  },
]

export async function runEvalSuite(mode: 'deterministic' | 'openrouter_live'): Promise<{
  summary: {
    total: number
    passed: number
    passRatePct: number
    avgLatencyMs: number
    totalCostUsd: number
    mode: 'deterministic' | 'openrouter_live'
  }
  results: EvalCaseResult[]
}> {
  const results: EvalCaseResult[] = []

  for (const ec of EVAL_CASES) {
    const t0 = Date.now()
    try {
      let packet = ec.structuredFixture
      let cost = 0
      if (mode === 'openrouter_live') {
        const extracted = await extractPacketWithOpenRouter(ec.rawDocs)
        packet = extracted.packet
        cost = extracted.estimatedCostUsd
      }
      const out = reconcileThreeWay(packet, {
        existingInvoiceNumbers: ec.existingInvoiceNumbers,
      })
      const actualTypes = [...new Set(out.findings.map((f) => f.type))].sort()
      const expectedTypes = [...ec.expectedFindingTypes].sort()
      const typesMatch =
        actualTypes.length === expectedTypes.length &&
        actualTypes.every((t, i) => t === expectedTypes[i])
      const varianceMatch = Math.abs(out.varianceUsd - ec.expectedVarianceUsd) <= 1
      const statusMatch = out.status === ec.expectedStatus

      results.push({
        id: ec.id,
        name: ec.name,
        category: ec.category,
        passed: typesMatch && varianceMatch && statusMatch,
        mode,
        latencyMs: Date.now() - t0,
        estimatedCostUsd: cost,
        expectedFindingTypes: expectedTypes,
        actualFindingTypes: actualTypes,
        expectedVarianceUsd: ec.expectedVarianceUsd,
        actualVarianceUsd: out.varianceUsd,
        expectedStatus: ec.expectedStatus,
        actualStatus: out.status,
      })
    } catch (err) {
      results.push({
        id: ec.id,
        name: ec.name,
        category: ec.category,
        passed: false,
        mode,
        latencyMs: Date.now() - t0,
        estimatedCostUsd: 0,
        expectedFindingTypes: ec.expectedFindingTypes,
        actualFindingTypes: [],
        expectedVarianceUsd: ec.expectedVarianceUsd,
        actualVarianceUsd: 0,
        expectedStatus: ec.expectedStatus,
        actualStatus: 'error',
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }

  const passed = results.filter((r) => r.passed).length
  const avgLatencyMs = Math.round(
    results.reduce((s, r) => s + r.latencyMs, 0) / Math.max(results.length, 1)
  )
  const totalCostUsd =
    Math.round(results.reduce((s, r) => s + r.estimatedCostUsd, 0) * 100000) / 100000

  return {
    summary: {
      total: results.length,
      passed,
      passRatePct: Math.round((passed / Math.max(results.length, 1)) * 100),
      avgLatencyMs,
      totalCostUsd,
      mode,
    },
    results,
  }
}
