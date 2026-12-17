import Link from 'next/link'
import {
  ArrowRight,
  Check,
  Cpu,
  FileSpreadsheet,
  FlaskConical,
  Lock,
  Receipt,
  ShieldCheck,
  Terminal,
  Truck,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0b0b0b] text-[#ededed]">
      {/* Cal.com-style Dark Floating Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0b0b0b]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo href="/" />

          <nav className="hidden items-center gap-7 text-xs font-medium text-neutral-400 md:flex">
            <a href="#how-it-works" className="transition hover:text-white">
              How it works
            </a>
            <a href="#architecture" className="transition hover:text-white">
              Architecture
            </a>
            <a href="#pricing" className="transition hover:text-white">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-neutral-300 transition hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black transition hover:bg-neutral-200"
            >
              Open app
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#141414] px-3.5 py-1.5 text-xs text-neutral-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Agentic 3-way AP reconciliation for physical-economy ops
          </div>

          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white sm:text-6xl sm:leading-[1.06]">
            Stop overpaying vendors by mistake.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-neutral-400 sm:text-base">
            MatchOps reads messy Purchase Orders, signed Bills of Lading, and Vendor Invoices—catching price creep, short-ships, UOM traps, and duplicate bills before money leaves your account.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-neutral-200"
            >
              Launch Ask MatchOps
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#141414] px-6 py-3 text-sm font-medium text-neutral-200 transition hover:border-white/25 hover:text-white"
            >
              Sign in with SSO
            </Link>
          </div>
        </div>

        {/* Framed Dark Product Preview */}
        <div className="cal-surface mx-auto mt-14 max-w-5xl rounded-2xl p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-4">
            <div>
              <div className="text-sm font-semibold text-white">SteelBeam Supply Co.</div>
              <div className="text-xs text-neutral-500">PO-2026-4102 · BOL-99214 · INV-77401</div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-full bg-rose-500/15 px-3 py-1 text-xs font-semibold tabular-nums text-rose-300">
                +$3,440.00 Overcharge Blocked
              </span>
              <Link
                href="/app"
                className="rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-black hover:bg-neutral-200"
              >
                Inspect live →
              </Link>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 items-center gap-3 sm:grid-cols-11">
            <div className="rounded-xl border border-white/[0.07] bg-[#1a1a1a] p-4 sm:col-span-3">
              <div className="flex items-center gap-2 text-xs text-neutral-400">
                <FileSpreadsheet className="h-4 w-4 text-neutral-300" />
                Purchase Order
              </div>
              <div className="mt-2 text-2xl font-semibold tabular-nums text-white">$48,250</div>
              <div className="mt-1 text-[11px] text-neutral-500">200 I-Beams @ $185 · $0 freight</div>
            </div>

            <div className="hidden justify-center sm:flex">
              <ArrowRight className="h-4 w-4 text-neutral-600" />
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#1a1a1a] p-4 sm:col-span-3">
              <div className="flex items-center gap-2 text-xs text-neutral-400">
                <Truck className="h-4 w-4 text-emerald-400" />
                Signed BOL
              </div>
              <div className="mt-2 text-2xl font-semibold tabular-nums text-white">450 units</div>
              <div className="mt-1 text-[11px] text-neutral-500">Verified on site by M. Alvarez</div>
            </div>

            <div className="hidden justify-center sm:flex">
              <ArrowRight className="h-4 w-4 text-neutral-600" />
            </div>

            <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.08] p-4 sm:col-span-3">
              <div className="flex items-center gap-2 text-xs text-rose-300">
                <Receipt className="h-4 w-4" />
                Vendor Invoice
              </div>
              <div className="mt-2 text-2xl font-semibold tabular-nums text-white">$51,690</div>
              <div className="mt-1 text-[11px] text-rose-300/90">Billed $198/ea + $840 fuel fee</div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-white/[0.06] bg-[#101010] p-3.5 sm:grid-cols-4">
            {[
              { k: 'Extraction Guard', v: 'Zod + Auto-Retry' },
              { k: 'Variance Math', v: '100% Deterministic' },
              { k: 'Dispute Draft', v: '1-Click Ready' },
              { k: 'Eval Accuracy', v: '8/8 (100%)' },
            ].map((item) => (
              <div key={item.k} className="text-center">
                <div className="text-[11px] text-neutral-500">{item.k}</div>
                <div className="mt-0.5 text-xs font-medium text-neutral-200">{item.v}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            From messy vendor inbox to clean ERP payout
          </h2>
          <p className="mt-2 text-xs text-neutral-400 sm:text-sm">
            LLMs extract messy unstructured documents. Deterministic TypeScript verifies every dollar.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Ingest any messy packet',
              desc: 'Forward vendor emails, scanned PDFs, CSV ERP exports, and signed delivery tickets. Strict Zod schemas validate every field with auto-retry.',
            },
            {
              step: '02',
              title: 'Deterministic 3-way math',
              desc: 'Pure TypeScript rules catch price creep, short-shipped BOLs, BOX-vs-EA traps, surprise freight, unapproved SKUs, and duplicate invoices.',
            },
            {
              step: '03',
              title: 'Auto-approve or dispute',
              desc: 'Clean $0-variance invoices auto-approve. Exceptions land in a human-in-the-loop inbox with line-item evidence and a drafted vendor dispute email.',
            },
          ].map((c) => (
            <div key={c.step} className="cal-surface rounded-2xl p-6">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.12] bg-[#1c1c1c] text-[11px] font-semibold text-white">
                {c.step}
              </span>
              <h3 className="mt-4 text-base font-semibold text-white">{c.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-neutral-400">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture */}
      <section id="architecture" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            {
              icon: FlaskConical,
              title: 'Adversarial Eval Suite',
              desc: '8 real-world failure modes (including OCR glyph typos like $18S.00, UOM traps, and duplicate billing) tracking accuracy, latency, and cost.',
            },
            {
              icon: Terminal,
              title: 'Native MCP Server',
              desc: 'Zero-dependency stdio JSON-RPC 2.0 server exposing list_exceptions, reconcile_documents, and resolve_exception for AI agents.',
            },
            {
              icon: ShieldCheck,
              title: 'Zero-LLM-Math Guarantee',
              desc: 'Models never calculate totals or approve payouts. Extracted JSON passes strict Zod contracts, timeouts, and deterministic financial logic.',
            },
            {
              icon: Cpu,
              title: 'Audit-Ready HITL Queue',
              desc: 'Every hold, manual approval, and vendor dispute writes a timestamped audit entry with verbatim quotes from the PO, BOL, and Invoice.',
            },
          ].map((item) => {
            const Icon = item.icon
            return (
              <div key={item.title} className="cal-surface rounded-2xl p-6">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-[#1c1c1c] text-neutral-200">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">{item.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Pays for itself on the first caught invoice
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              name: 'Starter',
              price: '$490',
              sub: 'Up to 500 packets / month',
              features: ['3-way PO / BOL / Invoice matching', 'Exceptions inbox & dispute emails', 'CSV & email ingestion'],
              featured: false,
            },
            {
              name: 'Growth',
              price: '$1,490',
              sub: 'Up to 2,500 packets / month',
              features: ['Everything in Starter', 'ERP sync (NetSuite, QuickBooks, Procore)', 'Custom rules & MCP API', 'Dedicated eval regression suite'],
              featured: true,
            },
            {
              name: 'Enterprise',
              price: 'Custom',
              sub: 'Unlimited volume & multi-entity',
              features: ['Forward-deployed integration engineer', 'Private VPC / zero-retention LLMs', 'SSO, RBAC & custom SLAs'],
              featured: false,
            },
          ].map((tier) => (
            <div
              key={tier.name}
              className={`flex flex-col justify-between rounded-2xl p-6 ${
                tier.featured
                  ? 'border border-white/25 bg-[#1b1b1b]'
                  : 'cal-surface'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">{tier.name}</span>
                  {tier.featured && (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                      Popular
                    </span>
                  )}
                </div>
                <div className="mt-4 text-3xl font-semibold tabular-nums text-white">
                  {tier.price}
                  {tier.price !== 'Custom' && (
                    <span className="text-xs font-normal text-neutral-500">/mo</span>
                  )}
                </div>
                <div className="mt-1 text-xs text-neutral-500">{tier.sub}</div>
                <ul className="mt-5 space-y-2.5 text-xs text-neutral-300">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/app"
                className={`mt-7 block w-full rounded-full py-2.5 text-center text-xs font-semibold transition ${
                  tier.featured
                    ? 'bg-white text-black hover:bg-neutral-200'
                    : 'border border-white/[0.12] bg-[#1c1c1c] text-white hover:bg-[#252525]'
                }`}
              >
                Open live workspace
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] bg-[#0b0b0b]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-neutral-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-4">
            <BrandLogo href="/" compact />
            <span className="hidden text-neutral-700 sm:inline">|</span>
            <span className="inline-flex items-center gap-1 text-[11px]">
              <Lock className="h-3 w-3" /> Zero LLM training on customer data
            </span>
          </div>

          <div className="flex items-center gap-6">
            <Link href="/app" className="hover:text-white">
              App
            </Link>
            <Link href="/login" className="hover:text-white">
              Sign in
            </Link>
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <span className="text-neutral-600">© 2026 MatchOps, Inc.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
