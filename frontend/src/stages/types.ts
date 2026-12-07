import type { Entry, Winner } from '../api'

export type Phase = 'idle' | 'spinning' | 'landed'

/** A draw style. The page asks the server for the winner first, then hands it to the stage to animate. */
export type StageHandle = {
  /** Animate towards `winner`, using `others` as the names that flash past. Resolves when the winner is shown. */
  run: (winner: Winner, others: Entry[], opts: { reduced: boolean; muted: boolean; onTick: () => void }) => Promise<void>
}

export type StageProps = { phase: Phase; winner: Winner | null; absent: boolean }

export const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)] // cosmetic only
