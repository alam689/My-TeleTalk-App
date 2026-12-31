import { isValidElement, memo, type ReactNode } from 'react'
import Svg, {
  Circle,
  Ellipse,
  G,
  Path,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Text as SvgText,
} from 'react-native-svg'

/**
 * Realistic service artwork — the portal's objects, drawn with
 * `react-native-svg`. The shapes are the portal's, unchanged, because the two
 * apps have to look like one product; change one and change the other.
 *
 * One light from the upper left, one leaning angle (`Tilt`), one material
 * palette. The materials are never themed: a gold coin is gold in the dark too,
 * and only the stage behind it changes.
 *
 * What does not port is where the gradients live. The portal defines them once
 * per page; on a handset a gradient is only visible inside its own <Svg>, so
 * each icon carries its own — and only the ones it uses, because every stop is
 * work for a cheap phone and Home draws two dozen of these at once.
 */

/** [lit, body, shade, edge] */
const MATERIALS = {
  green: ['#86daac', '#369e6a', '#23704e', '#1c4d38'],
  gold: ['#f8eec5', '#e2bc64', '#b1863a', '#846029'],
  white: ['#fbfbfb', '#f1f4f5', '#d6dbe0', '#aab3bb'],
  silver: ['#f8f9fb', '#bfc7ce', '#86909a', '#646d77'],
  navy: ['#677791', '#364358', '#212a39', '#191f2a'],
  blue: ['#a1c9ed', '#4985c9', '#2d5894', '#22406c'],
  red: ['#edada4', '#c95954', '#953236', '#6b2528'],
  kraft: ['#edd7b6', '#cba679', '#a07a50', '#7a5a39'],
  purple: ['#c2b6ed', '#7e68c6', '#52418e', '#3b2f69'],
  teal: ['#9fe0db', '#409f9c', '#286d6d', '#1f4d4d'],
  leather: ['#be9171', '#865b41', '#5b3c2b', '#402b1f'],
  screen: ['#36785e', '#224e3f', '#19302a', '#14221c'],
} as const

type Material = keyof typeof MATERIALS

const grad = (m: Material) => `url(#sa-${m})`

/* ------------------------------ primitives ------------------------------ */

const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`

const disc = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`

/** An extruded solid: edge copies behind, lit face, rim light. */
function Solid({ d, m, t = 2.4 }: { d: string; m: Material; t?: number }) {
  const edge = MATERIALS[m][3]
  // White needs a drawn edge: a white rim light vanishes on a pale stage.
  const rim = m === 'white' ? { stroke: '#8496a6', strokeOpacity: 0.75 } : { stroke: '#fff', strokeOpacity: 0.45 }
  return (
    <>
      <Path d={d} fill={edge} transform={`translate(${t} ${t})`} />
      <Path d={d} fill={edge} transform={`translate(${t / 2} ${t / 2})`} />
      <Path d={d} fill={grad(m)} {...rim} strokeWidth="0.6" />
    </>
  )
}

function Flat({ d, m }: { d: string; m: Material }) {
  return <Path d={d} fill={grad(m)} />
}

function Line({ d, c, w = 2, o = 1 }: { d: string; c: string; w?: number; o?: number }) {
  return (
    <Path d={d} fill="none" stroke={c} strokeWidth={w} opacity={o} strokeLinecap="round" strokeLinejoin="round" />
  )
}

/** The house angle. Centre of the 64-box stays put. */
function Tilt({ children }: { children: ReactNode }) {
  return <G transform="matrix(0.95 -0.17 0.08 0.97 -0.96 6.4)">{children}</G>
}

function At({ x = 0, y = 0, s = 1, children }: { x?: number; y?: number; s?: number; children: ReactNode }) {
  return <G transform={`translate(${x} ${y}) scale(${s})`}>{children}</G>
}

