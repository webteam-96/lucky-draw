import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, type District } from '../api'
import Shell from '../components/Shell'
import { useMe } from '../useMe'

const linkBtn =
  'inline-flex h-11 items-center rounded-lg px-4 font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-navy'

function Events({ district, canCreate }: { district: District; canCreate: boolean }) {
  const qc = useQueryClient()
  const events = useQuery({ queryKey: ['events', district.id], queryFn: () => api.events(district.id) })
  const [name, setName] = useState('')
  const create = useMutation({
    mutationFn: () => api.createEvent(district.id, name.trim()),
    onSuccess: () => {
      setName('')
      qc.invalidateQueries({ queryKey: ['events', district.id] })
    },
  })

  function onCreate(e: FormEvent) {
    e.preventDefault()
    if (name.trim()) create.mutate()
  }

  return (
    <div className="space-y-3">
      {events.isPending && <p className="text-ink/70">Loading events…</p>}
      {events.isError && <p role="alert" className="font-bold text-[#8a1c1c]">{events.error.message}</p>}
      {events.data?.length === 0 && (
        <p className="text-ink/75">
          {canCreate ? 'No events yet. Create one below.' : 'No events yet. Ask your Super Admin to create one.'}
        </p>
      )}
      {events.data?.map((ev) => (
        <div key={ev.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-mist/60 px-4 py-3">
          <div>
            <p className="font-bold">{ev.name}</p>
            <p className="text-sm text-ink/70">
              {ev.participants === 0
                ? 'No names uploaded yet'
                : `${ev.participants.toLocaleString()} names, ${(ev.participants - ev.remaining).toLocaleString()} drawn`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/events/${ev.id}/upload`} className={`${linkBtn} border-2 border-navy/30 text-navy hover:border-navy`}>
              Upload names
            </Link>
            {ev.participants > 0 && (
              <Link to={`/events/${ev.id}/draw`} className={`${linkBtn} bg-navy text-white hover:bg-ink`}>
                Open draw
              </Link>
            )}
            {ev.participants > 0 && <CopyLink path={`/draw/${ev.id}/${ev.drawKey}`} className={`${linkBtn} cursor-pointer border-2 border-navy/30 text-navy hover:border-navy`} />}
            {ev.participants > 0 && (
              <Link to={`/events/${ev.id}/winners`} className={`${linkBtn} border-2 border-navy/30 text-navy hover:border-navy`}>
                Winners ({(ev.participants - ev.remaining).toLocaleString()})
              </Link>
            )}
          </div>
        </div>
      ))}
      {canCreate && (
        <form onSubmit={onCreate} className="flex flex-wrap gap-2 pt-1">
          <label className="sr-only" htmlFor={`new-event-${district.id}`}>New event name</label>
          <input
            id={`new-event-${district.id}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={200}
            placeholder="New event name, e.g. District Conference 2027"
            className="h-11 min-w-0 flex-1 rounded-lg border-2 border-ink/20 bg-white px-3 outline-none focus:border-navy focus:ring-4 focus:ring-navy/15"
          />
          <button disabled={!name.trim() || create.isPending} className={`${linkBtn} cursor-pointer bg-gold text-ink hover:bg-gold-deep disabled:cursor-not-allowed disabled:opacity-50`}>
            {create.isPending ? 'Creating…' : 'Create event'}
          </button>
          {create.isError && <p role="alert" className="w-full font-bold text-[#8a1c1c]">{create.error.message}</p>}
        </form>
      )}
    </div>
  )
}

function DistrictTicket({ d, canCreate }: { d: District; canCreate: boolean }) {
  return (
    <li className="ticket rounded-xl bg-white shadow-sm [--notch:var(--color-mist)]">
      <div className="perf grid place-items-center bg-gold px-6 py-4 sm:w-44 sm:rounded-l-xl sm:py-6 max-sm:rounded-t-xl">
        <span className="font-display text-5xl font-black text-navy tabular-nums">{d.code}</span>
      </div>
      <div className="space-y-3 px-6 py-5">
        <p className="text-lg font-bold">{d.name}</p>
        <Events district={d} canCreate={canCreate} />
      </div>
    </li>
  )
}

export default function Dashboard() {
  const me = useMe().data!
  const districts = useQuery({ queryKey: ['districts'], queryFn: api.districts })
  const isSuper = me.role === 'SuperAdmin'

  return (
    <Shell>
      <h1 className="font-display text-5xl font-black text-navy">{isSuper ? 'All districts' : 'Your districts'}</h1>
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
            {districts.data.map((d) => <DistrictTicket key={d.id} d={d} canCreate={isSuper} />)}
          </ul>
        )}
      </div>
    </Shell>
  )
}

/** The public draw link: whoever has it can run the draw without signing in. */
function CopyLink({ path, className }: { path: string; className: string }) {
  const [copied, setCopied] = useState(false)
  const url = location.origin + path
  return (
    <button
      className={className} title={url}
      onClick={() => navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })}
    >
      {copied ? 'Link copied' : 'Copy draw link'}
    </button>
  )
}
