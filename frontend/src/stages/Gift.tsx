import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { pop, rustle } from '../sound'
import { pick, type StageHandle, type StageProps } from './types'

type Step = 'idle' | 'shake' | 'open' | 'reach' | 'rummage' | 'pull' | 'reveal' | 'landed'

const CAPTION: Record<Step, string> = {
  idle: '',
  shake: 'Shaking the box…',
  open: 'Shaking the box…',
  reach: 'Let’s see who’s inside…',
  rummage: 'Let’s see who’s inside…',
  pull: 'And the winner is…',
  reveal: 'And the winner is…',
  landed: '',
}

const ease = 'cubic-bezier(.45,0,.2,1)'
// Capitals are wider, so a long all-caps name gets the smaller size too.
const isLong = (n: string) => n.length > 28 || (n.length > 24 && n === n.toUpperCase())
// Where the lid comes to rest on the sand, in box widths. Same numbers as `.gift-lid` in index.css.
const LID_OFF = { x: -0.8, y: 0.36, deg: -9 }

/** One tapered finger with its nail and two knuckle creases, pointing down. */
function Finger({ x, top, len, w, tilt }: { x: number; top: number; len: number; w: number; tilt: number }) {
  const tip = top + len
  const tx = x + tilt
  const r = (w * 0.86) / 2
  return (
    <>
      <path d={`M${x - w / 2},${top} C${x - w / 2},${top + len * 0.5} ${tx - r},${tip - r * 2} ${tx - r},${tip - r} A${r},${r} 0 0 0 ${tx + r},${tip - r} C${tx + r},${tip - r * 2} ${x + w / 2},${top + len * 0.5} ${x + w / 2},${top} Z`} fill="url(#gw-skin)" stroke="#7a4529" strokeOpacity=".45" strokeWidth="1.3" />
      <path d={`M${x - w * 0.08},${top + 4} Q${x + tilt * 0.4},${top + len * 0.5} ${tx - r * 0.2},${tip - r * 2.3}`} stroke="#ffe2cc" strokeOpacity=".35" strokeWidth={w * 0.3} strokeLinecap="round" fill="none" filter="url(#gw-soft)" />
      <path d={`M${tx + r * 0.75},${top + len * 0.2} Q${x + w * 0.42},${top + len * 0.6} ${tx + r * 0.7},${tip - r * 1.6}`} stroke="#5e331d" strokeOpacity=".25" strokeWidth={w * 0.16} strokeLinecap="round" fill="none" filter="url(#gw-soft)" />
      <ellipse cx={tx} cy={tip - r * 1.05} rx={r * 0.62} ry={r * 0.9} fill="#e7b59a" />
      <ellipse cx={tx - r * 0.18} cy={tip - r * 1.3} rx={r * 0.2} ry={r * 0.36} fill="#fff" opacity=".35" />
      <path d={`M${x + tilt * 0.45 - r * 0.55},${top + len * 0.42} q${r * 0.55},${r * 0.35} ${r * 1.1},0`} stroke="#7d4a30" strokeWidth="1.6" fill="none" opacity=".45" strokeLinecap="round" />
      <path d={`M${x + tilt * 0.7 - r * 0.45},${top + len * 0.68} q${r * 0.45},${r * 0.28} ${r * 0.9},0`} stroke="#7d4a30" strokeWidth="1.3" fill="none" opacity=".4" strokeLinecap="round" />
    </>
  )
}

