import Link from 'next/link'
import { BrandLogo } from '@/components/BrandLogo'

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#0b0b0b] px-4 py-8 text-[#ededed] sm:px-6">
      <header className="mx-auto flex max-w-4xl items-center justify-between border-b border-white/[0.06] pb-4">
        <BrandLogo href="/" />
        <Link
          href="/app"
          className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200"
        >
          Open app
        </Link>
      </header>

      <main className="cal-surface mx-auto mt-8 max-w-4xl rounded-2xl p-8 sm:p-10">
        <span className="rounded-full border border-white/[0.1] bg-[#1c1c1c] px-3 py-1 text-[11px] text-neutral-400">
          Last updated: December 2026
        </span>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">Terms of Service</h1>
        <p className="mt-2 text-sm text-neutral-400">
          These Terms govern your access to and use of the MatchOps platform, APIs, and MCP server tools.
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-neutral-300">
          <section>
            <h2 className="text-base font-semibold text-white">1. Service Scope</h2>
            <p className="mt-1.5 text-neutral-400">
              MatchOps provides automated document extraction, deterministic 3-way PO/BOL/Invoice reconciliation, exception workflows, and vendor dispute drafting. MatchOps does not execute bank transfers without customer ERP authorization.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white">2. Human-in-the-Loop Responsibility</h2>
            <p className="mt-1.5 text-neutral-400">
              Customers are responsible for configuring auto-approval thresholds and reviewing flagged exceptions prior to releasing vendor payments or issuing credit-memo disputes.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white">3. Intellectual Property</h2>
            <p className="mt-1.5 text-neutral-400">
              You retain all rights to your submitted Purchase Orders, Bills of Lading, Invoices, and ERP data. MatchOps retains all rights to the platform software, reconciliation engine, and user interface.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white">4. Contact</h2>
            <p className="mt-1.5 text-neutral-400">
              Questions regarding enterprise agreements or SLAs may be directed to{' '}
              <a href="mailto:legal@matchops.io" className="text-white underline">
                legal@matchops.io
              </a>
              .
            </p>
          </section>
        </div>

        <div className="mt-10 flex items-center justify-between border-t border-white/[0.06] pt-5 text-xs text-neutral-400">
          <Link href="/" className="hover:text-white">
            ← Back to Home
          </Link>
          <Link href="/privacy" className="hover:text-white">
            Privacy Policy →
          </Link>
        </div>
      </main>
    </div>
  )
}
