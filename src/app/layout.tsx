import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const sans = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'MatchOps — Agentic 3-Way AP Reconciliation',
  description:
    'AI-powered 3-way Purchase Order, Delivery Receipt, and Vendor Invoice reconciliation with schema-validated extraction, deterministic variance math, evals, and MCP.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-[#0b0b0b] font-sans text-[#ededed] antialiased selection:bg-white selection:text-black">
        {children}
      </body>
    </html>
  )
}