/** A right hand seen from the back, fingers reaching down. Drawn in a 200×320 box; wrist at the top. */
function Hand() {
  return (
    <svg viewBox="0 0 200 320" className="gift-skin" aria-hidden="true">
      <Finger x={66} top={128} len={102} w={25} tilt={7} />
      <Finger x={92} top={132} len={118} w={26} tilt={2} />
      <Finger x={118} top={132} len={108} w={25} tilt={-3} />
      <Finger x={141} top={126} len={84} w={21} tilt={-7} />
      {/* thumb, out to the side and curled in */}
      <path d="M58,58 C34,78 20,118 24,164 C26,184 44,190 51,176 C56,158 52,128 70,98 Z" fill="url(#gw-skin)" stroke="#7a4529" strokeOpacity=".45" strokeWidth="1.3" />
      <path d="M48,86 C36,110 32,138 36,160" stroke="#ffe2cc" strokeOpacity=".3" strokeWidth="7" strokeLinecap="round" fill="none" filter="url(#gw-soft)" />
      <ellipse cx="35" cy="170" rx="8" ry="11" fill="#e7b59a" transform="rotate(12 35 170)" />
      {/* back of the hand */}
      <path d="M62,0 H138 C140,40 150,84 154,130 C155,146 147,152 138,150 H62 C52,150 45,144 47,130 C51,88 60,40 62,0 Z" fill="url(#gw-skin)" />
      <ellipse cx="98" cy="78" rx="30" ry="48" fill="#ffe2cc" opacity=".22" filter="url(#gw-soft)" />
      <path d="M150,40 C154,84 156,112 154,132" stroke="#5e331d" strokeOpacity=".3" strokeWidth="10" strokeLinecap="round" fill="none" filter="url(#gw-soft)" />
      <g stroke="#7d4a30" strokeWidth="2" opacity=".16" fill="none" strokeLinecap="round">
        <path d="M80,20 C76,70 70,100 66,126" />
        <path d="M98,20 C96,70 93,100 92,128" />
        <path d="M118,20 C120,70 119,100 118,128" />
      </g>
      <g fill="#fff" opacity=".13">
        <ellipse cx="66" cy="132" rx="9" ry="6" /><ellipse cx="92" cy="136" rx="9" ry="6" />
        <ellipse cx="118" cy="136" rx="9" ry="6" /><ellipse cx="141" cy="130" rx="7" ry="5" />
      </g>
    </svg>
  )
}

/**
 * Gift box on the event backdrop: the box shakes, the lid pops off, a hand rummages inside
 * and pulls out the winner's card. The box is one 300×260 drawing split into
 * layers (inside, front, lid) so the hand can go between them.
 */
