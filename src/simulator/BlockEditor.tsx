import { DragEvent, createContext, useContext, useState } from 'react'
import { COLORS, COLOR_LIST } from './tilescript'
import {
  BLOCKS,
  BLOCK_BY_KIND,
  CATEGORIES,
  Location,
  ParamDef,
  ParamValue,
  Step,
  createStep,
  insertStep,
  moveStep,
  removeStep,
  updateParam,
} from './blocks'

const NEW_BLOCK = 'application/x-nexttile-block'
const MOVE_BLOCK = 'application/x-nexttile-step'

type Props = {
  steps: Step[]
  onChange: (steps: Step[]) => void
  /** Tile numbers offered in tile pickers go from 1 to this. */
  tileCount: number
}

const TileCount = createContext(4)

/* ---------- Palette ---------- */

export function BlockPalette({ onAdd }: { onAdd: (kind: string) => void }) {
  return (
    <div className="sim-palette">
      {CATEGORIES.map((category) => (
        <section key={category.name} className="sim-palette-group">
          <h3>{category.name}</h3>
          {BLOCKS.filter((b) => b.category === category.name).map((block) => (
            <button
              key={block.kind}
              type="button"
              draggable
              title={`${block.help} Drag into your program, or click to add it at the end.`}
              className={`sim-block sim-block-${block.variant}`}
              onDragStart={(e) => {
                e.dataTransfer.setData(NEW_BLOCK, block.kind)
                e.dataTransfer.effectAllowed = 'copy'
              }}
              onClick={() => onAdd(block.kind)}
            >
              {block.label}
            </button>
          ))}
        </section>
      ))}
    </div>
  )
}

/* ---------- Workspace ---------- */

export function BlockWorkspace({ steps, onChange, tileCount }: Props) {
  const handleDrop = (e: DragEvent, target: Location) => {
    e.preventDefault()
    e.stopPropagation()
    const kind = e.dataTransfer.getData(NEW_BLOCK)
    const id = e.dataTransfer.getData(MOVE_BLOCK)
    if (kind) onChange(insertStep(steps, target.parentId, target.index, createStep(kind)))
    else if (id) onChange(moveStep(steps, id, target))
  }

  const ctx: ListContext = {
    onDrop: handleDrop,
    onParam: (id, name, value) => onChange(updateParam(steps, id, name, value)),
    onDelete: (id) => onChange(removeStep(steps, id)),
  }

  return (
    <TileCount.Provider value={tileCount}>
    <div
      className="sim-workspace"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => handleDrop(e, { parentId: null, index: steps.length })}
    >
      {steps.length === 0 ? (
        <p className="sim-workspace-empty">
          Drag blocks here to build your program
          <br />
          <span>(or click a block to add it)</span>
        </p>
      ) : (
        <StepList steps={steps} parentId={null} ctx={ctx} />
      )}
    </div>
    </TileCount.Provider>
  )
}

type ListContext = {
  onDrop: (e: DragEvent, target: Location) => void
  onParam: (id: string, name: string, value: ParamValue) => void
  onDelete: (id: string) => void
}