/** Isometric block. (x, y) is the far corner of the top face. */
function Block({ x, y, a, h, m }: { x: number; y: number; a: number; h: number; m: Material }) {
  const b = a / 2
  const [lit, , shade] = MATERIALS[m]
  return (
    <>
      <Path d={`M${x - a} ${y + b}L${x} ${y + a}v${h}L${x - a} ${y + b + h}z`} fill={grad(m)} />
      <Path d={`M${x + a} ${y + b}L${x} ${y + a}v${h}L${x + a} ${y + b + h}z`} fill={shade} />
      <Path d={`M${x} ${y}l${a} ${b}l-${a} ${b}l-${a}-${b}z`} fill={lit} />
      <Path d={`M${x - a} ${y + b}l${a} ${b}l${a}-${b}M${x} ${y + a}v${h}`} fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="0.6" />
    </>
  )
}

/** A taped carton. */
function Carton({ x, y, a, h }: { x: number; y: number; a: number; h: number }) {
  const w = a * 0.2
  const mx = x - a / 2
  const my = y + a * 0.25
  return (
    <>
      <Block x={x} y={y} a={a} h={h} m="kraft" />
      <Path
        d={`M${mx - w} ${my + w / 2}l${2 * w}-${w}l${a} ${a / 2}l-${2 * w} ${w}z`}
        fill="#fff6e2"
        opacity="0.75"
      />
      <Path d={`M${x - a * 0.85} ${y + a * 0.62 + h * 0.5}l${a * 0.4} ${a * 0.2}v${h * 0.26}l-${a * 0.4}-${a * 0.2}z`} fill="#fff" opacity="0.85" />
    </>
  )
}

type BadgeKind = 'check' | 'plus' | 'right' | 'back' | 'up' | 'swap' | 'clock' | 'star' | 'alert' | 'power'

const BADGE: Record<BadgeKind, string> = {
  check: 'M45.6 50.3l3 3.1 5.6-6.4',
  plus: 'M50 45.4v9.2M45.4 50h9.2',
  right: 'M45.4 50h9M51 46.4l3.6 3.6-3.6 3.6',
  back: 'M46 48.4h5.6a3 3 0 0 1 0 6h-3M48.6 45.4l-3 3 3 3',
  up: 'M50 54.6v-9M46.4 49l3.6-3.6 3.6 3.6',
  swap: 'M45.6 48h8.4l-2.4-2.4M54.4 52h-8.4l2.4 2.4',
  clock: 'M50 45.4v4.9l3.2 2',
  star: '',
  alert: 'M50 45.2v5.6M50 54.3v.1',
  power: 'M47 46.8a4.7 4.7 0 1 0 6 0M50 44.8v4.6',
}

function Badge({ k, m = 'green' }: { k: BadgeKind; m?: Material }) {
  return (
    <>
      <Solid d={disc(50, 50, 9.4)} m="white" t={1.2} />
      <Flat d={disc(50, 50, 7.9)} m={m} />
      {k === 'star' ? (
        <Path d="M50 44.6l1.7 3.5 3.8.5-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.5z" fill="#fff" />
      ) : (
        <Line d={BADGE[k]} c="#fff" w={2.1} />
      )}
    </>
  )
}

/* -------------------------------- objects ------------------------------- */

function Sim({ m = 'green' }: { m?: Material }) {
  return (
    <Tilt>
      <Solid d="M18 7h18l12 12v33a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V11a4 4 0 0 1 4-4z" m={m} />
      <Path d="M14 34V11a4 4 0 0 1 4-4h18l4 4z" fill="#fff" opacity="0.16" />
      <Line d="M19.5 20.5v-2M23.5 20.5v-5M27.5 20.5v-8" c="#fff" w={2.2} />
      <Solid d={rr(20, 28, 22, 20, 4)} m="gold" t={0.8} />
      <Line d="M20 35h7v6h-7M42 35h-7v6h7M27 35v-7M35 35v-7M27 41v7M35 41v7" c="#8a5709" w={1} o={0.8} />
    </Tilt>
  )
}

