import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError, api } from '../api'
import { useMe } from '../useMe'

function messageFor(e: unknown) {
  if (!(e instanceof ApiError)) return 'Something went wrong. Try again.'
  if (e.status === 401) return "That email and password don't match. Check both and try again."
  if (e.status === 400) return 'Enter a valid email address and your password.'
  return e.message // 423 lock-out text and network errors come from api.ts / the server
}

export default function Login() {
  const me = useMe()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Back to the page that sent us here; only same-site paths ("/x", never "//other.site").
  const from = (useLocation().state as { from?: string } | null)?.from
  const next = from?.startsWith('/') && !from.startsWith('//') ? from : '/'

  if (me.data) return <Navigate to={next} replace />

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setError(null)
    try {
      const user = await api.login(String(form.get('email')), String(form.get('password')))
      qc.setQueryData(['me'], user)
      navigate(next, { replace: true })
    } catch (err) {
      setError(messageFor(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-royal px-4 py-10 [--notch:var(--color-royal)]">
      <div className="ticket hand-over w-full max-w-3xl overflow-visible rounded-2xl bg-gold shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)]">
        <div className="perf flex items-center justify-between gap-4 px-7 py-6 sm:flex-col sm:items-start sm:justify-between sm:px-9 sm:py-9">
          <h1 className="font-display text-5xl leading-[0.85] font-black text-navy sm:text-7xl">
            Lucky
            <br />
            Draw
          </h1>
          <p className="font-display text-2xl font-bold text-navy/70 tabular-nums sm:text-3xl" aria-hidden="true">
            No. 0001
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-5 px-7 pt-7 pb-8 sm:px-10 sm:py-10" noValidate>
          <div>
            <h2 className="text-2xl font-bold text-ink">Sign in to run your draw</h2>
            <p className="mt-1 text-ink/75">Use the email and password your Super Admin gave you.</p>
          </div>

          <label className="block">
            <span className="mb-1.5 block font-bold text-ink">Email</span>
            <input
              name="email" type="email" autoComplete="username" required
              className="h-12 w-full rounded-lg border-2 border-ink/25 bg-white px-3 text-lg text-ink outline-none focus:border-navy focus:ring-4 focus:ring-navy/20"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-bold text-ink">Password</span>
            <input
              name="password" type="password" autoComplete="current-password" required
              className="h-12 w-full rounded-lg border-2 border-ink/25 bg-white px-3 text-lg text-ink outline-none focus:border-navy focus:ring-4 focus:ring-navy/20"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-lg bg-white/70 px-3 py-2.5 font-bold text-[#8a1c1c]">
              {error}
            </p>
          )}

          <button
            type="submit" disabled={busy}
            className="h-12 w-full cursor-pointer rounded-lg bg-navy text-lg font-bold text-white transition-colors hover:bg-ink focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-navy disabled:cursor-progress disabled:opacity-70"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </main>
  )
}
