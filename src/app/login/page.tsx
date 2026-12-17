'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Lock } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)

  function enterWorkspace(userEmail: string) {
    setLoading(true)
    try {
      localStorage.setItem(
        'matchops_user',
        JSON.stringify({
          email: userEmail || 'ops@northstarsteel.com',
          workspace: 'Northstar Construction Group',
        })
      )
    } catch {
      // ignore storage errors
    }
    setTimeout(() => {
      router.push('/app')
    }, 250)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    enterWorkspace(email.trim() || 'ops@northstarsteel.com')
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#0b0b0b] px-4 py-8 text-[#ededed]">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <BrandLogo href="/" />
        <Link href="/app" className="text-xs font-medium text-neutral-400 hover:text-white">
          Skip to live app →
        </Link>
      </div>

      <main className="mx-auto my-10 w-full max-w-md">
        <div className="cal-surface rounded-2xl p-8">
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Sign in to MatchOps
            </h1>
            <p className="mt-1.5 text-xs text-neutral-400">
              Access your 3-way AP reconciliation workspace.
            </p>
          </div>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => enterWorkspace('alex@northstarsteel.com')}
              className="flex w-full items-center justify-center gap-2.5 rounded-full border border-white/[0.12] bg-[#1c1c1c] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-[#242424] disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z" />
                <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              Continue with Google SSO
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => enterWorkspace('demo@matchops.io')}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60"
            >
              Instant Demo Workspace (1-Click)
            </button>
          </div>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-[11px] uppercase tracking-wider text-neutral-500">or email</span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-neutral-300">Work email</label>
              <input
                type="email"
                required
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#0f0f0f] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-white/30 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Continue with email'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
            <Lock className="h-3 w-3" />
            <span>TLS 1.3 encrypted · Zero LLM training on customer invoices</span>
          </div>
        </div>

        <p className="mt-5 text-center text-[11px] text-neutral-500">
          By continuing, you agree to our{' '}
          <Link href="/terms" className="text-neutral-300 underline underline-offset-2">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="text-neutral-300 underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>
      </main>

      <footer className="text-center text-[11px] text-neutral-600">
        © 2026 MatchOps, Inc.
      </footer>
    </div>
  )
}
