import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, roleLabel } from '../api'
import { useMe } from '../useMe'

/** Admin page frame: header with who is signed in, and a sign-out button. */
export default function Shell({ children }: { children: ReactNode }) {
  const me = useMe().data!
  const qc = useQueryClient()
  const navigate = useNavigate()

  async function signOut() {
    await api.logout().catch(() => {}) // even if the call fails, forget the session locally
    qc.clear()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-dvh">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
          <Link to="/" className="rounded font-display text-3xl font-black text-gold focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-gold">
            Lucky Draw
          </Link>
          <div className="flex items-center gap-4">
            <p className="leading-tight sm:text-right">
              <span className="block font-bold">{me.name}</span>
              <span className="text-sm text-white/75">{roleLabel[me.role]}</span>
            </p>
            <button
              onClick={signOut}
              className="h-11 cursor-pointer rounded-lg border-2 border-white/40 px-4 font-bold hover:border-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
    </div>
  )
}
