import type { ExtractedPacket } from './schemas'

export interface SampleScenario {
  id: string
  label: string
  industry: string
  summary: string
  rawDocs: {
    poText: string
    receiptText: string
    invoiceText: string
  }
  expectedPacket: ExtractedPacket
  existingInvoiceNumbers?: string[]
}

export const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    id: 'case-steelbeam',
    label: 'SteelBeam Supply Co. — Price Creep + Surprise Fuel Surcharge',
    industry: 'Structural Steel & Construction',
    summary: 'Vendor raised unit price from $185 to $198/beam and tacked on an unapproved $840 fuel surcharge.',
    rawDocs: {
      poText: `PURCHASE ORDER #PO-2026-4102
Vendor: SteelBeam Supply Co. (billing@steelbeamsupply.com)
Date: 2026-12-02 | Job Site: Austin Warehouse Phase 2
Line Items:
- SKU: W12X26-20 | W12x26 Structural I-Beam 20ft | Qty: 200 EA | Unit Price: $185.00 | Total: $37,000.00
- SKU: PLT-BASE-12 | 12x12 Base Plate 3/4" | Qty: 250 EA | Unit Price: $45.00 | Total: $11,250.00
Approved Freight: $0.00 (FOB Destination Included)
Tax: 0% (Resale Exempt)
PO Grand Total: $48,250.00`,
      receiptText: `DELIVERY RECEIPT / BOL #BOL-99214
Ref PO: PO-2026-4102 | Date: 2026-12-09 | Signed By: M. Alvarez (Site Foreman)
Received Items:
- W12X26-20: 200 EA received in good condition
- PLT-BASE-12: 250 EA received in good condition`,
      invoiceText: `VENDOR INVOICE #INV-77401
From: SteelBeam Supply Co. (billing@steelbeamsupply.com)
Ref PO: PO-2026-4102 | Invoice Date: 2026-12-11 | Due: 2027-01-10
Items Billed:
1) W12X26-20 — W12x26 Structural I-Beam 20ft — 200 EA @ $198.00 = $39,600.00
2) PLT-BASE-12 — 12x12 Base Plate 3/4" — 250 EA @ $45.00 = $11,250.00
Subtotal: $50,850.00
Fuel & Flatbed Surcharge (Freight): $840.00
Tax: $0.00
TOTAL DUE: $51,690.00`,
    },
    expectedPacket: {
      purchaseOrder: {
        poNumber: 'PO-2026-4102',
        vendorName: 'SteelBeam Supply Co.',
        vendorEmail: 'billing@steelbeamsupply.com',
        issueDate: '2026-12-02',
        jobSite: 'Austin Warehouse Phase 2',
        approvedFreight: 0,
        taxRate: 0,
        totalAmount: 48250,
        lineItems: [
          {
            sku: 'W12X26-20',
            description: 'W12x26 Structural I-Beam 20ft',
            quantity: 200,
            unit: 'EA',
            unitPrice: 185,
            lineTotal: 37000,
            sourceQuote: 'W12X26-20 | Qty: 200 EA | Unit Price: $185.00 | Total: $37,000.00',
          },
          {
            sku: 'PLT-BASE-12',
            description: '12x12 Base Plate 3/4"',
            quantity: 250,
            unit: 'EA',
            unitPrice: 45,
            lineTotal: 11250,
            sourceQuote: 'PLT-BASE-12 | Qty: 250 EA | Unit Price: $45.00 | Total: $11,250.00',
          },
        ],
      },
      deliveryReceipt: {
        receiptNumber: 'BOL-99214',
        poNumber: 'PO-2026-4102',
        receivedDate: '2026-12-09',
        signedBy: 'M. Alvarez (Site Foreman)',
        lineItems: [
          {
            sku: 'W12X26-20',
            description: 'W12x26 Structural I-Beam 20ft',
            quantityReceived: 200,
            unit: 'EA',
            sourceQuote: 'W12X26-20: 200 EA received in good condition',
          },
          {
            sku: 'PLT-BASE-12',
            description: '12x12 Base Plate 3/4"',
            quantityReceived: 250,
            unit: 'EA',
            sourceQuote: 'PLT-BASE-12: 250 EA received in good condition',
          },
        ],
      },
      vendorInvoice: {
        invoiceNumber: 'INV-77401',
        poNumber: 'PO-2026-4102',
        vendorName: 'SteelBeam Supply Co.',
        vendorEmail: 'billing@steelbeamsupply.com',
        invoiceDate: '2026-12-11',
        dueDate: '2027-01-10',
        freightAmount: 840,
        taxAmount: 0,
        subtotal: 50850,
        totalAmount: 51690,
        lineItems: [
          {
            sku: 'W12X26-20',
            description: 'W12x26 Structural I-Beam 20ft',
            quantity: 200,
            unit: 'EA',
            unitPrice: 198,
            lineTotal: 39600,
            sourceQuote: 'W12X26-20 — 200 EA @ $198.00 = $39,600.00',
          },
          {
            sku: 'PLT-BASE-12',
            description: '12x12 Base Plate 3/4"',
            quantity: 250,
            unit: 'EA',
            unitPrice: 45,
            lineTotal: 11250,
            sourceQuote: 'PLT-BASE-12 — 250 EA @ $45.00 = $11,250.00',
          },
        ],
      },
      extractionConfidence: 0.98,
      extractionNotes: ['All 3 documents parsed cleanly with exact SKU matches.'],
    },
  },
  {
    id: 'case-pacific-elec',
    label: 'Pacific Electrical — Short-Ship (15 Spools Missing) + UOM Trap',
    industry: 'Electrical Distribution',
    summary: 'Delivery receipt signed for 105 spools (15 backordered), but invoice billed all 120 and billed wire nuts by EA instead of BOX.',
    rawDocs: {
      poText: `PURCHASE ORDER #PO-2026-4189
Vendor: Pacific Electrical Distributors (ar@pacificelec.com)
Date: 2026-12-04 | Job Site: Harbor Medical Retrofit
Items:
- RMX-12-2: 12/2 Romex NM-B 250ft Spool | 120 SPOOL @ $112.00 = $13,440.00
- WN-RED-100: Red Winged Wire Connectors (100/box) | 40 BOX @ $18.00 = $720.00
Approved Freight: $150.00 | Tax: 0% | PO Total: $14,310.00`,
      receiptText: `WAREHOUSE RECEIVING TICKET #RCV-5508
PO: PO-2026-4189 | Date: 2026-12-10 | Receiver: D. Chen
- RMX-12-2: 105 SPOOL received (NOTE: 15 spools short-shipped / backordered)
- WN-RED-100: 40 BOX received`,
      invoiceText: `INVOICE #PE-30912
Vendor: Pacific Electrical Distributors (ar@pacificelec.com)
PO: PO-2026-4189 | Date: 2026-12-12
1. RMX-12-2 | 12/2 Romex NM-B 250ft Spool | 120 SPOOL x $112.00 = $13,440.00
2. WN-RED-100 | Red Winged Wire Connectors | 4000 EA x $0.35 = $1,400.00
Freight: $150.00 | Tax: $0.00
Subtotal: $14,840.00 | Total Due: $14,990.00`,
    },
    expectedPacket: {
      purchaseOrder: {
        poNumber: 'PO-2026-4189',
        vendorName: 'Pacific Electrical Distributors',
        vendorEmail: 'ar@pacificelec.com',
        issueDate: '2026-12-04',
        jobSite: 'Harbor Medical Retrofit',
        approvedFreight: 150,
        taxRate: 0,
        totalAmount: 14310,
        lineItems: [
          {
            sku: 'RMX-12-2',
            description: '12/2 Romex NM-B 250ft Spool',
            quantity: 120,
            unit: 'SPOOL',
            unitPrice: 112,
            lineTotal: 13440,
            sourceQuote: 'RMX-12-2: 120 SPOOL @ $112.00 = $13,440.00',
          },
          {
            sku: 'WN-RED-100',
            description: 'Red Winged Wire Connectors (100/box)',
            quantity: 40,
            unit: 'BOX',
            unitPrice: 18,
            lineTotal: 720,
            sourceQuote: 'WN-RED-100: 40 BOX @ $18.00 = $720.00',
          },
        ],
      },
      deliveryReceipt: {
        receiptNumber: 'RCV-5508',
        poNumber: 'PO-2026-4189',
        receivedDate: '2026-12-10',
        signedBy: 'D. Chen',
        lineItems: [
          {
            sku: 'RMX-12-2',
            description: '12/2 Romex NM-B 250ft Spool',
            quantityReceived: 105,
            unit: 'SPOOL',
            notes: '15 spools short-shipped / backordered',
            sourceQuote: 'RMX-12-2: 105 SPOOL received (15 spools short-shipped / backordered)',
          },
          {
            sku: 'WN-RED-100',
            description: 'Red Winged Wire Connectors',
            quantityReceived: 40,
            unit: 'BOX',
            sourceQuote: 'WN-RED-100: 40 BOX received',
          },
        ],
      },
      vendorInvoice: {
        invoiceNumber: 'PE-30912',
        poNumber: 'PO-2026-4189',
        vendorName: 'Pacific Electrical Distributors',
        vendorEmail: 'ar@pacificelec.com',
        invoiceDate: '2026-12-12',
        freightAmount: 150,
        taxAmount: 0,
        subtotal: 14840,
        totalAmount: 14990,
        lineItems: [
          {
            sku: 'RMX-12-2',
            description: '12/2 Romex NM-B 250ft Spool',
            quantity: 120,
            unit: 'SPOOL',
            unitPrice: 112,
            lineTotal: 13440,
            sourceQuote: 'RMX-12-2 | 120 SPOOL x $112.00 = $13,440.00',
          },
          {
            sku: 'WN-RED-100',
            description: 'Red Winged Wire Connectors',
            quantity: 4000,
            unit: 'EA',
            unitPrice: 0.35,
            lineTotal: 1400,
            sourceQuote: 'WN-RED-100 | 4000 EA x $0.35 = $1,400.00',
          },
        ],
      },
      extractionConfidence: 0.96,
      extractionNotes: ['Detected backorder note on RCV-5508 and UOM shift (BOX -> EA) on WN-RED-100.'],
    },
  },
  {
    id: 'case-apex-concrete',
    label: 'Apex Concrete & Aggregate — Clean 3-Way Match (Auto-Approve)',
    industry: 'Concrete & Ready-Mix',
    summary: 'Exact quantity, pricing, and freight match across all 3 documents — safely auto-approved with $0 variance.',
    rawDocs: {
      poText: `PURCHASE ORDER #PO-2026-4210
Vendor: Apex Concrete & Aggregate (ap@apexconcrete.io)
Date: 2026-12-08 | Job Site: Northgate Pad Pour
- MIX-4000PSI: 4000 PSI Ready-Mix Concrete | 80 YD @ $165.00 = $13,200.00
- REBAR-4-20: #4 Rebar 20ft | 140 EA @ $10.00 = $1,400.00
Approved Freight: $250.00 | Tax: 0% | Total: $14,850.00`,
      receiptText: `DELIVERY TICKET #DT-1182
PO: PO-2026-4210 | Date: 2026-12-13 | Signed: R. Morales
- MIX-4000PSI: 80 YD poured and verified
- REBAR-4-20: 140 EA offloaded`,
      invoiceText: `INVOICE #AC-55910
Vendor: Apex Concrete & Aggregate (ap@apexconcrete.io)
PO: PO-2026-4210 | Date: 2026-12-14
- MIX-4000PSI: 80 YD @ $165.00 = $13,200.00
- REBAR-4-20: 140 EA @ $10.00 = $1,400.00
Subtotal: $14,600.00 | Delivery Fee (Freight): $250.00 | Tax: $0.00
Total Due: $14,850.00`,
    },
    expectedPacket: {
      purchaseOrder: {
        poNumber: 'PO-2026-4210',
        vendorName: 'Apex Concrete & Aggregate',
        vendorEmail: 'ap@apexconcrete.io',
        issueDate: '2026-12-08',
        jobSite: 'Northgate Pad Pour',
        approvedFreight: 250,
        taxRate: 0,
        totalAmount: 14850,
        lineItems: [
          {
            sku: 'MIX-4000PSI',
            description: '4000 PSI Ready-Mix Concrete',
            quantity: 80,
            unit: 'YD',
            unitPrice: 165,
            lineTotal: 13200,
            sourceQuote: 'MIX-4000PSI | 80 YD @ $165.00 = $13,200.00',
          },
          {
            sku: 'REBAR-4-20',
            description: '#4 Rebar 20ft',
            quantity: 140,
            unit: 'EA',
            unitPrice: 10,
            lineTotal: 1400,
            sourceQuote: 'REBAR-4-20 | 140 EA @ $10.00 = $1,400.00',
          },
        ],
      },
      deliveryReceipt: {
        receiptNumber: 'DT-1182',
        poNumber: 'PO-2026-4210',
        receivedDate: '2026-12-13',
        signedBy: 'R. Morales',
        lineItems: [
          {
            sku: 'MIX-4000PSI',
            description: '4000 PSI Ready-Mix Concrete',
            quantityReceived: 80,
            unit: 'YD',
            sourceQuote: 'MIX-4000PSI: 80 YD poured and verified',
          },
          {
            sku: 'REBAR-4-20',
            description: '#4 Rebar 20ft',
            quantityReceived: 140,
            unit: 'EA',
            sourceQuote: 'REBAR-4-20: 140 EA offloaded',
          },
        ],
      },
      vendorInvoice: {
        invoiceNumber: 'AC-55910',
        poNumber: 'PO-2026-4210',
        vendorName: 'Apex Concrete & Aggregate',
        vendorEmail: 'ap@apexconcrete.io',
        invoiceDate: '2026-12-14',
        freightAmount: 250,
        taxAmount: 0,
        subtotal: 14600,
        totalAmount: 14850,
        lineItems: [
          {
            sku: 'MIX-4000PSI',
            description: '4000 PSI Ready-Mix Concrete',
            quantity: 80,
            unit: 'YD',
            unitPrice: 165,
            lineTotal: 13200,
            sourceQuote: 'MIX-4000PSI: 80 YD @ $165.00 = $13,200.00',
          },
          {
            sku: 'REBAR-4-20',
            description: '#4 Rebar 20ft',
            quantity: 140,
            unit: 'EA',
            unitPrice: 10,
            lineTotal: 1400,
            sourceQuote: 'REBAR-4-20: 140 EA @ $10.00 = $1,400.00',
          },
        ],
      },
      extractionConfidence: 0.99,
      extractionNotes: ['Clean 3-way match across PO, delivery ticket, and invoice.'],
    },
  },
  {
    id: 'case-summit-hvac',
    label: 'Summit HVAC Parts — Duplicate Invoice + Unapproved Expedite SKU',
    industry: 'Commercial HVAC',
    summary: 'Invoice #SH-88412 was already paid last week AND sneaks in an unapproved $650 rush-handling SKU.',
    existingInvoiceNumbers: ['SH-88412'],
    rawDocs: {
      poText: `PURCHASE ORDER #PO-2026-4090
Vendor: Summit HVAC Parts (invoices@summithvac.com)
Date: 2026-12-01 | Job Site: Metro Tower Mechanical Room
- RTU-CMP-5T: 5-Ton Scroll Compressor | 4 EA @ $2,100.00 = $8,400.00
Approved Freight: $0.00 | Tax: 0% | PO Total: $8,400.00`,
      receiptText: `RECEIPT #WH-3104
PO: PO-2026-4090 | Date: 2026-12-05 | Signed: K. Patel
- RTU-CMP-5T: 4 EA received`,
      invoiceText: `INVOICE #SH-88412 (RE-SENT)
Vendor: Summit HVAC Parts (invoices@summithvac.com)
PO: PO-2026-4090 | Date: 2026-12-06
- RTU-CMP-5T: 5-Ton Scroll Compressor | 4 EA @ $2,100.00 = $8,400.00
- FEE-RUSH-01: Unscheduled Expedite Handling | 1 EA @ $650.00 = $650.00
Subtotal: $9,050.00 | Freight: $0.00 | Tax: $0.00
Total Due: $9,050.00`,
    },
    expectedPacket: {
      purchaseOrder: {
        poNumber: 'PO-2026-4090',
        vendorName: 'Summit HVAC Parts',
        vendorEmail: 'invoices@summithvac.com',
        issueDate: '2026-12-01',
        jobSite: 'Metro Tower Mechanical Room',
        approvedFreight: 0,
        taxRate: 0,
        totalAmount: 8400,
        lineItems: [
          {
            sku: 'RTU-CMP-5T',
            description: '5-Ton Scroll Compressor',
            quantity: 4,
            unit: 'EA',
            unitPrice: 2100,
            lineTotal: 8400,
            sourceQuote: 'RTU-CMP-5T | 4 EA @ $2,100.00 = $8,400.00',
          },
        ],
      },
      deliveryReceipt: {
        receiptNumber: 'WH-3104',
        poNumber: 'PO-2026-4090',
        receivedDate: '2026-12-05',
        signedBy: 'K. Patel',
        lineItems: [
          {
            sku: 'RTU-CMP-5T',
            description: '5-Ton Scroll Compressor',
            quantityReceived: 4,
            unit: 'EA',
            sourceQuote: 'RTU-CMP-5T: 4 EA received',
          },
        ],
      },
      vendorInvoice: {
        invoiceNumber: 'SH-88412',
        poNumber: 'PO-2026-4090',
        vendorName: 'Summit HVAC Parts',
        vendorEmail: 'invoices@summithvac.com',
        invoiceDate: '2026-12-06',
        freightAmount: 0,
        taxAmount: 0,
        subtotal: 9050,
        totalAmount: 9050,
        lineItems: [
          {
            sku: 'RTU-CMP-5T',
            description: '5-Ton Scroll Compressor',
            quantity: 4,
            unit: 'EA',
            unitPrice: 2100,
            lineTotal: 8400,
            sourceQuote: 'RTU-CMP-5T | 4 EA @ $2,100.00 = $8,400.00',
          },
          {
            sku: 'FEE-RUSH-01',
            description: 'Unscheduled Expedite Handling',
            quantity: 1,
            unit: 'EA',
            unitPrice: 650,
            lineTotal: 650,
            sourceQuote: 'FEE-RUSH-01: Unscheduled Expedite Handling | 1 EA @ $650.00',
          },
        ],
      },
      extractionConfidence: 0.97,
      extractionNotes: ['Matched existing paid invoice SH-88412 in AP ledger.'],
    },
  },
]
