import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import type { Entry } from '../api'
import { pick, type StageHandle, type StageProps } from './types'

const SPIN_ROWS = 60
const SPIN_MS = 7000
const BLANK: Entry = { displayId: '', name: '' }

/** Row k in the middle of the 3 visible rows, in row units so a resize never shifts it. */
const place = (el: HTMLElement, k: number) => (el.style.transform = `translate3d(0, calc(${1 - k} * var(--srow)), 0)`)

/** Gala stage: names roll through a spotlight; the winner is lit by converging beams and turning rays. */
export const Spotlight = forwardRef<StageHandle, StageProps>(function Spotlight({ phase, winner, absent }, ref) {
  const [rows, setRows] = useState<Entry[]>([])
  const strip = useRef<HTMLDivElement>(null)

  useImperativeHandle(ref, () => ({
    run: (w, others, { reduced, onTick }) => {
      const filler = () => (others.length ? pick(others) : BLANK)
      const list = [BLANK, winner ?? BLANK, ...(reduced ? [] : Array.from({ length: SPIN_ROWS }, filler)), w, filler()]
      const target = list.length - 2
      setRows(list)
      return new Promise<void>((done) => {
        requestAnimationFrame(() => {
          const el = strip.current!
          if (reduced) {
            place(el, target)
            return done()
          }
          const t0 = performance.now()
          let shown = 1
          const frame = (now: number) => {
            const t = Math.min(1, (now - t0) / SPIN_MS)
            const k = 1 + (target - 1) * (1 - Math.pow(1 - t, 3)) // fast start, long crawl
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
      })
    },
  }))

  const landed = phase === 'landed' && !!winner
  return (
    <div className="spot absolute inset-0 overflow-hidden" data-phase={phase}>
      <div className="spot-beam spot-beam-l" aria-hidden="true" />
      <div className="spot-beam spot-beam-r" aria-hidden="true" />
      <div className="spot-floor" aria-hidden="true" />
      <div className={`spot-rays ${landed ? 'on' : ''}`} aria-hidden="true" />

      <div className="relative flex h-full flex-col items-center justify-center px-4">
        <p className={`spot-caption transition-opacity duration-500 ${landed ? 'opacity-100' : 'opacity-0'}`}>
          {absent ? 'Not here, so we draw again' : 'Congratulations'}
        </p>

        {phase === 'idle' && rows.length === 0 ? (
          <p className="spot-foil spot-hero">Who's lucky?</p>
        ) : (
          <div className="spot-window w-full">
            <div ref={strip} className="will-change-transform">
              {rows.map((r, i) => {
                const isWinnerRow = i === rows.length - 2
                return (
                  <div key={i} className={`spot-row ${landed && !isWinnerRow ? 'opacity-0' : ''} ${landed && isWinnerRow ? 'is-winner' : ''}`}>
                    {r.displayId && <span className="spot-id">{r.displayId}</span>}
                    <span data-long={r.name.length > 40 || undefined} className={`spot-name ${landed && isWinnerRow && !absent ? 'spot-foil' : ''}`}>
                      {r.name}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
})
