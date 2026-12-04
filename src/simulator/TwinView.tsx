/*
 * The digital twin: the control tile (hub) in the middle with its screen and
 * touch pad, and LED tiles snapped onto it. Each LED tile is a ring of 10
 * pixels, numbered like the real tiles. Layout and drawing follow the `Twin`
 * module in Nicolas's reference studio (nexttile_studio.html).
 *
 * Pixels are painted straight onto the SVG every animation frame (no React
 * re-render), so effects stay smooth.
 */
import { useEffect, useMemo, useRef } from 'react'
import type { RGB } from './tilescript'

export type TwinTile = { id: number; x: number; y: number; rot: number; np: number; on: boolean }

type Props = {
  tiles: TwinTile[]
  /** Edges of the control tile tiles can snap to (0 top, 1 right, 2 bottom, 3 left). */
  sides: number[]
  /** Sandbox: show + spots to add tiles, and × to remove them. */
  editable: boolean
  zoom: number
  note: string
  getPixels: (id: number) => RGB[] | null
  getHubText: () => string
  isWaitingForTouch: () => boolean
  onTouch: () => void
  onAddTile: (x: number, y: number) => void
  onRemoveTile: (id: number) => void
}

const CELL = 100
const PITCH = 108
const DX = [0, 1, 0, -1]
const DY = [-1, 0, 1, 0]
const key = (x: number, y: number) => `${x},${y}`

function ghostCells(tiles: TwinTile[], sides: number[]): [number, number][] {
  const occ = new Set([key(0, 0), ...tiles.map((t) => key(t.x, t.y))])
  const out = new Map<string, [number, number]>()
  const add = (x: number, y: number) => {
    const k = key(x, y)
    if (!occ.has(k)) out.set(k, [x, y])
  }
  for (const s of sides) add(DX[s], DY[s])
  for (const t of tiles) for (let d = 0; d < 4; d++) add(t.x + DX[d], t.y + DY[d])
  return [...out.values()]
}

const ringPoint = (i: number, np: number): [number, number] => {
  const a = ((-90 + (360 * i) / np) * Math.PI) / 180
  return [Math.cos(a) * 31, Math.sin(a) * 31]
}