export const Gift = forwardRef<StageHandle, StageProps>(function Gift({ winner, absent }, ref) {
  const [step, setStep] = useState<Step>('idle')
  const [shown, setShown] = useState<{ displayId: string; name: string } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const lid = useRef<SVGSVGElement>(null)
  const hand = useRef<HTMLDivElement>(null)
  const fountain = useRef<HTMLDivElement>(null)
  const held = useRef<HTMLDivElement>(null)
  const plate = useRef<HTMLDivElement>(null)
  const plateInner = useRef<HTMLDivElement>(null)

  useImperativeHandle(ref, () => ({
    run: async (w, others, { reduced, muted, onTick }) => {
      const sfx = (f: () => void) => !muted && f()
      const bw = box.current!.getBoundingClientRect().width
      const x = (f: number) => `${bw * f}px`
      const clear = (el: Element) => el.getAnimations().forEach((a) => a.cancel())

      if (reduced) {
        setShown(w)
        setStep('landed')
        return
      }

      // Put everything back if a previous winner is on show.
      // fill: 'forwards' holds the end state until React re-renders with the new step; cleared below.
      if (step === 'landed') {
        await Promise.all([
          plate.current!.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.85 }], { duration: 350, easing: ease, fill: 'forwards' }).finished,
          lid.current!.animate(
            [{ transform: getComputedStyle(lid.current!).transform }, { transform: 'none' }],
            { duration: 450, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' },
          ).finished,
        ])
      }
      setShown(w)
      setStep('shake')
      onTick()
      await box.current!.animate(
        [0, -4, 4, -5, 5, -3, 3, 0].map((deg, i) => ({ rotate: `${deg}deg`, translate: `${i % 2 ? 6 : -6}px 0` })),
        { duration: 700, easing: 'ease-in-out' },
      ).finished

      // Lid pops off and lands on the sand beside the box.
      setStep('open')
      clear(lid.current!)
      clear(plate.current!)
      sfx(pop)
      await lid.current!.animate(
        [
          { transform: 'none' },
          { transform: `translate(${x(-0.2)}, ${x(-0.7)}) rotate(-24deg)`, offset: 0.45 },
          { transform: `translate(${x(LID_OFF.x)}, ${x(LID_OFF.y)}) rotate(${LID_OFF.deg}deg)` },
        ],
        { duration: 900, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' },
      ).finished

      // The hand comes down into the box.
      setStep('reach')
      await hand.current!.animate([{ translate: `0 ${x(-0.9)}`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }).finished

      // Rummage: the hand shuffles while cards with real names fly up out of the box, spin and fall around it.
      setStep('rummage')
      const fly = (name: string) => {
        const el = document.createElement('div')
        el.className = 'gift-fly'
        el.textContent = name
        fountain.current!.appendChild(el)
        const side = Math.random() < 0.5 ? -1 : 1
        const dx = side * bw * (0.45 + Math.random() * 1.1)
        const up = bw * (0.7 + Math.random() * 0.6)
        const rot = side * (120 + Math.random() * 300)
        el.animate(
          [
            { transform: 'translate(-50%, 0) scale(.5) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
            { transform: `translate(calc(-50% + ${dx * 0.55}px), ${-up}px) scale(1) rotate(${rot * 0.5}deg)`, opacity: 1, offset: 0.45, easing: 'cubic-bezier(.5,0,.8,.6)' },
            { transform: `translate(calc(-50% + ${dx}px), ${bw * 0.4}px) scale(.9) rotate(${rot}deg)`, opacity: 0 },
          ],
          { duration: 1400 },
        ).finished.then(() => el.remove())
      }
      const names = window.setInterval(() => {
        if (others.length) fly(pick(others).name)
        onTick()
      }, 140)
      const rustles = window.setInterval(() => sfx(rustle), 300)
      await Promise.all([
        hand.current!.animate(
          [
            { translate: '0 0' },
            { translate: `${x(-0.14)} ${x(0.06)}` },
            { translate: `${x(0.12)} ${x(0.02)}` },
            { translate: `${x(-0.07)} ${x(0.08)}` },
            { translate: `${x(0.09)} ${x(0.03)}` },
            { translate: `0 ${x(0.07)}` },
          ],
          { duration: 2400, easing: 'ease-in-out', fill: 'forwards' },
        ).finished,
        box.current!.animate([0, 1.5, -1.5, 1, -1, 0].map((d) => ({ rotate: `${d}deg` })), { duration: 2400, easing: 'ease-in-out' }).finished,
      ])
      clearInterval(names)
      clearInterval(rustles)

      // Grab one card and pull it out, slowly.
      setStep('pull')
      held.current!.style.opacity = '1'
      await hand.current!.animate([{ translate: `0 ${x(0.07)}` }, { translate: `0 ${x(-0.75)}` }], { duration: 1500, easing: ease, fill: 'forwards' }).finished

      // Hand-off: the small card flies to the centre, growing into the name plate, and flips over.
      const from = held.current!.getBoundingClientRect()
      const to = plate.current!.getBoundingClientRect()
      held.current!.style.opacity = '0'
      setStep('reveal')
      const dx = from.left + from.width / 2 - (to.left + to.width / 2)
      const dy = from.top + from.height / 2 - (to.top + to.height / 2)
      await Promise.all([
        plate.current!.animate(
          [{ opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { opacity: 1, transform: 'none' }],
          { duration: 950, easing: 'cubic-bezier(.2,.9,.25,1)' },
        ).finished,
        plateInner.current!.animate([{ rotate: 'y 180deg' }, { rotate: 'y 180deg', offset: 0.35 }, { rotate: 'y 0deg' }], { duration: 950, easing: ease }).finished,
        hand.current!.animate([{ translate: `0 ${x(-0.75)}`, opacity: 1 }, { translate: `0 ${x(-1.3)}`, opacity: 0 }], { duration: 600, easing: 'ease-in', fill: 'forwards' }).finished,
      ])
      setStep('landed')
      clear(hand.current!)
      clear(lid.current!)
    },
  }))

  const landed = step === 'landed'
  const plateText = shown ?? winner
  return (
    <div className="gift-scene absolute inset-0 overflow-hidden" data-step={step}>
      <div className="gift-dim" aria-hidden="true" />
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <pattern id="gw-dots" width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="1.7" fill="#F7A81B" />
            <circle cx="12" cy="12" r="1.1" fill="#ffd87a" />
          </pattern>
          <linearGradient id="gw-shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".1" />
            <stop offset="1" stopColor="#000" stopOpacity=".3" />
          </linearGradient>
          <linearGradient id="gw-satin" x1="0" x2="1">
            <stop offset="0" stopColor="#b9790a" />
            <stop offset=".38" stopColor="#ffe08a" />
            <stop offset=".6" stopColor="#f4ab1f" />
            <stop offset="1" stopColor="#b06f04" />
          </linearGradient>
          <filter id="gw-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" /></filter>
          <linearGradient id="gw-skin" x1="40" x2="160" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#9c5f40" />
            <stop offset=".35" stopColor="#c98a66" />
            <stop offset=".6" stopColor="#d49673" />
            <stop offset="1" stopColor="#a76a49" />
          </linearGradient>
        </defs>
      </svg>

      <p className="gift-caption" aria-hidden="true">
        {landed && absent ? 'Not here, so we draw again' : CAPTION[step]}
      </p>

      <div ref={box} className="gift-box">
        {/* inside of the box: dark well with a lit back wall */}
        <svg viewBox="0 0 300 260" className="gift-layer gift-inside" aria-hidden="true">
          <polygon points="30,110 210,110 270,70 90,70" fill="#06132f" />
          <polygon points="90,70 270,70 262,98 98,98" fill="#173a78" />
          <polygon points="30,110 90,70 98,98 40,124" fill="#0d2656" />
        </svg>
        <div className="gift-glow" />
        <div ref={hand} className="gift-hand" aria-hidden="true">
          <div className="gift-sleeve"><i /></div>
          <div ref={held} className="gift-held"><span>?</span></div>
          <Hand />
        </div>
        <div ref={fountain} className="gift-fountain" aria-hidden="true" />
        {/* front and right side of the box, with the ribbon running down both */}
        <svg viewBox="0 0 300 260" className="gift-layer gift-front" aria-hidden="true">
          <rect x="30" y="110" width="180" height="140" fill="#1b4c9c" />
          <rect x="30" y="110" width="180" height="140" fill="url(#gw-dots)" opacity=".55" />
          <rect x="30" y="110" width="180" height="140" fill="url(#gw-shade)" />
          <polygon points="210,110 270,70 270,210 210,250" fill="#103777" />
          <polygon points="210,110 270,70 270,210 210,250" fill="url(#gw-dots)" opacity=".3" />
          <polygon points="210,110 270,70 270,210 210,250" fill="url(#gw-shade)" />
          <rect x="107" y="110" width="26" height="140" fill="url(#gw-satin)" />
          <polygon points="234,94 246,86 246,226 234,234" fill="#b97906" />
          <line x1="30" y1="110.5" x2="210" y2="110.5" stroke="#fff" strokeOpacity=".35" />
        </svg>
        {/* the lid, with its ribbon cross and bow */}
        <svg ref={lid} viewBox="0 0 300 260" className="gift-layer gift-lid" aria-hidden="true">
          <polygon points="22,92 218,92 280,52 84,52" fill="#2a62c0" />
          <polygon points="22,92 218,92 280,52 84,52" fill="url(#gw-dots)" opacity=".5" />
          <rect x="22" y="92" width="196" height="30" fill="#1d50a3" />
          <rect x="22" y="92" width="196" height="30" fill="url(#gw-dots)" opacity=".5" />
          <rect x="22" y="92" width="196" height="30" fill="url(#gw-shade)" />
          <polygon points="218,92 280,52 280,82 218,122" fill="#123d84" />
          <polygon points="48,75 244,75 254,69 58,69" fill="#ffc548" />
          <polygon points="107,92 133,92 195,52 169,52" fill="#ffd164" />
          <polygon points="244,75 254,69 254,99 244,105" fill="#b97906" />
          <rect x="107" y="92" width="26" height="30" fill="url(#gw-satin)" />
          <line x1="22" y1="92.5" x2="218" y2="92.5" stroke="#fff" strokeOpacity=".4" />
          <g>
            <path d="M146,74 L124,108 L134,105 L137,115 L154,77 Z" fill="#d48f0c" />
            <path d="M157,74 L180,106 L170,104 L168,114 L149,77 Z" fill="#c07e06" />
            <path d="M151,70 C118,26 82,36 96,62 C104,78 134,76 151,70 Z" fill="url(#gw-satin)" />
            <path d="M151,70 C184,26 220,36 206,62 C198,78 168,76 151,70 Z" fill="url(#gw-satin)" />
            <path d="M151,70 C128,44 106,48 110,62 C115,70 136,71 151,70 Z" fill="#9b6303" opacity=".55" />
            <path d="M151,70 C174,44 196,48 192,62 C187,70 166,71 151,70 Z" fill="#9b6303" opacity=".55" />
            <path d="M104,48 C116,38 132,44 142,58" stroke="#fff" strokeOpacity=".55" strokeWidth="2" fill="none" strokeLinecap="round" />
            <ellipse cx="151" cy="71" rx="12" ry="10" fill="url(#gw-satin)" stroke="#9b6303" strokeOpacity=".5" />
          </g>
        </svg>
      </div>

      {/* The winner card. Its back shows first, then it flips to the winner. */}
      <div ref={plate} className="gift-plate" aria-hidden={!landed}>
        <div ref={plateInner} className="gift-plate-inner">
          <div className="gift-plate-face gift-plate-front">
            <div className="gift-plate-idbox">
              <span className="gift-plate-label">Lucky number</span>
              <span className="gift-plate-id">{plateText?.displayId}</span>
            </div>
            <div className="gift-plate-text">
              <span className="gift-plate-label">Congratulations, our winner</span>
              <span data-long={isLong(plateText?.name ?? '') || undefined} className="gift-plate-name">{plateText?.name}</span>
            </div>
          </div>
          <div className="gift-plate-face gift-plate-back"><span>?</span></div>
        </div>
      </div>
    </div>
  )
})
