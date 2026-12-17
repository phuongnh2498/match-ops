import fs from 'node:fs'
import path from 'node:path'
import { ExtractedPacketSchema, type AgentTraceStep, type ExtractedPacket } from './schemas'

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'
const REQUEST_TIMEOUT_MS = 25_000
const MAX_CALLS_PER_PROCESS = 200

let callsThisProcess = 0

function loadOpenRouterConfig(): { apiKey: string | null; model: string } {
  let apiKey = process.env.OPENROUTER_API_KEY || null
  let model = process.env.MATCHOPS_LLM_MODEL || process.env.LLM_MODEL || 'openai/gpt-4o-mini'

  if (!apiKey) {
    // Convenience fallback for local monorepo dev: read ../../.env
    const candidates = [
      path.resolve(process.cwd(), '.env'),
      path.resolve(process.cwd(), '../../.env'),
    ]
    for (const file of candidates) {
      try {
        if (!fs.existsSync(file)) continue
        const raw = fs.readFileSync(file, 'utf8')
        for (const line of raw.split('\n')) {
          const trimmed = line.trim()
          if (!trimmed || trimmed.startsWith('#')) continue
          const eq = trimmed.indexOf('=')
          if (eq === -1) continue
          const k = trimmed.slice(0, eq).trim()
          const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '')
          if (k === 'OPENROUTER_API_KEY' && v) apiKey = v
          if (k === 'MATCHOPS_LLM_MODEL' && v) model = v
        }
        if (apiKey) break
      } catch {
        // Ignore filesystem errors in restricted serverless environments
      }
    }
  }

  return { apiKey, model }
}

const SYSTEM_PROMPT = `You are a precision back-office document extraction engine for physical-economy companies (construction subcontractors, distributors, manufacturers).
Given raw messy text from 3 documents (Purchase Order, Delivery Receipt / Bill of Lading, and Vendor Invoice), extract exact structured JSON.

CRITICAL RULES:
- Return ONLY valid JSON matching the exact schema below. No markdown fences, no commentary.
- Preserve exact numbers as printed on each document — DO NOT "fix" vendor overcharges or mismatches! If the invoice has an OCR typo like "$18S.00" or "1,0O0", normalize obvious OCR glyph errors (S->5, O->0) and note it in extractionNotes.
- Always include a verbatim short "sourceQuote" on each line item copied from the input document.
- Use standardized uppercase unit codes when obvious (EA, BOX, CASE, SPOOL, TON, YD, FT).
- Set extractionConfidence between 0.0 and 1.0 (lower if text is ambiguous or heavily corrupted).

JSON SCHEMA:
{
  "purchaseOrder": {
    "poNumber": "string",
    "vendorName": "string",
    "vendorEmail": "string (optional)",
    "issueDate": "string (optional)",
    "jobSite": "string (optional)",
    "approvedFreight": number,
    "taxRate": number (decimal like 0.0825, or 0 if tax-exempt/unspecified),
    "totalAmount": number,
    "lineItems": [{ "sku": "string", "description": "string", "quantity": number, "unit": "string", "unitPrice": number, "lineTotal": number, "sourceQuote": "string" }]
  },
  "deliveryReceipt": {
    "receiptNumber": "string",
    "poNumber": "string",
    "receivedDate": "string (optional)",
    "signedBy": "string (optional)",
    "lineItems": [{ "sku": "string", "description": "string", "quantityReceived": number, "unit": "string", "notes": "string (optional)", "sourceQuote": "string" }]
  },
  "vendorInvoice": {
    "invoiceNumber": "string",
    "poNumber": "string",
    "vendorName": "string",
    "vendorEmail": "string (optional)",
    "invoiceDate": "string (optional)",
    "dueDate": "string (optional)",
    "freightAmount": number,
    "taxAmount": number,
    "subtotal": number,
    "totalAmount": number,
    "lineItems": [{ "sku": "string", "description": "string", "quantity": number, "unit": "string", "unitPrice": number, "lineTotal": number, "sourceQuote": "string" }]
  },
  "extractionConfidence": number,
  "extractionNotes": ["string"]
}`

function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  const first = cleaned.indexOf('{')
  const last = cleaned.lastIndexOf('}')
  if (first === -1 || last === -1) {
    throw new Error('Model response did not contain a JSON object')
  }
  return JSON.parse(cleaned.slice(first, last + 1))
}

