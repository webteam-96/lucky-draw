import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import confetti from 'canvas-confetti'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useParams } from 'react-router'
import { api, type Entry, type Winner } from '../api'
import { fanfare, tick, unlockAudio } from '../sound'

type Phase = 'idle' | 'spinning' | 'landed'

const IDLE: Entry = { displayId: '?', name: "Who's lucky?" }
const BLANK: Entry = { displayId: '', name: '' }
const SPIN_ROWS = 64 // names that roll past before the winner
const SPIN_MS = 7000

/** Places row k in the middle of the 3 visible rows. In row units (CSS var), so a window resize never shifts it. */
const place = (el: HTMLElement, k: number) => (el.style.transform = `translate3d(0, calc(${1 - k} * var(--row)), 0)`)

/** Rolls the strip so row `to` ends in the centre of the window. Ease-out-cubic: fast start, long crawl at the end. */
function roll(el: HTMLElement, from: number, to: number, onTick: () => void) {
  return new Promise<void>((done) => {
    const t0 = performance.now()
    let shown = from
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / SPIN_MS)
      const k = from + (to - from) * (1 - Math.pow(1 - t, 3))
      place(el, k)
      if (Math.round(k) !== shown) {
        shown = Math.round(k)
        onTick()
      }
      if (t < 1) requestAnimationFrame(frame)
      else done()
    }
    requestAnimationFrame(frame)
  })
}

function celebrate() {
  const colors = ['#F7A81B', '#FFD27A', '#FFFFFF', '#7FA7E8']
  const shot = (x: number, angle: number) =>
    confetti({ particleCount: 90, spread: 70, startVelocity: 62, origin: { x, y: 0.95 }, angle, colors, disableForReducedMotion: true })
  shot(0.1, 60)
  shot(0.9, 120)
  setTimeout(() => confetti({ particleCount: 140, spread: 120, origin: { y: 0.45 }, colors, disableForReducedMotion: true }), 250)
}

const pick = (list: Entry[]) => list[Math.floor(Math.random() * list.length)] // cosmetic only; the winner comes from the server

