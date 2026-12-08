import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type DragEvent } from 'react'
import { Link, useParams } from 'react-router'
import { api, type ImportResult } from '../api'
import Shell from '../components/Shell'

export default function Upload() {
  const eventId = Number(useParams().id)
  const qc = useQueryClient()
  const event = useQuery({ queryKey: ['event', eventId], queryFn: () => api.event(eventId) })
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const preview = useMutation({ mutationFn: (f: File) => api.importFile(eventId, f, true) })
  const save = useMutation({
    mutationFn: (f: File) => api.importFile(eventId, f, false),
    onSuccess: () => qc.invalidateQueries(),
  })

  function choose(f: File | undefined) {
    if (!f) return
    setFile(f)
    save.reset()
    preview.mutate(f)
  }
  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragOver(false)
    choose(e.dataTransfer.files[0])
  }

  const ev = event.data
  const drawsStarted = !!ev && ev.remaining < ev.participants
  const result: ImportResult | undefined = save.data ?? preview.data

  return (
    <Shell>
      <Link to="/" className="font-bold text-navy underline underline-offset-4">Back to districts</Link>
      {event.isError && <p role="alert" className="mt-6 font-bold text-[#8a1c1c]">{event.error.message}</p>}
      {ev && (
        <>
          <h1 className="mt-4 font-display text-5xl font-black text-navy">{ev.name}</h1>
          <p className="mt-1 text-lg text-ink/75">District {ev.districtCode}. Upload the registration report to load the names for the draw.</p>
          <p className="mt-2 text-ink/75">
            The sheet needs a <strong>Name</strong> column. <strong>Mobile</strong> is optional (it removes duplicate registrations), and so is{' '}
            <strong>ID</strong> (otherwise names are numbered 0001, 0002…).{' '}
            <a href="/sample-names.xlsx" download className="font-bold text-navy underline underline-offset-4">Download a sample file</a>
          </p>

          {drawsStarted ? (
            <div className="mt-8 rounded-xl bg-white p-6">
              <p className="text-lg font-bold">Draws have started, so this list is locked</p>
              <p className="mt-1 text-ink/75">
                {ev.participants.toLocaleString()} names are loaded and {(ev.participants - ev.remaining).toLocaleString()} have been drawn.
                To upload a new list, first clear the winner list on the{' '}
                <Link to={`/events/${ev.id}/winners`} className="font-bold text-navy underline underline-offset-4">Winners page</Link>.
              </p>
              <Link to={`/events/${ev.id}/draw`} className="btn-gold mt-4">Open the draw</Link>
            </div>
          ) : save.isSuccess ? (
            <div className="mt-8 rounded-xl bg-white p-6" role="status">
              <p className="text-lg font-bold">{save.data.entries.toLocaleString()} names imported</p>
              <p className="mt-1 text-ink/75">The draw is ready.</p>
              <Link to={`/events/${ev.id}/draw`} className="btn-gold mt-4">Open the draw</Link>
            </div>
          ) : (
            <>
              {ev.participants > 0 && (
                <p className="mt-6 rounded-lg bg-white px-4 py-3">
                  {ev.participants.toLocaleString()} names are already loaded. Importing a new file replaces them.
                </p>
              )}
              <label
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                className={`mt-6 flex cursor-pointer flex-col items-center gap-2 rounded-xl border-3 border-dashed px-6 py-10 text-center transition-colors focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-navy ${dragOver ? 'border-navy bg-white' : 'border-navy/30 bg-white/60 hover:border-navy/60'}`}
              >
                <span className="text-lg font-bold">{file ? file.name : 'Choose the registration report'}</span>
                <span className="text-ink/70">Excel (.xlsx), up to 10 MB. You can also drop the file here.</span>
                <input type="file" accept=".xlsx" className="sr-only" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              {preview.isPending && <p className="mt-6 text-lg">Reading the file…</p>}
              {preview.isError && <p role="alert" className="mt-6 rounded-lg bg-white px-4 py-3 font-bold text-[#8a1c1c]">{preview.error.message}</p>}
            </>
          )}

          {result && !drawsStarted && (
            <section className="mt-8 space-y-6" aria-label="File check">
              {!save.isSuccess && (
                <div className="rounded-xl bg-white p-6">
                  <p className="text-xl">
                    <strong>{result.rowsRead.toLocaleString()}</strong> rows read.{' '}
                    <strong>{result.entries.toLocaleString()}</strong> names will go into the draw.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button className="btn-gold" disabled={save.isPending} onClick={() => file && save.mutate(file)}>
                      {save.isPending ? 'Importing…' : `Import ${result.entries.toLocaleString()} names`}
                    </button>
                  </div>
                  {save.isError && <p role="alert" className="mt-3 font-bold text-[#8a1c1c]">{save.error.message}</p>}
                </div>
              )}

              {result.skipped.length > 0 && (
                <details className="rounded-xl bg-white p-6">
                  <summary className="cursor-pointer text-lg font-bold">
                    {result.skipped.length} rows left out:{' '}
                    {Object.entries(Object.groupBy(result.skipped, (s) => s.reason))
                      .map(([reason, rows]) => `${rows!.length} ${reason.toLowerCase()}`).join(', ')}
                  </summary>
                  <table className="mt-4 w-full text-left">
                    <thead><tr className="border-b border-ink/15"><th className="py-2 pr-4">Row</th><th className="py-2 pr-4">Name</th><th className="py-2">Reason</th></tr></thead>
                    <tbody>
                      {result.skipped.map((s) => (
                        <tr key={s.row} className="border-b border-ink/10"><td className="py-1.5 pr-4 tabular-nums">{s.row}</td><td className="py-1.5 pr-4">{s.name || '—'}</td><td className="py-1.5">{s.reason}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              )}

              <details className="rounded-xl bg-white p-6">
                <summary className="cursor-pointer text-lg font-bold">First {result.sample.length} names, as they will appear in the draw</summary>
                <table className="mt-4 w-full text-left">
                  <thead><tr className="border-b border-ink/15"><th className="py-2 pr-4">ID</th><th className="py-2">Name</th></tr></thead>
                  <tbody>
                    {result.sample.map((e) => (
                      <tr key={e.displayId} className="border-b border-ink/10"><td className="py-1.5 pr-4 font-display text-lg font-bold tabular-nums">{e.displayId}</td><td className="py-1.5">{e.name}</td></tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </section>
          )}
        </>
      )}
    </Shell>
  )
}
