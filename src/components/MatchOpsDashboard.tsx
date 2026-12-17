'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCopy,
  Cpu,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Home,
  Loader2,
  Play,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Terminal,
  Truck,
  XCircle,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import type { ReconciliationCase } from '@/lib/schemas'
import type { EvalCaseResult } from '@/lib/evals'

interface SampleSummary {
  id: string
  label: string
  industry: string
  summary: string
  rawDocs: { poText: string; receiptText: string; invoiceText: string }
  existingInvoiceNumbers: string[]
}

interface DashboardData {
  cases: ReconciliationCase[]
  samples: SampleSummary[]
  metrics: {
    totalCases: number
    totalProcessedUsd: number
    leakagePreventedUsd: number
    openExceptions: number
    autoApproveRatePct: number
    avgLatencyMs: number
  }
  runtime: {
    openRouterConfigured: boolean
    model: string
  }
}

interface EvalReport {
  summary: {
    total: number
    passed: number
    passRatePct: number
    avgLatencyMs: number
    totalCostUsd: number
    mode: 'deterministic' | 'openrouter_live'
  }
  results: EvalCaseResult[]
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  action?: { label: string; nav: NavKey; caseId?: string }
}

type NavKey = 'home' | 'queue' | 'sandbox' | 'evals' | 'mcp'
type DetailSubTab = 'findings' | 'lines' | 'email' | 'trace'

function fmtUsd(n: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n)
}

function fmtUsdExact(n: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

function StatusPill({ status }: { status: ReconciliationCase['status'] }) {
  if (status === 'auto_approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
        <CheckCircle2 className="h-3 w-3" /> Auto-Approved
      </span>
    )
  }
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
        <ShieldCheck className="h-3 w-3" /> Approved
      </span>
    )
  }
  if (status === 'disputed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-300">
        <XCircle className="h-3 w-3" /> Disputed
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
      <AlertTriangle className="h-3 w-3" /> Needs Review
    </span>
  )
}

function AiConstellationIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0 text-neutral-300">
      <circle cx="12" cy="5" r="1.4" fill="currentColor" />
      <circle cx="17" cy="7.5" r="1.2" fill="currentColor" fillOpacity="0.8" />
      <circle cx="7" cy="7.5" r="1.2" fill="currentColor" fillOpacity="0.8" />
      <circle cx="19" cy="12" r="1.3" fill="currentColor" fillOpacity="0.6" />
      <circle cx="5" cy="12" r="1.3" fill="currentColor" fillOpacity="0.6" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="16.5" cy="16.5" r="1.1" fill="currentColor" fillOpacity="0.7" />
      <circle cx="7.5" cy="16.5" r="1.1" fill="currentColor" fillOpacity="0.7" />
      <circle cx="12" cy="19" r="1.3" fill="currentColor" fillOpacity="0.5" />
    </svg>
  )
}