export function TwinView(props: Props) {
  const { tiles, sides, editable, zoom, note } = props
  const ghosts = useMemo(() => (editable ? ghostCells(tiles, sides) : []), [editable, tiles, sides])

  // Fit the build in view, keeping the control tile centred.
  const viewBox = useMemo(() => {
    let ex = 120
    let ey = 120
    for (const [x, y] of [...tiles.map((t) => [t.x, t.y] as [number, number]), ...ghosts]) {
      ex = Math.max(ex, Math.abs(x) * PITCH + 50 + 26)
      ey = Math.max(ey, Math.abs(y) * PITCH + 50 + 26)
    }
    const e = Math.max(ex, ey) / zoom
    return `${50 - e} ${50 - e} ${2 * e} ${2 * e}`
  }, [tiles, ghosts, zoom])

  // Latest callbacks, read by the animation loop.
  const cb = useRef(props)
  cb.current = props
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    let raf = 0
    const last = new Map<Element, string>()
    const paint = (el: Element, attr: string, value: string) => {
      if (last.get(el) === value) return
      last.set(el, value)
      el.setAttribute(attr, value)
    }
    const loop = () => {
      const svg = svgRef.current
      if (svg && !document.hidden) {
        for (const g of svg.querySelectorAll<SVGGElement>('[data-tile]')) {
          const px = cb.current.getPixels(Number(g.dataset.tile))
          const dots = g.querySelectorAll('.sim-twin-px')
          const glows = g.querySelectorAll('.sim-twin-glow')
          dots.forEach((dot, i) => {
            const c = px?.[i]
            const lit = !!c && c[0] + c[1] + c[2] > 6
            const color = lit ? `rgb(${c![0]},${c![1]},${c![2]})` : ''
            paint(dot, 'style', lit ? `fill:${color}` : '')
            paint(glows[i], 'style', lit ? `fill:${color};opacity:${Math.min(1, (c![0] + c![1] + c![2]) / 255) * 0.85}` : 'opacity:0')
          })
        }
        const text = svg.querySelector('.sim-twin-screen-text')
        if (text) {
          const t = cb.current.getHubText()
          if (text.textContent !== t) text.textContent = t.length > 14 ? t.slice(0, 13) + '…' : t
        }
        const ring = svg.querySelector('.sim-twin-touch-ring')
        if (ring) paint(ring, 'opacity', cb.current.isWaitingForTouch() ? String(0.45 + 0.55 * Math.abs(Math.sin(performance.now() / 300))) : '0')
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const activate = (fn: () => void) => ({
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation()
      fn()
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        fn()
      }
    },
  })

  return (
    <svg ref={svgRef} className="sim-twin" viewBox={viewBox} role="img" aria-label={`Tiles: control tile${tiles.length ? ` and LED tile${tiles.length > 1 ? 's' : ''} ${tiles.map((t) => t.id).join(', ')}` : ''}`}>
      <defs>
        <filter id="sim-glow" x="-150%" y="-150%" width="400%" height="400%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
      </defs>

      {ghosts.map(([gx, gy]) => (
        <g
          key={key(gx, gy)}
          className="sim-twin-ghost"
          transform={`translate(${gx * PITCH},${gy * PITCH})`}
          tabIndex={0}
          role="button"
          aria-label={`Add an LED tile here`}
          {...activate(() => props.onAddTile(gx, gy))}
        >
          <title>Add an LED tile here</title>
          <rect x={4} y={4} width={CELL - 8} height={CELL - 8} rx={12} />
          <path d="M50 36v28M36 50h28" />
        </g>
      ))}

      {/* Control tile (hub) */}
      <g className="sim-twin-hub">
        <rect x={0} y={0} width={CELL} height={CELL} rx={14} className="sim-twin-hub-body" />
        <rect x={38} y={-5} width={24} height={9} rx={3} className="sim-twin-usb" />
        {sides.map((s, h) => {
          const bar = [{ x: 40, y: -1, w: 20, h: 4 }, { x: 97, y: 40, w: 4, h: 20 }, { x: 40, y: 97, w: 20, h: 4 }, { x: -1, y: 40, w: 4, h: 20 }][s]
          return <rect key={h} x={bar.x} y={bar.y} width={bar.w} height={bar.h} rx={2} className="sim-twin-edge" />
        })}
        <rect x={14} y={16} width={72} height={40} rx={4} className="sim-twin-screen" />
        <text x={50} y={40} textAnchor="middle" className="sim-twin-screen-text" />
        <g className="sim-twin-touch" tabIndex={0} role="button" aria-label="Touch pad" {...activate(props.onTouch)}>
          <title>Touch pad: tap it when the script says “wait touch”</title>
          <circle cx={50} cy={73} r={14} className="sim-twin-touch-ring" opacity={0} />
          <circle cx={50} cy={73} r={10} className="sim-twin-pad" />
          <circle cx={50} cy={73} r={3} className="sim-twin-pad-dot" />
        </g>
      </g>

      {tiles.map((t) => (
        <g key={t.id} data-tile={t.id} className={`sim-twin-tile ${t.on ? '' : 'is-off'}`} transform={`translate(${t.x * PITCH + 50},${t.y * PITCH + 50})`}>
          <g transform={`rotate(${t.rot * 90})`}>
            <rect x={-50} y={-50} width={CELL} height={CELL} rx={12} className="sim-twin-body" />
            <path d="M-8 -46h16l-8 8z" className="sim-twin-mark" />
            <g filter="url(#sim-glow)">
              {Array.from({ length: t.np }, (_, i) => {
                const [x, y] = ringPoint(i, t.np)
                return <circle key={i} cx={x} cy={y} r={9} className="sim-twin-glow" style={{ opacity: 0 }} />
              })}
            </g>
            {Array.from({ length: t.np }, (_, i) => {
              const [x, y] = ringPoint(i, t.np)
              return <circle key={i} cx={x} cy={y} r={6} className="sim-twin-px" />
            })}
          </g>
          <text x={0} y={9} textAnchor="middle" className="sim-twin-label">{t.id}</text>
          {editable && (
            <g className="sim-twin-remove" tabIndex={0} role="button" aria-label={`Remove tile ${t.id}`} {...activate(() => props.onRemoveTile(t.id))}>
              <title>Remove tile {t.id}</title>
              <circle cx={40} cy={-40} r={9} />
              <path d="M36 -44l8 8M44 -44l-8 8" />
            </g>
          )}
        </g>
      ))}

      {note && (
        <text x={50} y={-30} textAnchor="middle" className="sim-twin-note">{note}</text>
      )}
    </svg>
  )
}
