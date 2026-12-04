import { KeyboardEvent, useRef } from 'react'

type Props = {
  value: string
  onChange: (value: string) => void
  error: { message: string; line: number } | null
}

export function PythonEditor({ value, onChange, error }: Props) {
  const gutterRef = useRef<HTMLDivElement>(null)
  const lineCount = Math.max(1, value.split('\n').length)

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Tab') return
    // Tab inserts 4 spaces instead of leaving the editor.
    e.preventDefault()
    const el = e.currentTarget
    const { selectionStart: start, selectionEnd: end } = el
    const next = value.slice(0, start) + '    ' + value.slice(end)
    onChange(next)
    requestAnimationFrame(() => el.setSelectionRange(start + 4, start + 4))
  }

  return (
    <div className="sim-python">
      <div className="sim-python-editor">
        <div className="sim-python-gutter" ref={gutterRef} aria-hidden>
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i} className={error?.line === i + 1 ? 'is-error' : ''}>{i + 1}</div>
          ))}
        </div>
        <textarea
          className="sim-python-text"
          aria-label="Python code"
          spellCheck={false}
          value={value}
          placeholder={'tile.set_color("blue")\nwait(1)'}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onScroll={(e) => {
            if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop
          }}
        />
      </div>
      {error && <p className="sim-python-error" role="alert">{error.message}</p>}
    </div>
  )
}