async function callOpenRouter(
  apiKey: string,
  model: string,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
): Promise<{ content: string; promptTokens: number; completionTokens: number }> {
  if (callsThisProcess >= MAX_CALLS_PER_PROCESS) {
    throw new Error(`Safety usage ceiling reached (${MAX_CALLS_PER_PROCESS} calls in this process)`)
  }
  callsThisProcess += 1

  const res = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'https://matchops.io',
      'X-Title': 'MatchOps 3-Way Reconciliation Agent',
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`OpenRouter HTTP ${res.status}: ${errText.slice(0, 200)}`)
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>
    usage?: { prompt_tokens?: number; completion_tokens?: number }
  }
  const content = json.choices?.[0]?.message?.content
  if (!content) {
    throw new Error('OpenRouter returned empty content')
  }

  return {
    content,
    promptTokens: json.usage?.prompt_tokens ?? 0,
    completionTokens: json.usage?.completion_tokens ?? 0,
  }
}

export interface ExtractionResult {
  packet: ExtractedPacket
  modelUsed: string
  mode: 'openrouter_live'
  latencyMs: number
  estimatedCostUsd: number
  trace: AgentTraceStep[]
}

export async function extractPacketWithOpenRouter(docs: {
  poText: string
  receiptText: string
  invoiceText: string
}): Promise<ExtractionResult> {
  const { apiKey, model } = loadOpenRouterConfig()
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured')
  }

  const trace: AgentTraceStep[] = []
  const startedAt = Date.now()

  const userPrompt = [
    '=== PURCHASE ORDER ===',
    docs.poText.trim(),
    '',
    '=== DELIVERY RECEIPT / BOL ===',
    docs.receiptText.trim(),
    '',
    '=== VENDOR INVOICE ===',
    docs.invoiceText.trim(),
  ].join('\n')

  trace.push({
    step: 'Ingest & Normalize',
    status: 'ok',
    durationMs: 4,
    detail: `Loaded 3 raw documents (${userPrompt.length.toLocaleString()} chars)`,
  })

  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userPrompt },
  ]

  let totalPromptTokens = 0
  let totalCompletionTokens = 0

  for (let attempt = 1; attempt <= 2; attempt++) {
    const t0 = Date.now()
    const reply = await callOpenRouter(apiKey, model, messages)
    totalPromptTokens += reply.promptTokens
    totalCompletionTokens += reply.completionTokens

    try {
      const parsed = extractJsonObject(reply.content)
      const validated = ExtractedPacketSchema.parse(parsed)

      trace.push({
        step: attempt === 1 ? 'LLM Structured Extract' : 'LLM Retry Extract',
        status: attempt === 1 ? 'ok' : 'retried',
        durationMs: Date.now() - t0,
        detail: `${model} · ${reply.promptTokens + reply.completionTokens} tokens · confidence ${Math.round(validated.extractionConfidence * 100)}%`,
      })
      trace.push({
        step: 'Zod Schema Guard',
        status: 'ok',
        durationMs: 2,
        detail: `Validated ${validated.purchaseOrder.lineItems.length} PO lines, ${validated.deliveryReceipt.lineItems.length} receipt lines, ${validated.vendorInvoice.lineItems.length} invoice lines`,
      })

      // Rough cost estimate for budget models (~$0.15/1M in, $0.60/1M out)
      const estimatedCostUsd =
        Math.round(((totalPromptTokens * 0.15 + totalCompletionTokens * 0.6) / 1_000_000) * 100000) /
        100000

      return {
        packet: validated,
        modelUsed: model,
        mode: 'openrouter_live',
        latencyMs: Date.now() - startedAt,
        estimatedCostUsd,
        trace,
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err)
      if (attempt === 2) {
        trace.push({
          step: 'Zod Schema Guard',
          status: 'error',
          durationMs: Date.now() - t0,
          detail: `Failed after retry: ${errMsg.slice(0, 160)}`,
        })
        throw new Error(`Extraction schema validation failed after retry: ${errMsg}`)
      }
      trace.push({
        step: 'Zod Schema Guard',
        status: 'retried',
        durationMs: Date.now() - t0,
        detail: `Validation failed on attempt 1 — retrying with error feedback`,
      })
      messages.push({ role: 'assistant', content: reply.content })
      messages.push({
        role: 'user',
        content: `Your JSON failed strict Zod schema validation with this error:\n${errMsg}\n\nFix the JSON and return ONLY valid JSON.`,
      })
    }
  }

  throw new Error('Unreachable')
}

export function hasOpenRouterKey(): boolean {
  return Boolean(loadOpenRouterConfig().apiKey)
}

export function getActiveModel(): string {
  return loadOpenRouterConfig().model
}
