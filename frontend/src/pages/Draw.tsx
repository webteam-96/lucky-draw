import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import confetti from 'canvas-confetti'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type Winner } from '../api'
import { clack, fanfare, tick, unlockAudio } from '../sound'
import { Board } from '../stages/Board'
import { Gift } from '../stages/Gift'
import { Spotlight } from '../stages/Spotlight'
import type { Phase, StageHandle } from '../stages/types'

type Style = 'gift' | 'spotlight' | 'board'
const STYLES: { id: Style; label: string }[] = [
  { id: 'gift', label: 'Gift box' },
  { id: 'spotlight', label: 'Spotlight' },
  { id: 'board', label: 'Board' },
]

function celebrate() {
  const colors = ['#F7A81B', '#FFE39A', '#FFFFFF', '#E8B04B']
  const opts = { colors, disableForReducedMotion: true, ticks: 260, gravity: 0.9 }
  confetti({ ...opts, particleCount: 80, spread: 60, startVelocity: 58, origin: { x: 0.08, y: 1 }, angle: 62 })
  confetti({ ...opts, particleCount: 80, spread: 60, startVelocity: 58, origin: { x: 0.92, y: 1 }, angle: 118 })
  setTimeout(() => confetti({ ...opts, particleCount: 120, spread: 160, startVelocity: 35, origin: { y: 0.35 } }), 300)
}

