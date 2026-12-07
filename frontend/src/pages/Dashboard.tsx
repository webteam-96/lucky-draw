import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api, roleLabel, type District } from '../api'
import { useMe } from '../useMe'

function DistrictTicket({ d }: { d: District }) {
  return (
    <li className="ticket rounded-xl bg-white shadow-sm [--notch:var(--color-mist)]">
      <div className="perf grid place-items-center bg-gold px-6 py-4 sm:w-44 sm:rounded-l-xl sm:py-6 max-sm:rounded-t-xl">
        <span className="font-display text-5xl font-black text-navy tabular-nums">{d.code}</span>
      </div>
      <div className="flex flex-col justify-center px-6 py-5">
        <p className="text-lg font-bold">{d.name}</p>
        <p className="text-ink/70">Events and draws for this district arrive in the next update.</p>
      </div>
    </li>
  )
}

export default function Dashboard() {
  const me = useMe().data!
  const qc = useQueryClient()
  const navigate = useNavigate()
  const districts = useQuery({ queryKey: ['districts'], queryFn: api.districts })

  async function signOut() {
    await api.logout().catch(() => {}) // even if the call fails, forget the session locally
    qc.clear()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-dvh">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
          <p className="font-display text-3xl font-black text-gold">Lucky Draw</p>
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

      <main className="mx-auto max-w-5xl px-5 py-10">
        <h1 className="font-display text-5xl font-black text-navy">
          {me.role === 'SuperAdmin' ? 'All districts' : 'Your districts'}
        </h1>

        <div className="mt-6">
          {districts.isPending && (
            <ul className="grid gap-5" aria-busy="true" aria-label="Loading districts">
              {[0, 1].map((i) => <li key={i} className="h-24 animate-pulse rounded-xl bg-white/70" />)}
            </ul>
          )}

          {districts.isError && (
            <div role="alert" className="rounded-xl bg-white p-6">
              <p className="font-bold">{districts.error.message}</p>
              <button className="btn-gold mt-4" onClick={() => districts.refetch()}>Try again</button>
            </div>
          )}

          {districts.data?.length === 0 && (
            <div className="rounded-xl border-2 border-dashed border-navy/30 p-8">
              <p className="text-lg font-bold">No districts assigned to you yet</p>
              <p className="mt-1 text-ink/75">Ask your Super Admin to add you to a district, then sign in again.</p>
            </div>
          )}

          {!!districts.data?.length && (
            <ul className="grid gap-5">
              {districts.data.map((d) => <DistrictTicket key={d.id} d={d} />)}
            </ul>
          )}
        </div>
      </main>
    </div>
  )
}
