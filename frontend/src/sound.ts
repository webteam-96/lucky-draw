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

/** The clatter of split-flap letters: a short burst of filtered noise. */
export function clack() {
  const c = ac()
  const len = Math.floor(c.sampleRate * 0.025)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3
  const src = c.createBufferSource()
  const band = c.createBiquadFilter()
  const g = c.createGain()
  src.buffer = buf
  band.type = 'bandpass'
  band.frequency.value = 2400
  g.gain.value = 0.5
  src.connect(band).connect(g).connect(c.destination)
  src.start()
}

/** Lid popping off. */
export function pop() {
  tone(220, 0, 0.12, 'sine', 0.35)
  tone(660, 0.02, 0.18, 'triangle', 0.15)
}

/** Hand rummaging through cards: a soft papery rustle. */
export function rustle() {
  const c = ac()
  const len = Math.floor(c.sampleRate * 0.18)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len) * 0.6
  const src = c.createBufferSource()
  const hp = c.createBiquadFilter()
  const g = c.createGain()
  src.buffer = buf
  hp.type = 'highpass'
  hp.frequency.value = 3000
  g.gain.value = 0.25
  src.connect(hp).connect(g).connect(c.destination)
  src.start()
}