function Phone({ children }: { children?: ReactNode }) {
  return (
    <Tilt>
      <Solid d={rr(17, 4, 29, 54, 6)} m="navy" t={2.8} />
      <Flat d={rr(19.2, 6.4, 24.6, 49.2, 4.2)} m="screen" />
      <Path d={rr(27, 8, 9, 2.4, 1.2)} fill="#04100c" />
      {children}
      <Path d="M23 6.4h12L19.2 41V10.6a4.2 4.2 0 0 1 3.8-4.2z" fill="#fff" opacity="0.13" />
    </Tilt>
  )
}

function Coin({ x = 32, y = 32, r = 18 }: { x?: number; y?: number; r?: number }) {
  return (
    <>
      <Solid d={disc(x, y, r)} m="gold" t={r * 0.14} />
      <Circle cx={x} cy={y} r={r * 0.78} fill="none" stroke="#9a640c" strokeWidth={r * 0.07} opacity="0.65" />
      <SvgText x={x} y={y + r * 0.4} textAnchor="middle" fontSize={r * 1.12} fontWeight="700" fill="#84530a">
        ৳
      </SvgText>
      <Path d={`M${x - r * 0.62} ${y - r * 0.3}a${r * 0.7} ${r * 0.7} 0 0 1 ${r * 0.52}-${r * 0.42}`} fill="none" stroke="#fff" strokeWidth={r * 0.12} strokeLinecap="round" opacity="0.85" />
    </>
  )
}

function CoinStack({ x, y, n, r = 10 }: { x: number; y: number; n: number; r?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <G key={i} transform={`translate(${x} ${y - i * 4.4})`}>
          <Path d={`M-${r} 0v3.8a${r} ${r * 0.42} 0 0 0 ${2 * r} 0V0z`} fill={grad('gold')} />
          <Path d={`M-${r} 3.8a${r} ${r * 0.42} 0 0 0 ${2 * r} 0`} fill="none" stroke="#8a5709" strokeWidth="0.7" />
          <Ellipse rx={r} ry={r * 0.42} fill="#ffe9a0" stroke="#c98d1f" strokeWidth="0.7" />
          <Ellipse rx={r * 0.66} ry={r * 0.26} fill="#f0bb3e" />
        </G>
      ))}
    </>
  )
}

function Clipboard() {
  return (
    <Tilt>
      <Solid d={rr(12, 9, 38, 48, 5)} m="leather" />
      <Flat d={rr(15.5, 14, 31, 39.5, 2)} m="white" />
      <Solid d="M23 11a2 2 0 0 1 2-2h2a4 4 0 0 1 8 0h2a2 2 0 0 1 2 2v5H23z" m="silver" t={1} />
      <Line d="M20 24.4l1.8 1.8 3-3.4M20 33.4l1.8 1.8 3-3.4M20 42.4l1.8 1.8 3-3.4" c="#0f9a55" w={2} />
      <Line d="M29.5 24.6h12M29.5 33.6h12M29.5 42.6h8" c="#9aa9b6" w={2.2} />
    </Tilt>
  )
}

function IdCard() {
  return (
    <Tilt>
      <Solid d={rr(5, 14, 52, 36, 5)} m="white" />
      <Path d="M5 23v-4a5 5 0 0 1 5-5h42a5 5 0 0 1 5 5v4z" fill={grad('green')} />
      <Flat d={rr(10, 27, 15, 18, 2.5)} m="blue" />
      <Circle cx="17.5" cy="33.5" r="3.6" fill="#fff" />
      <Path d="M11.5 45c0-4.5 2.6-6.6 6-6.6s6 2.1 6 6.6z" fill="#fff" />
      <Line d="M30 30h21M30 36h21M30 42h12" c="#9aa9b6" w={2.2} />
    </Tilt>
  )
}

const BOLT = 'M36 6L15 35h13l-4 23 23-31H33z'

