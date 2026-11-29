import { DragEvent, useState } from 'react'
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
}

/* ---------- Palette ---------- */

export function BlockPalette({ onAdd }: { onAdd: (kind: string) => void }) {
  return (
    <div className="sim-palette">
      {CATEGORIES.map((category) => (
        <section key={category.name} className="sim-palette-group">
          <h3>{category.name}</h3>
          {BLOCKS.filter((b) => b.variant === category.variant).map((block) => (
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

export function BlockWorkspace({ steps, onChange }: Props) {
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
          if ((e.target as HTMLElement).tagName === 'INPUT') return e.preventDefault()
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

function ParamInput({ def, value, onChange }: { def: ParamDef; value: ParamValue; onChange: (v: ParamValue) => void }) {
  if (def.type === 'color') {
    return (
      <input
        type="color"
        className="sim-param sim-param-color"
        aria-label={def.name}
        value={String(value)}
        onChange={(e) => onChange(e.target.value)}
      />
    )
  }
  if (def.type === 'number') {
    return (
      <input
        type="number"
        className="sim-param sim-param-number"
        aria-label={def.name}
        min={def.min}
        max={def.max}
        step={def.step}
        value={value}
        onChange={(e) => onChange(e.target.value === '' ? def.default : Number(e.target.value))}
        onBlur={(e) => {
          // Keep values inside the allowed range.
          let n = Number(e.target.value)
          if (def.min !== undefined) n = Math.max(def.min, n)
          if (def.max !== undefined) n = Math.min(def.max, n)
          if (n !== value) onChange(n)
        }}
      />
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
