import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import type { Winner } from '../api'
import type { StageHandle, StageProps } from './types'

const COLS = 20
const ROWS = 3
const ID_CELLS = 4 // idle board; a drawn ID gets one flap per character
const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const STEP_MS = 65
const SCRAMBLE_MS = 3200 // every flap churns
const ID_SETTLE_MS = 900 // then the ID settles
const NAME_SETTLE_MS = 2600 // then the name, left to right, row by row

type Grid = { id: string[]; rows: string[][] }

const center = (s: string, width: number) => {
  const pad = Math.max(0, width - s.length)
  return (' '.repeat(Math.floor(pad / 2)) + s + ' '.repeat(Math.ceil(pad / 2))).slice(0, width).split('')
}

/** Upper-case and wrap a name onto the board's rows by whole words (a word longer than a row is split). */
function layout(id: string, name: string): Grid {
  const words = name.toUpperCase().split(/\s+/).filter(Boolean).flatMap((w) => w.match(new RegExp(`.{1,${COLS}}`, 'g'))!)
  const lines: string[] = []
  for (const w of words) {
    const last = lines.at(-1)
    if (last !== undefined && last.length + 1 + w.length <= COLS) lines[lines.length - 1] = `${last} ${w}`
    else lines.push(w)
  }
  // Too many words for 3 rows? Fill the rows letter by letter instead: 60 flaps fit any real name (longest is 57).
  if (lines.length > ROWS) lines.splice(0, lines.length, ...name.toUpperCase().replace(/\s+/g, ' ').match(new RegExp(`.{1,${COLS}}`, 'g'))!)
  // ponytail: a name over 60 characters still loses its tail; add a 4th row if one ever appears.
  const top = Math.floor((ROWS - Math.min(lines.length, ROWS)) / 2)
  const rows = Array.from({ length: ROWS }, (_, r) => center(lines[r - top] ?? '', COLS))
  return { id: center(id, Math.max(ID_CELLS, id.length)), rows }
}

const IDLE = layout('', "WHO'S LUCKY?")
const rand = () => CHARSET[Math.floor(Math.random() * CHARSET.length)]

/** Split-flap departures board: every flap churns, then the winner settles in, flap by flap. */
export const Board = forwardRef<StageHandle, StageProps>(function Board({ phase, winner, absent }, ref) {
  const [grid, setGrid] = useState<Grid>(IDLE)
  const timer = useRef<number>(0)

  useImperativeHandle(ref, () => ({
    run: (w: Winner, _others, { reduced, onTick }) => {
      const target = layout(w.displayId, w.name)
      if (reduced) {
        setGrid(target)
        return Promise.resolve()
      }
      // When does each flap stop? ID first, then the name's letters in reading order.
      const idStop = target.id.map((_, i) => SCRAMBLE_MS + (i * ID_SETTLE_MS) / target.id.length)
      const letters = target.rows.flat().map((c, i) => ({ c, i })).filter((x) => x.c !== ' ')
      const nameStop = target.rows.flat().map(() => SCRAMBLE_MS + ID_SETTLE_MS)
      letters.forEach((x, n) => (nameStop[x.i] = SCRAMBLE_MS + ID_SETTLE_MS + (n * NAME_SETTLE_MS) / letters.length))
      const end = SCRAMBLE_MS + ID_SETTLE_MS + NAME_SETTLE_MS + 300

      return new Promise<void>((done) => {
        const t0 = performance.now()
        timer.current = window.setInterval(() => {
          const t = performance.now() - t0
          setGrid({
            id: target.id.map((c, i) => (t < idStop[i] ? rand() : c)),
            rows: target.rows.map((row, r) => row.map((c, k) => (t < nameStop[r * COLS + k] ? rand() : c))),
          })
          onTick()
          if (t >= end) {
            clearInterval(timer.current)
            done()
          }
        }, STEP_MS)
      })
    },
  }))

  const landed = phase === 'landed' && !!winner
  const flap = (c: string, key: string, gold = false) => (
    <span key={key} className={`flap ${gold ? 'flap-gold' : ''}`}>
      {/* Remounting the glyph when its letter changes replays the flip; settled flaps stay still. */}
      <span key={c} className="flap-glyph">{c === ' ' ? ' ' : c}</span>
    </span>
  )

  return (
    <div className="board-stage absolute inset-0 grid place-items-center px-3" data-phase={phase}>
      <div className="flex flex-col items-center gap-[calc(var(--fw)*.5)]">
        <p className={`board-caption transition-opacity duration-500 ${landed ? 'opacity-100' : 'opacity-0'}`}>
          {absent ? 'Not here, so we draw again' : 'Congratulations'}
        </p>
        <div className={`board ${landed ? 'landed' : ''}`} role="img" aria-label={landed ? `${winner!.displayId} ${winner!.name}` : 'Draw board'}>
          <div className="board-row">{grid.id.map((c, i) => flap(c, `i${i}`, true))}</div>
          <div className="board-gap" />
          {grid.rows.map((row, r) => (
            <div key={r} className="board-row">{row.map((c, k) => flap(c, `${r}-${k}`))}</div>
          ))}
        </div>
      </div>
    </div>
  )
})