export default function Draw() {
  const eventId = Number(useParams().id)
  const qc = useQueryClient()
  const event = useQuery({ queryKey: ['event', eventId], queryFn: () => api.event(eventId) })
  const pool = useQuery({ queryKey: ['pool', eventId], queryFn: () => api.pool(eventId) })
  const winners = useQuery({ queryKey: ['winners', eventId], queryFn: () => api.winners(eventId) })

  const [style, setStyle] = useState<Style>(() => (localStorage.getItem('ld.style') as Style) || 'gift')
  const [phase, setPhase] = useState<Phase>('idle')
  const [winner, setWinner] = useState<Winner | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [muted, setMuted] = useState(() => localStorage.getItem('ld.muted') === '1')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const stage = useRef<StageHandle>(null)

  const absent = useMutation({
    mutationFn: (drawId: number) => api.markAbsent(drawId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['winners', eventId] }),
  })

  async function spin() {
    if (phase === 'spinning' || !stage.current || !pool.data) return
    setError(null)
    setPhase('spinning')
    if (!muted) unlockAudio()

    let w: Winner
    try {
      w = await api.spin(eventId) // the server decides; the animation only shows it
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The draw failed. Try again.')
      setPhase(winner ? 'landed' : 'idle')
      return
    }

    absent.reset()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const sound = style === 'board' ? clack : tick
    await stage.current.run(w, pool.data.filter((p) => p.displayId !== w.displayId), {
      reduced,
      muted,
      onTick: () => !muted && sound(),
    })

    setWinner(w)
    setPhase('landed')
    if (!muted) fanfare()
    celebrate()
    qc.invalidateQueries({ queryKey: ['pool', eventId] })
    qc.invalidateQueries({ queryKey: ['winners', eventId] })
    qc.invalidateQueries({ queryKey: ['event', eventId] })
  }

  // Space or Enter starts a spin (a presenter clicker sends these). Escape closes the winners drawer.
  const spinRef = useRef(spin)
  useEffect(() => {
    spinRef.current = spin
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') return setDrawerOpen(false)
      if (e.code !== 'Space' && e.code !== 'Enter') return
      if ((e.target as HTMLElement).closest('button, a, input, textarea, select, [role=dialog]')) return
      e.preventDefault()
      void spinRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function chooseStyle(s: Style) {
    if (phase === 'spinning') return
    localStorage.setItem('ld.style', s)
    setStyle(s)
    setPhase('idle')
    setWinner(null)
  }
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
  const isAbsent = !!winner && (absent.isSuccess || winners.data?.find((r) => r.drawId === winner.drawId)?.status === 'Absent')
  const Stage = style === 'board' ? Board : style === 'spotlight' ? Spotlight : Gift
  const ghost =
    'inline-flex h-10 cursor-pointer items-center rounded-full px-4 text-sm font-bold text-white/80 ring-1 ring-white/20 hover:text-white hover:ring-white/60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold'

  if (event.isError)
    return (
      <div className="grid min-h-dvh place-items-center bg-[#070b1f] p-6 text-center text-white">
        <div className="space-y-4">
          <p className="text-xl">{event.error.message}</p>
          <Link to="/" className="btn-gold">Back to districts</Link>
        </div>
      </div>
    )

  return (
    <div className="relative h-dvh min-h-[560px] overflow-hidden bg-[#070b1f] text-white">
      <Stage key={style} ref={stage} phase={phase} winner={winner} absent={isAbsent} />

      <header className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-3 px-5 py-4 lg:px-8">
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-white/90 lg:text-xl">{ev?.name}</p>
          {ev && <p className="text-sm text-white/60"><span className="tabular-nums">{remaining.toLocaleString()}</span> of {ev.participants.toLocaleString()} still in the draw</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full p-1 ring-1 ring-white/20" role="radiogroup" aria-label="Draw style">
            {STYLES.map((s) => (
              <button
                key={s.id} role="radio" aria-checked={style === s.id} disabled={phase === 'spinning'} onClick={() => chooseStyle(s.id)}
                className={`h-8 cursor-pointer rounded-full px-3 text-sm font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed ${style === s.id ? 'bg-white text-[#070b1f]' : 'text-white/75 hover:text-white'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button className={ghost} onClick={() => setDrawerOpen(true)}>Winners ({winners.data?.length ?? 0})</button>
          <button className={ghost} onClick={toggleMute} aria-pressed={!muted}>{muted ? 'Sound off' : 'Sound on'}</button>
          <button className={`${ghost} max-sm:hidden`} onClick={toggleFullscreen}>Full screen</button>
          <Link className={ghost} to="/">Exit</Link>
        </div>
      </header>

      <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 px-4 pb-7">
        {(error || absent.isError) && (
          <p role="alert" className="rounded-full bg-white px-5 py-2 font-bold text-[#8a1c1c]">{error ?? absent.error?.message}</p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {everyoneDrawn ? (
            <p className="text-xl text-white/85">Everyone in this event has been drawn.</p>
          ) : (
            <button className="draw-btn" disabled={phase === 'spinning' || !pool.data} onClick={() => void spin()}>
              {phase === 'spinning' ? 'Drawing…' : phase === 'landed' ? 'Draw next' : 'Draw a winner'}
            </button>
          )}
          {phase === 'landed' && winner && !isAbsent && (
            <button className={`${ghost} h-14! px-6! text-base!`} disabled={absent.isPending} onClick={() => absent.mutate(winner.drawId)}>
              Mark absent
            </button>
          )}
        </div>
        <p className={`text-sm text-white/50 ${phase === 'spinning' ? 'invisible' : ''}`}>Or press Space</p>
      </div>

      <p className="sr-only" aria-live="assertive">{phase === 'landed' && winner ? `Winner: ${winner.displayId}, ${winner.name}` : ''}</p>

      {drawerOpen && (
        <div className="absolute inset-0 z-20 flex justify-end bg-black/40" onClick={() => setDrawerOpen(false)}>
          <aside
            role="dialog" aria-modal="true" aria-label="Winners" onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-sm flex-col bg-[#0d1633] shadow-2xl ring-1 ring-white/10"
          >
            <div className="flex items-center justify-between px-6 pt-6 pb-3">
              <h2 className="font-display text-3xl font-black text-gold">Winners</h2>
              <button className={ghost} onClick={() => setDrawerOpen(false)} autoFocus>Close</button>
            </div>
            {winners.data?.length === 0 && <p className="px-6 text-white/70">Winners appear here as they are drawn.</p>}
            <ol className="flex-1 space-y-3 overflow-y-auto px-6 pb-6">
              {winners.data?.map((r) => (
                <li key={r.drawId} className="flex items-baseline gap-3 border-b border-white/10 pb-3">
                  <span className="font-display text-2xl font-black text-gold tabular-nums">{r.displayId}</span>
                  <span className={`min-w-0 flex-1 ${r.status === 'Absent' ? 'text-white/50' : ''}`}>{r.name}</span>
                  {r.status === 'Absent' && <span className="text-sm text-white/55">absent</span>}
                </li>
              ))}
            </ol>
          </aside>
        </div>
      )}
    </div>
  )
}
