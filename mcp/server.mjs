#!/usr/bin/env node
/**
 * MatchOps MCP Server (JSON-RPC 2.0 over stdio)
 * Exposes 3-way AP reconciliation tools to AI coding & operations agents
 * (Claude Desktop, Cursor, Claude Code, etc.).
 *
 * Connects to a running MatchOps instance (default: http://localhost:3040).
 */
import readline from 'node:readline'

const BASE_URL = process.env.MATCHOPS_URL || 'http://localhost:3040'

const TOOLS = [
  {
    name: 'list_exceptions',
    description:
      'List all 3-way invoice reconciliation cases, open human-in-the-loop exceptions, and total dollar leakage prevented.',
    inputSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['all', 'needs_review', 'auto_approved', 'approved', 'disputed'],
          description: 'Optional filter by case status',
        },
      },
    },
  },
  {
    name: 'reconcile_documents',
    description:
      'Run the live OpenRouter structured extraction + deterministic 3-way match engine on raw Purchase Order, Delivery Receipt, and Vendor Invoice text.',
    inputSchema: {
      type: 'object',
      required: ['poText', 'receiptText', 'invoiceText'],
      properties: {
        poText: { type: 'string', description: 'Raw Purchase Order text' },
        receiptText: { type: 'string', description: 'Raw Delivery Receipt / BOL text' },
        invoiceText: { type: 'string', description: 'Raw Vendor Invoice text' },
        industry: { type: 'string', description: 'Industry label (optional)' },
      },
    },
  },
  {
    name: 'resolve_exception',
    description: 'Approve or dispute an open reconciliation exception and write an audit trail entry.',
    inputSchema: {
      type: 'object',
      required: ['id', 'decision'],
      properties: {
        id: { type: 'string', description: 'Case ID (e.g. case-steelbeam)' },
        decision: { type: 'string', enum: ['approved', 'disputed'] },
        note: { type: 'string', description: 'Audit note for the decision' },
      },
    },
  },
]

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n')
}

async function handleToolCall(name, args = {}) {
  if (name === 'list_exceptions') {
    const res = await fetch(`${BASE_URL}/api/cases`)
    const data = await res.json()
    const status = args.status && args.status !== 'all' ? args.status : null
    const cases = (data.cases || [])
      .filter((c) => !status || c.status === status)
      .map((c) => ({
        id: c.id,
        vendor: c.vendorName,
        po: c.poNumber,
        invoice: c.invoiceNumber,
        status: c.status,
        invoiceTotalUsd: c.invoiceTotalUsd,
        expectedPayableUsd: c.expectedPayableUsd,
        varianceUsd: c.varianceUsd,
        findings: c.findings.map((f) => `${f.type}: ${f.title} ($${f.varianceUsd})`),
      }))
    return { metrics: data.metrics, cases }
  }

  if (name === 'reconcile_documents') {
    const res = await fetch(`${BASE_URL}/api/reconcile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    return await res.json()
  }

  if (name === 'resolve_exception') {
    const res = await fetch(`${BASE_URL}/api/cases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    return await res.json()
  }

  throw new Error(`Unknown tool: ${name}`)
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity })

rl.on('line', async (line) => {
  if (!line.trim()) return
  let req
  try {
    req = JSON.parse(line)
  } catch {
    return
  }

  const { id, method, params } = req
  try {
    if (method === 'initialize') {
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'match-ops-mcp', version: '0.1.0' },
        },
      })
    }
    if (method === 'notifications/initialized') return
    if (method === 'tools/list') {
      return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } })
    }
    if (method === 'tools/call') {
      const output = await handleToolCall(params?.name, params?.arguments)
      return send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(output, null, 2) }] },
      })
    }
    if (id !== undefined) {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } })
    }
  } catch (err) {
    if (id !== undefined) {
      send({
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: err instanceof Error ? err.message : String(err) },
      })
    }
  }
})
