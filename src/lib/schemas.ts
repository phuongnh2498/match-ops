import { z } from 'zod'

export const LineItemSchema = z.object({
  sku: z.string().min(1),
  description: z.string().min(1),
  quantity: z.number().nonnegative(),
  unit: z.string().min(1).default('EA'),
  unitPrice: z.number().nonnegative(),
  lineTotal: z.number().nonnegative(),
  sourceQuote: z.string().optional(),
})

export const PurchaseOrderSchema = z.object({
  poNumber: z.string().min(1),
  vendorName: z.string().min(1),
  vendorEmail: z.string().optional(),
  issueDate: z.string().optional(),
  jobSite: z.string().optional(),
  approvedFreight: z.number().nonnegative().default(0),
  taxRate: z.number().min(0).max(0.3).default(0),
  totalAmount: z.number().nonnegative(),
  lineItems: z.array(LineItemSchema).min(1),
})

export const DeliveryLineSchema = z.object({
  sku: z.string().min(1),
  description: z.string().min(1),
  quantityReceived: z.number().nonnegative(),
  unit: z.string().min(1).default('EA'),
  notes: z.string().optional(),
  sourceQuote: z.string().optional(),
})

export const DeliveryReceiptSchema = z.object({
  receiptNumber: z.string().min(1),
  poNumber: z.string().min(1),
  receivedDate: z.string().optional(),
  signedBy: z.string().optional(),
  lineItems: z.array(DeliveryLineSchema).min(1),
})

export const VendorInvoiceSchema = z.object({
  invoiceNumber: z.string().min(1),
  poNumber: z.string().min(1),
  vendorName: z.string().min(1),
  vendorEmail: z.string().optional(),
  invoiceDate: z.string().optional(),
  dueDate: z.string().optional(),
  freightAmount: z.number().nonnegative().default(0),
  taxAmount: z.number().nonnegative().default(0),
  subtotal: z.number().nonnegative(),
  totalAmount: z.number().nonnegative(),
  lineItems: z.array(LineItemSchema).min(1),
})

export const ExtractedPacketSchema = z.object({
  purchaseOrder: PurchaseOrderSchema,
  deliveryReceipt: DeliveryReceiptSchema,
  vendorInvoice: VendorInvoiceSchema,
  extractionConfidence: z.number().min(0).max(1).default(0.95),
  extractionNotes: z.array(z.string()).default([]),
})

export type LineItem = z.infer<typeof LineItemSchema>
export type PurchaseOrder = z.infer<typeof PurchaseOrderSchema>
export type DeliveryReceipt = z.infer<typeof DeliveryReceiptSchema>
export type VendorInvoice = z.infer<typeof VendorInvoiceSchema>
export type ExtractedPacket = z.infer<typeof ExtractedPacketSchema>

export type FindingType =
  | 'price_overcharge'
  | 'short_ship'
  | 'uom_mismatch'
  | 'unapproved_sku'
  | 'unapproved_freight'
  | 'duplicate_invoice'
  | 'math_error'

export interface ReconciliationFinding {
  id: string
  type: FindingType
  severity: 'critical' | 'warning' | 'info'
  sku?: string
  title: string
  detail: string
  expectedUsd: number
  billedUsd: number
  varianceUsd: number
  evidence: {
    po?: string
    receipt?: string
    invoice?: string
  }
}

export interface AgentTraceStep {
  step: string
  status: 'ok' | 'retried' | 'fallback' | 'error'
  durationMs: number
  detail: string
}

export interface AuditEntry {
  id: string
  timestamp: string
  actor: string
  action: string
  note: string
}

export type CaseStatus = 'auto_approved' | 'needs_review' | 'approved' | 'disputed'

export interface ReconciliationCase {
  id: string
  createdAt: string
  industry: string
  vendorName: string
  poNumber: string
  invoiceNumber: string
  status: CaseStatus
  recommendedAction: 'auto_approve' | 'hold_for_review' | 'dispute_vendor'
  extractionMode: 'openrouter_live' | 'deterministic_seed'
  modelUsed: string
  confidence: number
  poTotalUsd: number
  invoiceTotalUsd: number
  expectedPayableUsd: number
  varianceUsd: number
  latencyMs: number
  estimatedCostUsd: number
  findings: ReconciliationFinding[]
  packet: ExtractedPacket
  rawDocs: {
    poText: string
    receiptText: string
    invoiceText: string
  }
  disputeEmailDraft: string
  trace: AgentTraceStep[]
  auditLog: AuditEntry[]
}