function Megaphone() {
  return (
    <G transform="rotate(-14 32 32)">
      <Solid d="M17 40h9l4 16a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-1.6z" m="navy" t={1.4} />
      <Solid d="M9 24h13v18H9a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5z" m="white" t={1.6} />
      <Solid d="M22 24L48 10v46L22 42z" m="red" t={1.6} />
      <Ellipse cx="48" cy="33" rx="6.4" ry="23" fill="#751116" />
      <Ellipse cx="49" cy="33" rx="4.4" ry="18.5" fill="#a81d22" />
      <Ellipse cx="50" cy="33" rx="2.6" ry="6" fill={grad('gold')} />
      <Path d="M25 26.4l19-10" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
    </G>
  )
}

function Bubble({ children }: { children?: ReactNode }) {
  return (
    <Tilt>
      <Solid d="M12 10h40a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H30L18 55V44h-6a6 6 0 0 1-6-6V16a6 6 0 0 1 6-6z" m="blue" />
      <Path d="M6 32V16a6 6 0 0 1 6-6h34z" fill="#fff" opacity="0.16" />
      {children}
    </Tilt>
  )
}

function Bars() {
  return (
    <>
      <Block x={13} y={34} a={9} h={13} m="blue" />
      <Block x={31} y={21} a={9} h={28} m="gold" />
      <Block x={49} y={6} a={9} h={44} m="green" />
    </>
  )
}

/* -------------------------------- services ------------------------------ */

