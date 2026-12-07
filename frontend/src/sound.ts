// Draw sounds, synthesised with Web Audio: no audio files to load or license.
let ctx: AudioContext | null = null
const ac = () => (ctx ??= new AudioContext())

/** Browsers only allow audio after a user gesture; call this from the click/keypress that starts a spin. */
export function unlockAudio() {
  void ac().resume()
}

function tone(freq: number, at: number, length: number, type: OscillatorType, volume: number) {
  const c = ac()
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(volume, c.currentTime + at)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + length)
  o.connect(g).connect(c.destination)
  o.start(c.currentTime + at)
  o.stop(c.currentTime + at + length + 0.02)
}

/** One click of the reel passing a name. */
export const tick = () => tone(1500, 0, 0.035, 'square', 0.05)

/** Rising four-note fanfare for the reveal. */
export function fanfare() {
  ;[523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.12, 0.25, 'triangle', 0.22))
  tone(1046.5, 0.36, 1.1, 'triangle', 0.25)
  tone(523.25, 0.36, 1.1, 'triangle', 0.12)
}