function DropSlot({ target, ctx, grow }: { target: Location; ctx: ListContext; grow?: boolean }) {
  const [over, setOver] = useState(false)
  return (
    <div
      className={`sim-drop ${over ? 'is-over' : ''} ${grow ? 'is-grow' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false)
        ctx.onDrop(e, target)
      }}
    />
  )
}

function StepList({ steps, parentId, ctx }: { steps: Step[]; parentId: string | null; ctx: ListContext }) {
  return (
    <div className="sim-steplist">
      {steps.map((step, index) => (
        <div key={step.id}>
          <DropSlot target={{ parentId, index }} ctx={ctx} />
          <StepView step={step} ctx={ctx} />
        </div>
      ))}
      <DropSlot target={{ parentId, index: steps.length }} ctx={ctx} grow={parentId !== null && steps.length === 0} />
    </div>
  )
}

function StepView({ step, ctx }: { step: Step; ctx: ListContext }) {
  const def = BLOCK_BY_KIND[step.kind]
  const parts = def.template.split(/(\{\w+\})/).filter(Boolean)

  return (
    <div className={`sim-step sim-step-${def.variant}`}>
      <div
        className="sim-step-row"
        draggable
        onDragStart={(e) => {
          if (['INPUT', 'SELECT'].includes((e.target as HTMLElement).tagName)) return e.preventDefault()
          e.stopPropagation()
          e.dataTransfer.setData(MOVE_BLOCK, step.id)
          e.dataTransfer.effectAllowed = 'move'
        }}
      >
        <span className="sim-step-grip" aria-hidden>⋮⋮</span>
        {parts.map((part, i) => {
          const name = /^\{(\w+)\}$/.exec(part)?.[1]
          const param = name && def.params.find((p) => p.name === name)
          return param ? (
            <ParamInput key={i} def={param} value={step.params[param.name]} onChange={(v) => ctx.onParam(step.id, param.name, v)} />
          ) : (
            <span key={i}>{part}</span>
          )
        })}
        <button type="button" className="sim-step-delete" aria-label={`Delete ${def.kind} block`} onClick={() => ctx.onDelete(step.id)}>
          ×
        </button>
      </div>
      {step.children && (
        <div className="sim-step-children">
          <StepList steps={step.children} parentId={step.id} ctx={ctx} />
        </div>
      )}
    </div>
  )
}

const swatch = (c: string) => {
  if (c === 'random') return 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)'
  if (c === 'off' || c === 'black') return '#2b313a'
  const rgb = c[0] === '#' ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : COLORS[c]
  return rgb ? `rgb(${rgb.join(',')})` : '#fff'
}

function ParamInput({ def, value, onChange }: { def: ParamDef; value: ParamValue; onChange: (v: ParamValue) => void }) {
  const tileCount = useContext(TileCount)
  if (def.type === 'tile') {
    const v = String(value)
    const n = Math.max(tileCount, parseInt(v, 10) || 0)
    return (
      <select className="sim-param sim-param-select" aria-label="tile" value={v} onChange={(e) => onChange(e.target.value)}>
        {!def.noAll && <option value="all">all tiles</option>}
        {Array.from({ length: n }, (_, i) => (
          <option key={i} value={String(i + 1)}>tile {i + 1}</option>
        ))}
      </select>
    )
  }
  if (def.type === 'color') {
    const v = String(value)
    const options = [...COLOR_LIST, 'random']
    if (!options.includes(v)) options.push(v)
    return (
      <span className="sim-param-color-wrap">
        <span className="sim-swatch" style={{ background: swatch(v) }} aria-hidden />
        <select className="sim-param sim-param-select" aria-label="colour" value={v} onChange={(e) => onChange(e.target.value)}>
          {options.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </span>
    )
  }
  if (def.type === 'unit') {
    return (
      <select className="sim-param sim-param-select" aria-label="unit" value={String(value)} onChange={(e) => onChange(e.target.value)}>
        <option value="s">seconds</option>
        <option value="ms">ms</option>
      </select>
    )
  }
  if (def.type === 'number') {
    return (
      <>
        <input
          type="number"
          className="sim-param sim-param-number"
          aria-label={def.name}
          min={def.min}
          max={def.max}
          step={def.step}
          value={value}
          onChange={(e) => onChange(e.target.value === '' ? (def.min ?? 0) : Number(e.target.value))}
          onBlur={(e) => {
            // Keep values inside the allowed range.
            let n = Number(e.target.value)
            if (def.min !== undefined) n = Math.max(def.min, n)
            if (def.max !== undefined) n = Math.min(def.max, n)
            if (n !== value) onChange(n)
          }}
        />
        {def.suffix && <span className="sim-param-suffix">{def.suffix}</span>}
      </>
    )
  }
  return (
    <input
      type="text"
      className="sim-param sim-param-text"
      aria-label={def.name}
      value={String(value)}
      size={Math.max(4, String(value).length)}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}
