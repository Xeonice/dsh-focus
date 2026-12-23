import { useId, type ReactNode } from 'react'
import { KijunMark } from '@douglas-agent/kijun'

const paper = 'var(--ah-bg-surface)'
const ink = 'var(--ah-action-primary-bg)'
const rule = 'var(--ah-border-strong)'
const edge = 'var(--ah-border-control)'
const mat = 'matrix(.866 .5 -.866 .5 0 0)'

/** Draw the top and short, vertical sides using the same projected rounded path. */
function Tile({
  x,
  y,
  size,
  depth = 8,
  dark,
  children,
}: {
  x: number
  y: number
  size: number
  depth?: number
  dark?: boolean
  children?: ReactNode
}) {
  const w = { x: -size / 2, y: -size / 2, width: size, height: size, rx: size * 0.12 }
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <g transform={'translate(0 ' + (depth + 7) + ') ' + mat}>
        <rect {...w} fill={ink} opacity=".045" />
      </g>
      {Array.from({ length: depth }, (_, i) => (
        <g key={i} transform={'translate(0 ' + (depth - i) + ') ' + mat}>
          <rect
            {...w}
            stroke={i === 0 || i === depth - 1 ? rule : 'none'}
            fill={dark ? ink : 'var(--ah-bg-selected)'}
          />
        </g>
      ))}
      <g transform={mat}>
        <rect
          {...w}
          fill={dark ? ink : paper}
          stroke={dark ? 'var(--ah-action-primary-hover)' : rule}
          strokeWidth="1.2"
        />
        {children}
      </g>
    </g>
  )
}

export function Cover() {
  const id = 'book-' + useId().replace(/[^a-z0-9]/gi, '')
  const paint = (what: string) => 'url(#' + id + what + ')'
  return (
    <svg
      className="fd-hero"
      viewBox="0 0 880 286"
      role="img"
      aria-label="Kijun 设计系统插画。中心的 Kijun 标记与排版、颜色、布局和数据图形相连。"
    >
      <defs>
        <pattern id={id + 'grid'} x="8" y="6" width="72" height="41.57" patternUnits="userSpaceOnUse">
          <path d="M0 0L72 41.57M72 0L0 41.57" fill="none" stroke={edge} strokeWidth=".7" />
        </pattern>
        <radialGradient id={id + 'fade'}>
          <stop offset=".04" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={id + 'mask'}>
          <rect x="-64" y="-36" width="1008" height="358" fill={paint('fade')} />
        </mask>
        <linearGradient id={id + 'ink'} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={ink} />
          <stop offset=".6" stopColor={ink} />
          <stop offset="1" stopColor="var(--ah-accent-pressed)" />
        </linearGradient>
      </defs>
      <rect width="880" height="286" fill={paint('grid')} mask={paint('mask')} />
      <g fill="none" stroke={rule} strokeWidth="1.15">
        <path d="M58 161l111-64 77 44 69-40 118 69 85-49 70 40 130-75 94 54" />
        <path d="M83 192l57 33 91-52 61 35 107-62m92 5 103 60 57-33 87 51 90-52" />
        <path
          strokeDasharray="4 5"
          d="M53 89l107 62 190-110 90 52 106-61 200 115 74-43M203 252l70-40m405 40-70-40"
        />
      </g>
      {[
        [58, 161],
        [83, 192],
        [140, 225],
        [246, 141],
        [315, 101],
        [588, 161],
        [812, 140],
        [828, 177],
        [738, 229],
        [594, 211],
        [292, 208],
        [518, 121],
        [746, 147],
        [160, 151],
      ].map(([x, y]) => (
        <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
          <ellipse rx="6.3" ry="3.8" fill={paper} stroke={rule} />
          <ellipse rx="3" ry="1.8" fill={ink} />
        </g>
      ))}
      <Tile x={440} y={170} size={172} depth={10}>
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            d={'M' + (-63 + i * 16) + ' -70v140 M-70 ' + (-63 + i * 16) + 'h140'}
            stroke={edge}
            fill="none"
          />
        ))}
      </Tile>
      <Tile x={440} y={136} size={172} depth={9}>
        <rect
          x="-72"
          y="-72"
          width="144"
          height="144"
          rx="14"
          fill="none"
          stroke={rule}
          strokeDasharray="4 4"
        />
      </Tile>
      <Tile x={440} y={100} size={172} depth={11} dark>
        <rect x="-85" y="-85" width="170" height="170" rx="20" fill={paint('ink')} />
        <g transform="rotate(-45) scale(.8165 1.4142) translate(-42 -36.4) scale(2.8)">
          <KijunMark fill="var(--ah-action-primary-text)" />
        </g>
      </Tile>
      <Tile x={159} y={87} size={102}>
        <g transform="rotate(-90)">
          <path d="M-36-28H36M-36 22H36" stroke={edge} strokeDasharray="3 3" />
          <text
            x="0"
            y="19"
            textAnchor="middle"
            fontFamily="Arial, sans-serif"
            fontWeight="500"
            fontSize="54"
            letterSpacing="-4"
            fill={ink}
          >
            Aa
          </text>
        </g>
      </Tile>
      <Tile x={233} y={187} size={88}>
        {[0, 1, 2, 3].map((i) => (
          <rect
            key={i}
            x="-30"
            y={-30 + i * 16}
            width="60"
            height="12"
            rx="3"
            fill={ink}
            opacity={1 - i * 0.25}
          />
        ))}
      </Tile>
      <Tile x={666} y={76} size={100}>
        <rect x="-34" y="-32" width="68" height="64" rx="5" stroke={ink} strokeWidth="2.5" fill="none" />
        <path d="M-33-18H33M-12-18V32" stroke={ink} strokeWidth="2.5" />
        <circle cx="-26" cy="-25" r="2.2" fill={ink} />
        <circle cx="-18" cy="-25" r="2.2" fill={ink} />
        <rect x="-5" y="-11" width="32" height="14" fill={ink} rx="2" />
        <path d="M-5 10H26M-5 18H16M-28-9H-18M-28-2H-18" stroke={ink} strokeWidth="2.6" />
      </Tile>
      <Tile x={720} y={187} size={93}>
        {[18, 35, 30, 58, 43].map((h, i) => (
          <rect
            key={i}
            x={-33 + i * 14}
            y={28 - h}
            rx="2"
            width="10"
            height={h}
            fill={ink}
            opacity={i === 3 ? 1 : 0.62}
          />
        ))}
      </Tile>
    </svg>
  )
}