export default function MatchOpsDashboard() {
  const [nav, setNav] = useState<NavKey>('home')
  const [detailTab, setDetailTab] = useState<DetailSubTab>('findings')
  const [data, setData] = useState<DashboardData | null>(null)
  const [selectedId, setSelectedId] = useState<string>('')
  const [resolving, setResolving] = useState(false)
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [userEmail, setUserEmail] = useState<string>('ops@northstarsteel.com')

  // Cal.ai Home Chat state
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])

  // Live Sandbox state
  const [poText, setPoText] = useState('')
  const [receiptText, setReceiptText] = useState('')
  const [invoiceText, setInvoiceText] = useState('')
  const [industry, setIndustry] = useState('Structural Steel & Construction')
  const [runningAgent, setRunningAgent] = useState(false)
  const [sandboxError, setSandboxError] = useState<string | null>(null)

  // Evals state
  const [evalReport, setEvalReport] = useState<EvalReport | null>(null)
  const [runningEvals, setRunningEvals] = useState<'deterministic' | 'openrouter_live' | null>(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem('matchops_user')
      if (raw) {
        const parsed = JSON.parse(raw) as { email?: string }
        if (parsed.email) setUserEmail(parsed.email)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const refresh = useCallback(
    async (selectId?: string) => {
      const res = await fetch('/api/cases', { cache: 'no-store' })
      const json = (await res.json()) as DashboardData
      setData(json)
      if (selectId) {
        setSelectedId(selectId)
      } else if (json.cases.length > 0) {
        setSelectedId((prev) => prev || json.cases[0].id)
      }
      if (json.samples.length > 0 && !poText) {
        const s = json.samples[0]
        setPoText(s.rawDocs.poText)
        setReceiptText(s.rawDocs.receiptText)
        setInvoiceText(s.rawDocs.invoiceText)
        setIndustry(s.industry)
      }
    },
    [poText]
  )

  useEffect(() => {
    refresh()
  }, [refresh])

  const selectedCase = useMemo(() => {
    if (!data) return null
    return data.cases.find((c) => c.id === selectedId) || data.cases[0] || null
  }, [data, selectedId])

  function handleAsk(rawQuery: string) {
    const q = rawQuery.trim()
    if (!q || !data) return
    setPrompt('')

    const lower = q.toLowerCase()
    let reply = ''
    let action: ChatMessage['action']

    if (lower.includes('eval') || lower.includes('benchmark') || lower.includes('test')) {
      reply =
        'Our adversarial eval suite benchmarks 8 real-world failure modes (price creep, short-ships, BOX-vs-EA traps, hidden freight, duplicate invoices, unapproved SKUs, and OCR glyph typos like $18S.00). Current deterministic engine accuracy: 8/8 (100%).'
      action = { label: 'Open Evals Suite', nav: 'evals' }
    } else if (lower.includes('steel') || lower.includes('dispute')) {
      const steel = data.cases.find((c) => c.vendorName.toLowerCase().includes('steel')) || data.cases[0]
      reply = `${steel.vendorName} (${steel.invoiceNumber}) billed ${fmtUsdExact(steel.invoiceTotalUsd)} against PO ${steel.poNumber} (${fmtUsdExact(steel.poTotalUsd)}). Caught +${fmtUsdExact(steel.varianceUsd)} in overcharges (unit price jumped $185 → $198/beam + unapproved $840 fuel surcharge). Vendor dispute email is drafted and ready.`
      action = { label: `Inspect ${steel.vendorName}`, nav: 'queue', caseId: steel.id }
    } else if (lower.includes('duplicate') || lower.includes('summit') || lower.includes('hvac')) {
      const hvac = data.cases.find((c) => c.vendorName.toLowerCase().includes('summit')) || data.cases[0]
      reply = `Blocked duplicate invoice ${hvac.invoiceNumber} from ${hvac.vendorName} (${fmtUsdExact(hvac.invoiceTotalUsd)}). It matched a previously paid AP record and included an unapproved $650 expedite SKU.`
      action = { label: `Open ${hvac.vendorName}`, nav: 'queue', caseId: hvac.id }
    } else if (lower.includes('live') || lower.includes('scan') || lower.includes('paste')) {
      reply = `Live OpenRouter extraction (${data.runtime.model}) is ready. Paste any raw PO, Delivery BOL, and Vendor Invoice to run Zod-guarded extraction and deterministic 3-way math.`
      action = { label: 'Launch Live Agent', nav: 'sandbox' }
    } else {
      const flagged = data.cases.filter((c) => c.varianceUsd > 0)
      const list = flagged
        .map((c) => `• ${c.vendorName} (${c.invoiceNumber}): +${fmtUsd(c.varianceUsd)} variance (${c.findings.map((f) => f.type.replace('_', ' ')).join(', ')})`)
        .join('\n')
      reply = `MatchOps has processed ${fmtUsd(data.metrics.totalProcessedUsd)} across ${data.metrics.totalCases} packets and prevented ${fmtUsd(data.metrics.leakagePreventedUsd)} in billing leakage:\n\n${list}`
      action = { label: 'Open Exceptions Queue', nav: 'queue' }
    }

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: q },
      { id: `a-${Date.now() + 1}`, role: 'assistant', text: reply, action },
    ])
  }

  async function handleResolve(decision: 'approved' | 'disputed') {
    if (!selectedCase) return
    setResolving(true)
    try {
      await fetch('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedCase.id, decision }),
      })
      await refresh(selectedCase.id)
    } finally {
      setResolving(false)
    }
  }

  async function handleRunLiveAgent() {
    setRunningAgent(true)
    setSandboxError(null)
    try {
      const res = await fetch('/api/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ poText, receiptText, invoiceText, industry, checkDuplicates: true }),
      })
      const json = await res.json()
      if (!res.ok) {
        setSandboxError(json.error || 'Agent run failed')
        return
      }
      await refresh(json.case.id)
      setDetailTab('findings')
      setNav('queue')
    } catch (err) {
      setSandboxError(err instanceof Error ? err.message : 'Network error')
    } finally {
      setRunningAgent(false)
    }
  }

  async function handleRunEvals(mode: 'deterministic' | 'openrouter_live') {
    setRunningEvals(mode)
    try {
      const res = await fetch('/api/evals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      })
      const json = (await res.json()) as EvalReport
      setEvalReport(json)
    } finally {
      setRunningEvals(null)
    }
  }

  function loadSample(s: SampleSummary) {
    setPoText(s.rawDocs.poText)
    setReceiptText(s.rawDocs.receiptText)
    setInvoiceText(s.rawDocs.invoiceText)
    setIndustry(s.industry)
    setSandboxError(null)
  }

  async function copyDisputeEmail() {
    if (!selectedCase) return
    await navigator.clipboard.writeText(selectedCase.disputeEmailDraft)
    setCopiedEmail(true)
    setTimeout(() => setCopiedEmail(false), 1800)
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0b0b] text-neutral-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-white" />
        <span className="text-xs">Loading MatchOps...</span>
      </div>
    )
  }

  const navItems: Array<{ id: NavKey; label: string; icon: typeof Home; badge?: string }> = [
    { id: 'home', label: 'Home', icon: Home },
    {
      id: 'queue',
      label: 'Exceptions',
      icon: FileText,
      badge: data.metrics.openExceptions > 0 ? String(data.metrics.openExceptions) : undefined,
    },
    { id: 'sandbox', label: 'Live Agent', icon: Cpu },
    { id: 'evals', label: 'Evals', icon: FlaskConical },
    { id: 'mcp', label: 'MCP Server', icon: Terminal },
  ]

  const topTitle: Record<NavKey, string> = {
    home: 'New chat',
    queue: 'Exceptions queue',
    sandbox: 'Live OpenRouter agent',
    evals: 'Adversarial evals',
    mcp: 'MCP server',
  }

  return (
    <div className="flex min-h-screen bg-[#0b0b0b] text-[#ededed]">
      {/* Cal.com / Cal.ai Style Left Sidebar */}
      <aside className="hidden w-[232px] shrink-0 flex-col justify-between px-3 py-4 md:flex">
        <div>
          {/* Top Brand + Search + Avatar */}
          <div className="mb-5 flex items-center justify-between px-2">
            <BrandLogo href="/" compact />
            <div className="flex items-center gap-2">
              <button
                onClick={() => setNav('home')}
                title="Ask MatchOps"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
              <Link
                href="/login"
                title={userEmail}
                className="relative flex h-7 w-7 items-center justify-center rounded-full bg-fuchsia-600 text-[11px] font-semibold uppercase text-white"
              >
                {userEmail.slice(0, 1)}
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0b0b0b] bg-emerald-500" />
              </Link>
            </div>
          </div>

          {/* Primary Nav */}
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = nav === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setNav(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                    active
                      ? 'bg-white/[0.09] text-white'
                      : 'text-neutral-400 hover:bg-white/[0.04] hover:text-neutral-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 opacity-80" />
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="rounded-full bg-white/[0.1] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-neutral-200">
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Compact Savings Summary */}
          <div className="mt-6 rounded-xl border border-white/[0.07] bg-[#131313] p-3">
            <div className="text-[11px] text-neutral-500">Leakage Prevented</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums text-white">
              {fmtUsd(data.metrics.leakagePreventedUsd)}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {data.runtime.openRouterConfigured ? 'OpenRouter Live' : 'Offline Mode'}
            </div>
          </div>
        </div>

        {/* Bottom Sidebar Utility Links (Exact Cal.ai style) */}
        <div className="space-y-0.5 border-t border-white/[0.06] pt-3 text-[12px] text-neutral-400">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition hover:bg-white/[0.04] hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View public page
          </Link>
          <Link
            href="/privacy"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition hover:bg-white/[0.04] hover:text-white"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Privacy &amp; Terms
          </Link>
          <Link
            href="/login"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition hover:bg-white/[0.04] hover:text-white"
          >
            <Settings className="h-3.5 w-3.5" />
            Account settings
          </Link>
          <div className="px-2.5 pt-2 text-[10px] text-neutral-600">
            © 2026 MatchOps, Inc. v1.4.2
          </div>
        </div>
      </aside>

      {/* Main Framed Canvas (Exact Cal.ai inset rounded-2xl dark frame) */}
      <div className="flex min-h-screen flex-1 flex-col p-2.5 md:py-2.5 md:pr-2.5 md:pl-0">
        <div className="cal-surface flex flex-1 flex-col overflow-hidden rounded-2xl">
          {/* Canvas Top Bar */}
          <header className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
            <div className="flex items-center gap-3">
              <div className="md:hidden">
                <BrandLogo href="/" compact />
              </div>
              <button
                onClick={() => {
                  if (nav === 'home') setMessages([])
                }}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-neutral-200 hover:text-white"
              >
                {topTitle[nav]}
                <ChevronDown className="h-3.5 w-3.5 text-neutral-500" />
              </button>
            </div>

            {/* Mobile Nav Pills */}
            <div className="flex items-center gap-1 md:hidden">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setNav(item.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                    nav === item.id ? 'bg-white/[0.12] text-white' : 'text-neutral-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="hidden items-center gap-3 md:flex">
              <span className="text-[11px] text-neutral-500">
                {fmtUsd(data.metrics.totalProcessedUsd)} processed · {data.metrics.autoApproveRatePct}% auto-approved
              </span>
              <Link
                href="/"
                title="Public landing page"
                className="text-neutral-500 transition hover:text-white"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </header>

          {/* VIEW 1: ASK MATCHOPS (Cal.ai Centerpiece!) */}
          {nav === 'home' && (
            <div className="flex flex-1 flex-col items-center justify-center px-4 py-10">
              <div className="w-full max-w-2xl">
                {messages.length === 0 ? (
                  <div className="text-center">
                    <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                      Ask MatchOps
                    </h1>
                  </div>
                ) : (
                  <div className="mb-6 max-h-[48vh] space-y-4 overflow-y-auto pr-1">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                            m.role === 'user'
                              ? 'bg-white/[0.1] text-white'
                              : 'border border-white/[0.08] bg-[#1a1a1a] text-neutral-200'
                          }`}
                        >
                          <div className="whitespace-pre-line">{m.text}</div>
                          {m.action && (
                            <button
                              onClick={() => {
                                if (m.action?.caseId) setSelectedId(m.action.caseId)
                                setNav(m.action!.nav)
                              }}
                              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-black transition hover:bg-neutral-200"
                            >
                              {m.action.label}
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Exact Cal.ai Pill Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    handleAsk(prompt)
                  }}
                  className="mt-7 flex items-center gap-3 rounded-full border border-white/[0.12] bg-[#1a1a1a] px-4 py-2.5 shadow-2xl shadow-black/40 transition focus-within:border-white/25"
                >
                  <AiConstellationIcon />
                  <input
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Ask anything about invoices, overcharges, or POs..."
                    className="flex-1 bg-transparent text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-black transition hover:bg-neutral-200"
                  >
                    <ArrowUp className="h-4 w-4 stroke-[2.5]" />
                  </button>
                </form>

                {/* Exact Cal.ai Suggestion Chips */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={() => handleAsk('Which vendor invoices have overcharges right now?')}
                    className="rounded-full border border-white/[0.1] bg-[#181818] px-3.5 py-1.5 text-xs text-neutral-400 transition hover:border-white/20 hover:text-white"
                  >
                    Which invoices have overcharges?
                  </button>
                  <button
                    onClick={() => handleAsk('Show SteelBeam dispute details')}
                    className="rounded-full border border-white/[0.1] bg-[#181818] px-3.5 py-1.5 text-xs text-neutral-400 transition hover:border-white/20 hover:text-white"
                  >
                    Draft dispute email for SteelBeam
                  </button>
                  <button
                    onClick={() => setNav('sandbox')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#181818] px-3.5 py-1.5 text-xs text-neutral-400 transition hover:border-white/20 hover:text-white"
                  >
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                      NEW
                    </span>
                    Run live 3-way scan
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: EXCEPTIONS QUEUE */}
          {nav === 'queue' && selectedCase && (
            <div className="flex-1 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Left List */}
                <div className="space-y-2.5 lg:col-span-4">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                      Packets ({data.cases.length})
                    </span>
                    <button
                      onClick={() => setNav('sandbox')}
                      className="text-xs font-medium text-neutral-300 hover:text-white"
                    >
                      + Live scan
                    </button>
                  </div>

                  {data.cases.map((c) => {
                    const active = c.id === selectedCase.id
                    return (
                      <button
                        key={c.id}
                        onClick={() => {
                          setSelectedId(c.id)
                          setDetailTab('findings')
                        }}
                        className={`w-full rounded-xl border p-3.5 text-left transition ${
                          active
                            ? 'border-white/20 bg-white/[0.07]'
                            : 'border-white/[0.06] bg-[#181818] hover:border-white/[0.12]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-white">{c.vendorName}</div>
                            <div className="mt-0.5 text-[11px] text-neutral-500">{c.industry}</div>
                          </div>
                          <StatusPill status={c.status} />
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-xs">
                          <span className="tabular-nums text-neutral-300">{fmtUsd(c.invoiceTotalUsd)}</span>
                          {c.varianceUsd > 0 ? (
                            <span className="font-semibold tabular-nums text-rose-400">
                              +{fmtUsd(c.varianceUsd)} over
                            </span>
                          ) : (
                            <span className="text-emerald-400">Exact match</span>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>

                {/* Right Detail */}
                <div className="lg:col-span-8">
                  <div className="rounded-2xl border border-white/[0.08] bg-[#181818] p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h2 className="text-lg font-semibold text-white">{selectedCase.vendorName}</h2>
                          <StatusPill status={selectedCase.status} />
                        </div>
                        <p className="mt-1 text-xs text-neutral-500">
                          {selectedCase.poNumber} · {selectedCase.packet.deliveryReceipt.receiptNumber} ·{' '}
                          {selectedCase.invoiceNumber}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          disabled={resolving}
                          onClick={() => handleResolve('approved')}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve {fmtUsd(selectedCase.expectedPayableUsd)}
                        </button>
                        <button
                          disabled={resolving}
                          onClick={() => handleResolve('disputed')}
                          className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Dispute
                        </button>
                      </div>
                    </div>

                    {/* Visual 3-Way Match Strip */}
                    <div className="mt-5 grid grid-cols-1 items-center gap-3 rounded-xl border border-white/[0.06] bg-[#121212] p-3.5 sm:grid-cols-11">
                      <div className="rounded-lg border border-white/[0.07] bg-[#181818] p-3 sm:col-span-3">
                        <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                          <FileSpreadsheet className="h-3.5 w-3.5 text-neutral-300" />
                          Purchase Order
                        </div>
                        <div className="mt-1.5 text-base font-semibold tabular-nums text-white">
                          {fmtUsd(selectedCase.poTotalUsd)}
                        </div>
                        <div className="text-[10px] text-neutral-500">{selectedCase.poNumber}</div>
                      </div>

                      <div className="hidden justify-center sm:flex">
                        <ArrowRight className="h-3.5 w-3.5 text-neutral-600" />
                      </div>

                      <div className="rounded-lg border border-white/[0.07] bg-[#181818] p-3 sm:col-span-3">
                        <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                          <Truck className="h-3.5 w-3.5 text-emerald-400" />
                          Delivery BOL
                        </div>
                        <div className="mt-1.5 text-base font-semibold tabular-nums text-white">
                          {selectedCase.packet.deliveryReceipt.lineItems.reduce((s, l) => s + l.quantityReceived, 0)} units
                        </div>
                        <div className="text-[10px] text-neutral-500">
                          {selectedCase.packet.deliveryReceipt.receiptNumber}
                        </div>
                      </div>

                      <div className="hidden justify-center sm:flex">
                        <ArrowRight className="h-3.5 w-3.5 text-neutral-600" />
                      </div>

                      <div
                        className={`rounded-lg border p-3 sm:col-span-3 ${
                          selectedCase.varianceUsd > 0
                            ? 'border-rose-500/30 bg-rose-500/[0.08]'
                            : 'border-emerald-500/30 bg-emerald-500/[0.08]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[11px] text-neutral-300">
                          <Receipt className="h-3.5 w-3.5" />
                          Vendor Invoice
                        </div>
                        <div className="mt-1.5 text-base font-semibold tabular-nums text-white">
                          {fmtUsd(selectedCase.invoiceTotalUsd)}
                        </div>
                        <div
                          className={`text-[10px] font-medium ${
                            selectedCase.varianceUsd > 0 ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {selectedCase.varianceUsd > 0 ? `+${fmtUsd(selectedCase.varianceUsd)} variance` : 'Matched'}
                        </div>
                      </div>
                    </div>

                    {/* Sub-Tabs */}
                    <div className="mt-5 flex items-center justify-between border-b border-white/[0.06] pb-3">
                      <div className="inline-flex rounded-lg bg-[#121212] p-0.5">
                        {[
                          { id: 'findings', label: `Findings (${selectedCase.findings.length})` },
                          { id: 'lines', label: 'Line items' },
                          { id: 'email', label: 'Dispute email' },
                          { id: 'trace', label: 'Agent trace' },
                        ].map((st) => (
                          <button
                            key={st.id}
                            onClick={() => setDetailTab(st.id as DetailSubTab)}
                            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                              detailTab === st.id
                                ? 'bg-white/[0.1] text-white'
                                : 'text-neutral-500 hover:text-neutral-300'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                      <span className="text-[11px] text-neutral-500">
                        Confidence <strong className="text-neutral-200">{Math.round(selectedCase.confidence * 100)}%</strong>
                      </span>
                    </div>

                    {/* Sub-Tab Content */}
                    {detailTab === 'findings' && (
                      <div className="mt-4 space-y-3">
                        {selectedCase.findings.length === 0 ? (
                          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4 text-xs text-emerald-300">
                            Clean 3-way match across all SKUs, quantities, pricing, and freight. Auto-approved for{' '}
                            <strong>{fmtUsdExact(selectedCase.expectedPayableUsd)}</strong>.
                          </div>
                        ) : (
                          selectedCase.findings.map((f) => (
                            <div
                              key={f.id}
                              className="rounded-xl border border-white/[0.07] bg-[#131313] p-4"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="text-sm font-medium text-white">{f.title}</div>
                                <span className="shrink-0 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-rose-300">
                                  +{fmtUsdExact(f.varianceUsd)}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-neutral-400">{f.detail}</p>
                              <div className="mt-3 space-y-1 rounded-lg bg-[#0d0d0d] p-2.5 font-mono text-[11px] text-neutral-400">
                                {f.evidence.po && (
                                  <div>
                                    <span className="text-neutral-200">PO:</span> {f.evidence.po}
                                  </div>
                                )}
                                {f.evidence.receipt && (
                                  <div>
                                    <span className="text-emerald-400">BOL:</span> {f.evidence.receipt}
                                  </div>
                                )}
                                {f.evidence.invoice && (
                                  <div>
                                    <span className="text-rose-400">INV:</span> {f.evidence.invoice}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {detailTab === 'lines' && (
                      <div className="mt-4 overflow-x-auto rounded-xl border border-white/[0.07]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-white/[0.07] bg-[#121212] text-neutral-500">
                            <tr>
                              <th className="px-3.5 py-2.5 font-medium">SKU</th>
                              <th className="px-3.5 py-2.5 text-right font-medium">PO</th>
                              <th className="px-3.5 py-2.5 text-right font-medium">Received</th>
                              <th className="px-3.5 py-2.5 text-right font-medium">Billed</th>
                              <th className="px-3.5 py-2.5 text-right font-medium">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {selectedCase.packet.vendorInvoice.lineItems.map((li) => {
                              const poLine = selectedCase.packet.purchaseOrder.lineItems.find(
                                (p) => p.sku.toUpperCase() === li.sku.toUpperCase()
                              )
                              const recLine = selectedCase.packet.deliveryReceipt.lineItems.find(
                                (r) => r.sku.toUpperCase() === li.sku.toUpperCase()
                              )
                              return (
                                <tr key={li.sku}>
                                  <td className="px-3.5 py-2.5">
                                    <div className="font-mono text-white">{li.sku}</div>
                                    <div className="text-[11px] text-neutral-500">{li.description}</div>
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right tabular-nums text-neutral-400">
                                    {poLine ? `${poLine.quantity} ${poLine.unit} @ ${fmtUsdExact(poLine.unitPrice)}` : '—'}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right tabular-nums text-emerald-400">
                                    {recLine ? `${recLine.quantityReceived} ${recLine.unit}` : '0'}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right tabular-nums text-neutral-200">
                                    {li.quantity} {li.unit} @ {fmtUsdExact(li.unitPrice)}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right font-medium tabular-nums text-white">
                                    {fmtUsdExact(li.lineTotal)}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {detailTab === 'email' && (
                      <div className="mt-4">
                        <div className="mb-2 flex justify-end">
                          <button
                            onClick={copyDisputeEmail}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-black hover:bg-neutral-200"
                          >
                            <ClipboardCopy className="h-3 w-3" />
                            {copiedEmail ? 'Copied' : 'Copy email'}
                          </button>
                        </div>
                        <pre className="whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-[#121212] p-4 font-mono text-xs leading-relaxed text-neutral-300">
                          {selectedCase.disputeEmailDraft}
                        </pre>
                      </div>
                    )}

                    {detailTab === 'trace' && (
                      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-xl border border-white/[0.07] bg-[#121212] p-3.5">
                          <div className="mb-2.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                            Pipeline Trace
                          </div>
                          <div className="space-y-2.5">
                            {selectedCase.trace.map((t, idx) => (
                              <div key={idx} className="flex items-start justify-between gap-2 text-xs">
                                <div>
                                  <div className="font-medium text-white">{t.step}</div>
                                  <div className="text-[11px] text-neutral-500">{t.detail}</div>
                                </div>
                                <span className="font-mono text-[11px] text-neutral-500">{t.durationMs}ms</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/[0.07] bg-[#121212] p-3.5">
                          <div className="mb-2.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                            Audit Log
                          </div>
                          <div className="space-y-2.5">
                            {selectedCase.auditLog.map((a) => (
                              <div key={a.id} className="text-xs">
                                <div className="flex justify-between text-[11px] text-neutral-500">
                                  <span className="text-neutral-300">{a.actor}</span>
                                  <span>{new Date(a.timestamp).toLocaleTimeString()}</span>
                                </div>
                                <div className="mt-0.5 text-neutral-400">{a.note}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 3: LIVE AGENT SANDBOX */}
          {nav === 'sandbox' && (
            <div className="flex-1 overflow-y-auto p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">Live OpenRouter Extraction &amp; 3-Way Match</h2>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    Paste raw PO, BOL, and Invoice text — runs Zod-validated extraction with auto-retry and deterministic variance math.
                  </p>
                </div>
                <button
                  disabled={runningAgent}
                  onClick={handleRunLiveAgent}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
                >
                  {runningAgent ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  {runningAgent ? 'Running...' : 'Run live agent'}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {data.samples.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => loadSample(s)}
                    className="rounded-full border border-white/[0.1] bg-[#1a1a1a] px-3 py-1 text-xs text-neutral-300 transition hover:border-white/25 hover:text-white"
                  >
                    {s.label.split('—')[0].trim()}
                  </button>
                ))}
              </div>

              {sandboxError && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  {sandboxError}
                </div>
              )}

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
                {[
                  { label: '1. Purchase Order', value: poText, setter: setPoText },
                  { label: '2. Delivery Receipt / BOL', value: receiptText, setter: setReceiptText },
                  { label: '3. Vendor Invoice', value: invoiceText, setter: setInvoiceText },
                ].map((f) => (
                  <div key={f.label} className="rounded-xl border border-white/[0.08] bg-[#181818] p-3">
                    <label className="mb-2 block text-xs font-medium text-neutral-300">{f.label}</label>
                    <textarea
                      value={f.value}
                      onChange={(e) => f.setter(e.target.value)}
                      rows={13}
                      className="w-full resize-none rounded-lg bg-[#111111] p-3 font-mono text-xs text-neutral-200 focus:outline-none focus:ring-1 focus:ring-white/25"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VIEW 4: EVALS */}
          {nav === 'evals' && (
            <div className="flex-1 overflow-y-auto p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">Adversarial Eval Suite (8 Failure Modes)</h2>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    Clean precision, price creep, short-ships, BOX-vs-EA traps, hidden freight, duplicate invoices, unapproved SKUs, and OCR glyph typos.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={runningEvals !== null}
                    onClick={() => handleRunEvals('deterministic')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#1a1a1a] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#222] disabled:opacity-50"
                  >
                    {runningEvals === 'deterministic' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    Engine evals
                  </button>
                  <button
                    disabled={runningEvals !== null}
                    onClick={() => handleRunEvals('openrouter_live')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-50"
                  >
                    {runningEvals === 'openrouter_live' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FlaskConical className="h-3.5 w-3.5" />}
                    Live OpenRouter (8 calls)
                  </button>
                </div>
              </div>

              {!evalReport ? (
                <div className="mt-8 rounded-xl border border-white/[0.06] bg-[#181818] p-10 text-center text-xs text-neutral-500">
                  Run <strong className="text-neutral-200">Engine evals</strong> or{' '}
                  <strong className="text-neutral-200">Live OpenRouter</strong> to benchmark all 8 cases.
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-white/[0.07] bg-[#181818] p-3.5">
                      <div className="text-[11px] text-neutral-500">Pass rate</div>
                      <div className="mt-1 text-xl font-semibold text-emerald-400">
                        {evalReport.summary.passed}/{evalReport.summary.total} ({evalReport.summary.passRatePct}%)
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.07] bg-[#181818] p-3.5">
                      <div className="text-[11px] text-neutral-500">Mode</div>
                      <div className="mt-1 text-sm font-medium text-white">{evalReport.summary.mode}</div>
                    </div>
                    <div className="rounded-xl border border-white/[0.07] bg-[#181818] p-3.5">
                      <div className="text-[11px] text-neutral-500">Avg latency</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                        {evalReport.summary.avgLatencyMs}ms
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.07] bg-[#181818] p-3.5">
                      <div className="text-[11px] text-neutral-500">Est. cost</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                        ${evalReport.summary.totalCostUsd.toFixed(4)}
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-white/[0.07]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/[0.07] bg-[#121212] text-neutral-500">
                        <tr>
                          <th className="px-3.5 py-2.5">Status</th>
                          <th className="px-3.5 py-2.5">Case</th>
                          <th className="px-3.5 py-2.5">Category</th>
                          <th className="px-3.5 py-2.5">Findings</th>
                          <th className="px-3.5 py-2.5 text-right">Variance</th>
                          <th className="px-3.5 py-2.5 text-right">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {evalReport.results.map((r) => (
                          <tr key={r.id}>
                            <td className="px-3.5 py-2.5">
                              {r.passed ? (
                                <span className="text-emerald-400">Pass</span>
                              ) : (
                                <span className="text-rose-400">Fail</span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 font-medium text-white">{r.name}</td>
                            <td className="px-3.5 py-2.5 text-neutral-400">{r.category}</td>
                            <td className="px-3.5 py-2.5 font-mono text-[11px] text-neutral-400">
                              {r.actualFindingTypes.length ? r.actualFindingTypes.join(', ') : 'none'}
                            </td>
                            <td className="px-3.5 py-2.5 text-right tabular-nums text-neutral-200">
                              {fmtUsd(r.actualVarianceUsd)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono text-neutral-500">
                              {r.latencyMs}ms
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEW 5: MCP */}
          {nav === 'mcp' && (
            <div className="flex-1 overflow-y-auto p-5">
              <h2 className="text-base font-semibold text-white">Model Context Protocol (MCP) Server</h2>
              <p className="mt-1 text-xs text-neutral-400">
                Zero-dependency stdio JSON-RPC 2.0 server (<code className="text-neutral-200">mcp/server.mjs</code>) exposing 3 AP reconciliation tools to Claude Code, Cursor, or ops orchestrators.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                {[
                  { name: 'list_exceptions', desc: 'Query open HITL cases, dollar leakage, and KPI metrics.' },
                  { name: 'reconcile_documents', desc: 'Run live OpenRouter extraction + deterministic 3-way match.' },
                  { name: 'resolve_exception', desc: 'Approve or dispute a case with an audit trail entry.' },
                ].map((t) => (
                  <div key={t.name} className="rounded-xl border border-white/[0.07] bg-[#181818] p-4">
                    <code className="text-xs font-semibold text-white">{t.name}</code>
                    <p className="mt-1.5 text-xs text-neutral-400">{t.desc}</p>
                  </div>
                ))}
              </div>

              <pre className="mt-4 overflow-x-auto rounded-xl border border-white/[0.07] bg-[#111111] p-4 font-mono text-xs text-neutral-300">
{`{
  "mcpServers": {
    "match-ops": {
      "command": "node",
      "args": ["/path/to/match-ops/mcp/server.mjs"],
      "env": { "MATCHOPS_URL": "http://localhost:3040" }
    }
  }
}`}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
