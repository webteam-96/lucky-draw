import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api'
import Shell from '../components/Shell'

const time = (iso: string) => new Date(iso + 'Z').toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function Winners() {
  const eventId = Number(useParams().id)
  const qc = useQueryClient()
  const event = useQuery({ queryKey: ['event', eventId], queryFn: () => api.event(eventId) })
  const winners = useQuery({ queryKey: ['winners', eventId], queryFn: () => api.winners(eventId) })
  const [confirming, setConfirming] = useState(false)
  const clear = useMutation({
    mutationFn: () => api.clearWinners(eventId),
    onSuccess: () => { setConfirming(false); qc.invalidateQueries() },
  })
  const list = winners.data ?? []

  return (
    <Shell>
      <Link to="/" className="font-bold text-navy underline underline-offset-4">Back to districts</Link>
      <h1 className="mt-4 font-display text-5xl font-black text-navy">Winners</h1>
      <p className="mt-1 text-lg text-ink/75">{event.data?.name}</p>

      {(winners.isError || clear.isError) && (
        <p role="alert" className="mt-6 font-bold text-[#8a1c1c]">{winners.error?.message ?? clear.error?.message}</p>
      )}
      {winners.isPending && <p className="mt-6 text-ink/70">Loading winners…</p>}
      {winners.isSuccess && list.length === 0 && (
        <p className="mt-6 rounded-xl bg-white p-6 text-lg">No winners yet. They appear here as they are drawn.</p>
      )}

      {list.length > 0 && (
        <>
          <ol className="mt-6 divide-y divide-ink/10 rounded-xl bg-white">
            {list.map((r, i) => (
              <li key={r.drawId} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-5 py-3">
                <span className="w-8 text-sm text-ink/55 tabular-nums">{list.length - i}.</span>
                <span className="font-display text-2xl font-black text-navy tabular-nums">{r.displayId}</span>
                <span className={`min-w-0 flex-1 text-lg ${r.status === 'Absent' ? 'text-ink/50' : ''}`}>{r.name}</span>
                {r.status === 'Absent' && <span className="text-sm text-ink/60">absent</span>}
                <span className="text-sm text-ink/60">{time(r.at)}</span>
              </li>
            ))}
          </ol>

          <div className="mt-8 rounded-xl border-2 border-[#8a1c1c]/25 bg-white p-6">
            <p className="text-lg font-bold">Clear the winner list</p>
            <p className="mt-1 text-ink/75">
              Removes all {list.length} winners. Everyone goes back into the draw, and you can upload a new name list. This can't be undone.
            </p>
            {confirming ? (
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  className="h-11 cursor-pointer rounded-full bg-[#8a1c1c] px-5 font-bold text-white hover:bg-[#6e1414] disabled:opacity-60"
                  disabled={clear.isPending} onClick={() => clear.mutate()}
                >
                  {clear.isPending ? 'Clearing…' : `Yes, remove all ${list.length} winners`}
                </button>
                <button className="h-11 cursor-pointer rounded-full px-5 font-bold text-navy ring-2 ring-navy/30 hover:ring-navy" onClick={() => setConfirming(false)}>
                  Keep them
                </button>
              </div>
            ) : (
              <button
                className="mt-4 h-11 cursor-pointer rounded-full px-5 font-bold text-[#8a1c1c] ring-2 ring-[#8a1c1c]/40 hover:ring-[#8a1c1c]"
                onClick={() => setConfirming(true)}
              >
                Clear winner list
              </button>
            )}
          </div>
        </>
      )}
    </Shell>
  )
}