export default function Draw() {
  const eventId = Number(useParams().id)
  const qc = useQueryClient()
  const event = useQuery({ queryKey: ['event', eventId], queryFn: () => api.event(eventId) })
  const pool = useQuery({ queryKey: ['pool', eventId], queryFn: () => api.pool(eventId) })
  const winners = useQuery({ queryKey: ['winners', eventId], queryFn: () => api.winners(eventId) })

  const [phase, setPhase] = useState<Phase>('idle')
  const [strip, setStrip] = useState<Entry[]>([BLANK, IDLE, BLANK])
  const [winner, setWinner] = useState<Winner | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [muted, setMuted] = useState(() => localStorage.getItem('ld.muted') === '1')
  const stripEl = useRef<HTMLDivElement>(null)
  const windowEl = useRef<HTMLDivElement>(null)

  const absent = useMutation({
    mutationFn: (drawId: number) => api.markAbsent(drawId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['winners', eventId] }),
  })

  async function spin() {
    if (phase === 'spinning' || !stripEl.current) return
    setError(null)
    setPhase('spinning')
    if (!muted) unlockAudio()

    let w: Winner
    try {
      w = await api.spin(eventId)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The draw failed. Try again.')
      setPhase(winner ? 'landed' : 'idle')
      return
    }

    const others = (pool.data ?? []).filter((p) => p.displayId !== w.displayId)
    const filler = () => (others.length ? pick(others) : BLANK)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const rolling = reduced ? [] : Array.from({ length: SPIN_ROWS }, filler)
    const start = winner ?? IDLE
    const rows = [BLANK, start, ...rolling, w, filler()]
    const target = rows.length - 2

    windowEl.current?.classList.remove('locked')
    absent.reset()
    flushSync(() => {
      setWinner(null)
      setStrip(rows)
    })
    const el = stripEl.current
    place(el, 1)
    if (reduced) place(el, target)
    else await roll(el, 1, target, () => !muted && tick())

    setWinner(w)
    setPhase('landed')
    // Restart the lock-in glow (removing and re-adding a class replays a CSS animation).
    void windowEl.current?.offsetWidth
    windowEl.current?.classList.add('locked')
    if (!muted) fanfare()
    celebrate()
    qc.invalidateQueries({ queryKey: ['pool', eventId] })
    qc.invalidateQueries({ queryKey: ['winners', eventId] })
    qc.invalidateQueries({ queryKey: ['event', eventId] })
  }

  // Space or Enter starts a spin (a presenter clicker sends these). Ignored while a control has focus.
  const spinRef = useRef(spin)
  useEffect(() => {
    spinRef.current = spin
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return
      if ((e.target as HTMLElement).closest('button, a, input, textarea, select')) return
      e.preventDefault()
      void spinRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function toggleMute() {
    localStorage.setItem('ld.muted', muted ? '0' : '1')
    setMuted(!muted)
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }

  const ev = event.data
  const remaining = ev?.remaining ?? 0
  const everyoneDrawn = !!ev && remaining === 0 && phase !== 'spinning'
  const isAbsent = winner && (absent.isSuccess || winners.data?.find((r) => r.drawId === winner.drawId)?.status === 'Absent')
  const ctrl = 'h-11 cursor-pointer rounded-lg border-2 border-white/30 px-4 font-bold text-white hover:border-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold'

  if (event.isError)
    return (
      <div className="stage grid min-h-dvh place-items-center p-6 text-center text-white">
        <div className="space-y-4">
          <p className="text-xl">{event.error.message}</p>
          <Link to="/" className="btn-gold">Back to districts</Link>
        </div>
      </div>
    )

  return (
    <div className="stage flex min-h-dvh flex-col text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 lg:px-10">
        <div>
          <p className="font-display text-3xl font-black text-gold lg:text-4xl">{ev?.name ?? ' '}</p>
          {ev && <p className="text-white/75">District {ev.districtCode}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {ev && <p className="mr-2 text-lg max-sm:w-full"><strong className="tabular-nums">{remaining.toLocaleString()}</strong> still in the draw</p>}
          <button className={ctrl} onClick={toggleMute} aria-pressed={!muted}>{muted ? 'Sound off' : 'Sound on'}</button>
          <button className={`${ctrl} max-sm:hidden`} onClick={toggleFullscreen}>Full screen</button>
          <Link className={`${ctrl} inline-flex items-center`} to="/">Exit</Link>
        </div>
      </header>

      <div className="grid flex-1 gap-8 px-4 pb-8 lg:px-10 xl:grid-cols-[minmax(0,1fr)_320px]">
        <main className="flex flex-col items-center justify-center gap-8">
          <p className={`font-display text-4xl font-black tracking-wide text-gold transition-opacity duration-300 lg:text-6xl ${phase === 'landed' ? 'opacity-100' : 'opacity-0'}`} aria-hidden={phase !== 'landed'}>
            {isAbsent ? 'Marked absent' : 'Winner'}
          </p>

          <div ref={windowEl} className="reel-window relative w-full max-w-[1100px] rounded-3xl bg-gold text-ink">
            <div className="reel-mask overflow-hidden rounded-3xl" style={{ height: 'calc(var(--row) * 3)' }}>
              <div ref={stripEl} className="will-change-transform">
                {strip.map((r, i) => (
                  <div
                    key={i}
                    className={`grid h-(--row) grid-cols-[minmax(0,30%)_minmax(0,1fr)] items-center transition-opacity duration-500 ${phase === 'landed' && i !== strip.length - 2 ? 'opacity-20' : ''}`}
                  >
                    <span className="truncate px-2 text-center font-display sm:px-4 text-[length:var(--id-size)] leading-none font-black text-navy tabular-nums">{r.displayId}</span>
                    <span data-long={r.name.length > 40 || undefined} className="reel-name line-clamp-3 px-4 sm:line-clamp-2 text-[length:var(--name-size)] leading-[1.25] font-bold [overflow-wrap:anywhere] sm:px-10">{r.name}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="reel-perf" aria-hidden="true" />
            <div className="reel-centre" aria-hidden="true" />
          </div>

          <p className="sr-only" aria-live="assertive">
            {phase === 'landed' && winner ? `Winner: ${winner.displayId}, ${winner.name}` : ''}
          </p>

          <div className="flex min-h-14 flex-wrap items-center justify-center gap-3">
            {everyoneDrawn ? (
              <p className="text-xl">Everyone in this event has been drawn.</p>
            ) : (
              <button className="btn-gold h-14! px-8! text-xl!" disabled={phase === 'spinning' || !pool.data} onClick={() => void spin()}>
                {phase === 'spinning' ? 'Drawing…' : phase === 'landed' ? 'Draw next' : 'Draw a winner'}
              </button>
            )}
            {phase === 'landed' && winner && !isAbsent && (
              <button className={`${ctrl} h-14!`} disabled={absent.isPending} onClick={() => absent.mutate(winner.drawId)}>
                Mark absent
              </button>
            )}
          </div>
          <p className="-mt-4 text-white/70">{phase === 'spinning' ? ' ' : 'Or press Space'}</p>
          {(error || absent.isError) && <p role="alert" className="rounded-lg bg-white px-4 py-2 font-bold text-[#8a1c1c]">{error ?? absent.error?.message}</p>}
        </main>

        <aside className="rounded-2xl bg-white/8 p-5 xl:max-h-[calc(100dvh-140px)] xl:overflow-y-auto" aria-label="Drawn so far">
          <h2 className="font-display text-2xl font-black text-gold">Drawn so far</h2>
          {winners.data?.length === 0 && <p className="mt-2 text-white/75">Winners appear here as they are drawn.</p>}
          <ol className="mt-3 space-y-2">
            {winners.data?.map((r) => (
                <li key={r.drawId} className="flex items-baseline gap-3">
                  <span className="font-display text-xl font-black text-gold tabular-nums">{r.displayId}</span>
                  <span className={`min-w-0 flex-1 truncate ${r.status === 'Absent' ? 'text-white/55' : ''}`}>{r.name}</span>
                  {r.status === 'Absent' && <span className="text-sm text-white/60">absent</span>}
                </li>
              ))}
          </ol>
        </aside>
      </div>
    </div>
  )
}
