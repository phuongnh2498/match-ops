import Link from 'next/link'
import { BrandLogo } from '@/components/BrandLogo'

export default function PrivacyPage() {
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
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">Privacy Policy</h1>
        <p className="mt-2 text-sm text-neutral-400">
          MatchOps, Inc. respects the confidentiality of your financial, procurement, and vendor records.
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-neutral-300">
          <section>
            <h2 className="text-base font-semibold text-white">1. Information We Process</h2>
            <p className="mt-1.5 text-neutral-400">
              When you use MatchOps to reconcile Purchase Orders, Bills of Lading, and Vendor Invoices, we process only the document text, line-item metadata, and operator audit logs necessary to perform 3-way reconciliation and exception routing.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white">2. Zero Model Training Guarantee</h2>
            <p className="mt-1.5 text-neutral-400">
              Customer documents, vendor pricing, negotiated PO rates, and invoice records are never used to train foundation models or shared across customer tenants. All LLM extraction requests are routed through zero-retention API endpoints.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white">3. Security &amp; Isolation</h2>
            <p className="mt-1.5 text-neutral-400">
              All traffic is encrypted in transit via TLS 1.3 and at rest using AES-256. Financial variance calculations run deterministically inside isolated application boundaries with full operator audit trails.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white">4. Contact</h2>
            <p className="mt-1.5 text-neutral-400">
              Workspace administrators may export or permanently delete tenant data at any time by contacting{' '}
              <a href="mailto:privacy@matchops.io" className="text-white underline">
                privacy@matchops.io
              </a>
              .
            </p>
          </section>
        </div>

        <div className="mt-10 flex items-center justify-between border-t border-white/[0.06] pt-5 text-xs text-neutral-400">
          <Link href="/" className="hover:text-white">
            ← Back to Home
          </Link>
          <Link href="/terms" className="hover:text-white">
            Terms of Service →
          </Link>
        </div>
      </main>
    </div>
  )
}