const ART: Record<string, ReactNode> = {
  teleplan: (
    <>
      <Phone>
        <Line d="M25 46v-6M31.5 46V34M38 46V25" c="#7df0b4" w={4.4} />
      </Phone>
      <Badge k="up" m="purple" />
    </>
  ),
  bundles: (
    <>
      <Carton x={32} y={3} a={14} h={13} />
      <Carton x={17} y={27} a={14} h={15} />
      <Carton x={47} y={27} a={14} h={15} />
    </>
  ),
  myOffer: (
    <>
      <Block x={32} y={17} a={23} h={20} m="red" />
      <Path d="M18 33.5l6 3v20l-6-3zM46 33.5l-6 3v20l6-3z" fill="#f0bb3e" />
      <Block x={32} y={11} a={26} h={6} m="red" />
      <Path d="M16.5 16.2l6-3L48.5 26l-6 3zM47.5 16.2l-6-3L15.5 26l6 3z" fill="#ffe08a" />
      <Path d="M32 20C20 21 14 12 20 7s11 4 12 13zM32 20c12 1 18-8 12-13s-11 4-12 13z" fill={grad('gold')} stroke="#8a5709" strokeWidth="0.7" />
    </>
  ),
  cashback: (
    <>
      <At x={-8}><Phone><Line d="M24 40h15M24 46h9" c="#7df0b4" w={2.6} /></Phone></At>
      <Coin x={43} y={39} r={15} />
    </>
  ),
  special: <Megaphone />,
  recharge: (
    <>
      <At x={-8}><Phone /></At>
      <At x={18} y={9} s={0.78}><Solid d={BOLT} m="gold" t={3} /></At>
    </>
  ),
  payBill: (
    <>
      <Tilt>
        <Solid d="M14 5h35v50l-5.8-4-5.8 4-5.9-4-5.8 4-5.9-4L14 55z" m="white" />
        <Flat d={rr(19, 11, 25, 7, 1.8)} m="red" />
        <Line d="M20 25h12M20 31.5h12M20 38h9" c="#9aa9b6" w={2.2} />
        <Line d="M39 25h4M39 31.5h4" c="#e4463e" w={2.2} />
      </Tilt>
      <Badge k="alert" m="red" />
    </>
  ),
  transfer: (
    <>
      <At x={-9}><Phone /></At>
      <Solid d="M59 33L44 20v8H23v10h21v8z" m="red" t={2} />
    </>
  ),
  usage: <Bars />,
  bills: <><Clipboard /><Badge k="plus" m="blue" /></>,
  purchases: (
    <>
      <Tilt>
        <Solid d="M14 5h35v50l-5.8-4-5.8 4-5.9-4-5.8 4-5.9-4L14 55z" m="white" />
        <Line d="M27 14h16M27 23.5h16M27 33h16M27 42.5h10" c="#9aa9b6" w={2.2} />
        {[14, 23.5, 33, 42.5].map((y, i) => (
          <Circle key={y} cx="20.5" cy={y} r="2.7" fill={grad(i % 2 ? 'gold' : 'green')} />
        ))}
      </Tilt>
      <Badge k="swap" m="blue" />
    </>
  ),
  balance: (
    <>
      <G transform="rotate(-8 32 20)">
        <Solid d={rr(14, 8, 36, 22, 2)} m="green" t={1} />
        <Solid d={rr(10, 13, 38, 20, 2)} m="teal" t={1} />
      </G>
      <Solid d={rr(5, 20, 50, 36, 6)} m="leather" t={2.8} />
      <Path d={rr(8, 23, 44, 30, 4)} fill="none" stroke="#e8b98f" strokeWidth="1" strokeDasharray="2.6 2" opacity="0.8" />
      <Solid d="M41 32h17v13H41a6.5 6.5 0 0 1 0-13z" m="leather" t={1.4} />
      <Circle cx="43" cy="38.5" r="3" fill={grad('gold')} />
    </>
  ),
  track: (
    <>
      <At x={-1} y={-4} s={0.94}><IdCard /></At>
      <Path d="M48 48l9 9" stroke="#3b1d0d" strokeWidth="7.5" strokeLinecap="round" />
      <Path d="M48 47.5l8.5 8.5" stroke="#c98a5c" strokeWidth="3.5" strokeLinecap="round" />
      <Circle cx="40" cy="39" r="11" fill="#dff1ff" fillOpacity="0.72" stroke="#5a6775" strokeWidth="4.4" />
      <Circle cx="39.6" cy="38.6" r="11" fill="none" stroke="#e8eef4" strokeWidth="1.6" />
      <Line d="M33.5 37a7 7 0 0 1 5-5" c="#fff" w={2.4} />
    </>
  ),
  complaint: <Bubble><Line d="M32 18v11M32 35.8v.1" c="#fff" w={5} /></Bubble>,
  faq: (
    <>
      <Solid d={rr(10, 9, 42, 46, 7)} m="blue" t={3} />
      <Flat d={rr(15, 14, 32, 36, 4)} m="white" />
      <Path d="M25.5 27a5.5 5.5 0 1 1 8.3 4.7c-1.9 1.1-2.8 2-2.8 4.3" fill="none" stroke="#2a5f9e" strokeWidth="4" strokeLinecap="round" />
      <Path d="M31 42.5h.02" fill="none" stroke="#2a5f9e" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  helpline: (
    <>
      <Path d="M12 36V30a20 20 0 0 1 40 0v6" fill="none" stroke="#0a1322" strokeWidth="6" />
      <Path d="M11.5 35V29.5a20 20 0 0 1 40 0V35" fill="none" stroke="#5b7296" strokeWidth="3.4" />
      <Path d="M50 46c0 7-6 10-14 10" fill="none" stroke="#273a57" strokeWidth="3" />
      <Solid d={rr(27, 52, 11, 7, 3.5)} m="navy" t={0.8} />
      <Solid d={rr(6, 31, 13, 20, 5.5)} m="green" t={1.8} />
      <Solid d={rr(44, 31, 13, 20, 5.5)} m="green" t={1.8} />
    </>
  ),
  notifications: (
    <G transform="rotate(10 32 32)">
      <Circle cx="32" cy="53" r="5.5" fill={grad('leather')} />
      <Path d="M28 9a4 4 0 0 1 8 0v3h-8z" fill="#bd7f14" />
      <Solid d="M32 9c11 0 16 8 16 18 0 12 3 15 6 19 1 2 0 4-2 4H12c-2 0-3-2-2-4 3-4 6-7 6-19C16 17 21 9 32 9z" m="gold" t={1.8} />
      <Path d="M22 38c1-10-1-17 6-23" stroke="#fff" strokeOpacity="0.8" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <Path d="M12 45h40" stroke="#9a640c" strokeWidth="1.4" opacity="0.6" />
      <Circle cx="47" cy="14" r="7.5" fill={grad('red')} stroke="#fff" strokeWidth="1.8" />
    </G>
  ),
  internet: (
    <>
      <At x={-8}><Phone /></At>
      <Solid d={disc(43, 38, 14)} m="blue" t={2} />
      <Line d="M29.5 38h27M43 24.5c7 7 7 20 0 27M43 24.5c-7 7-7 20 0 27M31.5 31h23M31.5 45h23" c="#fff" w={1.5} o={0.85} />
    </>
  ),
  minutes: (
    <>
      <Phone><Line d="M25 40c0-9 13-9 13 0M28 40c0-4 7-4 7 0M31.5 40v.1" c="#7df0b4" w={2.6} /></Phone>
      <Badge k="clock" m="blue" />
    </>
  ),
  rateCutter: <><Coin x={30} y={30} r={21} /><Badge k="back" m="red" /></>,
  loan: <><CoinStack x={24} y={48} n={6} r={14} /><Badge k="plus" m="green" /></>,
  stores: (
    <>
      <Solid d="M32 4a19 19 0 0 1 19 19c0 13-13 22-19 35-6-13-19-22-19-35A19 19 0 0 1 32 4z" m="red" t={2.4} />
      <Flat d={disc(32, 23, 8.5)} m="white" />
    </>
  ),
  feedback: (
    <Bubble>
      <Path d="M32 15l3.6 7.4 8.2 1-6 5.6 1.6 8-7.4-4-7.4 4 1.6-8-6-5.6 8.2-1z" fill={grad('gold')} />
    </Bubble>
  ),
  emergencyNumbers: <><Phone><Line d="M31.5 20v14M31.5 41.500v.1" c="#ff9b90" w={5} /></Phone><Badge k="alert" m="red" /></>,
}

/* --------------------------------- drawing -------------------------------- */

/** The materials a drawing refers to, found by walking it. */
function materialsIn(node: ReactNode, found = new Set<Material>()): Set<Material> {
  if (Array.isArray(node)) {
    for (const child of node) materialsIn(child as ReactNode, found)
  } else if (isValidElement<{ children?: ReactNode; fill?: unknown }>(node)) {
    const { type, props } = node
    const match = typeof props.fill === 'string' ? /^url\(#sa-(\w+)\)$/.exec(props.fill) : null
    if (match) found.add(match[1] as Material)
    // The helpers above are plain, hook-free functions, so calling one just
    // returns its drawing. The library's own shapes are classes: leaves.
    const isHelper =
      typeof type === 'function' &&
      !(type.prototype as { isReactComponent?: unknown } | undefined)?.isReactComponent
    if (isHelper) materialsIn((type as (p: unknown) => ReactNode)(props), found)
    else materialsIn(props.children, found)
  }
  return found
}

const materialCache = new Map<string, Material[]>()

function materialsFor(id: string): Material[] {
  let list = materialCache.get(id)
  if (!list) {
    list = [...materialsIn(ART[id])]
    materialCache.set(id, list)
  }
  return list
}

export const hasServiceArt = (id: string) => id in ART

/** Decorative: the caller's label names the service. */
export const ServiceArt = memo(function ServiceArt({ id, size }: { id: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 68 68">
      <Defs>
        {materialsFor(id).map((m) => (
          <LinearGradient key={m} id={`sa-${m}`} x1="0%" y1="0%" x2="85%" y2="100%">
            <Stop offset="0" stopColor={MATERIALS[m][0]} />
            <Stop offset="0.45" stopColor={MATERIALS[m][1]} />
            <Stop offset="1" stopColor={MATERIALS[m][2]} />
          </LinearGradient>
        ))}
        <RadialGradient id="sa-shadow" cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
          <Stop offset="0" stopColor="#04120c" stopOpacity={0.42} />
          <Stop offset="0.6" stopColor="#04120c" stopOpacity={0.16} />
          <Stop offset="1" stopColor="#04120c" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="34" cy="60.5" rx="29" ry="6" fill="url(#sa-shadow)" />
      <G transform="translate(1 1)">{ART[id]}</G>
    </Svg>
  )
})
