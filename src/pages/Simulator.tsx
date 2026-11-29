import { Link } from 'react-router-dom'
import { useCallback, useEffect, useRef, useState } from 'react'
import './simulator.css'
import logo from '../assets/logo-black.svg'
import mascot from '../assets/mascot.png'
import Footer from '../Footer'
import { BLOCKS, GRID_SIZE, Step, cloneSteps, countSteps, createStep } from '../simulator/blocks'
import { BlockPalette, BlockWorkspace } from '../simulator/BlockEditor'
import { PythonEditor } from '../simulator/PythonEditor'
import { PythonError, parsePython, toPython } from '../simulator/python'
import { StoppedError, TileFrame, blankFrame, runProgram } from '../simulator/engine'
import { HubConnection, connectHub } from '../simulator/hub'
import { EXAMPLES, SavedFile, deleteFile, listFiles, loadExample, saveFile } from '../simulator/library'

/*
 * Simulator page.
 * Logic lives in src/simulator/ — this file is layout + state wiring.
 */

type Mode = 'live' | 'sandbox'
type CodeLanguage = 'blocks' | 'python'
type Programs = Record<Mode, Step[]>
type PyError = { message: string; line: number } | null
type PageView = 'editor' | 'library'

/* ---------- Dropdown menu ---------- */

type MenuItem =
  | { label: string; onSelect: () => void; hint?: string; checked?: boolean; onDelete?: () => void }
  | { heading: string }
  | { divider: true }

function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div className="sim-dropdown" ref={ref}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {label}
      </button>
      {open && (
        <div className="sim-dropdown-menu" role="menu">
          {items.map((item, i) => {
            if ('divider' in item) return <hr key={i} />
            if ('heading' in item) return <p key={i} className="sim-dropdown-heading">{item.heading}</p>
            return (
              <div key={i} className="sim-dropdown-row">
                <button
                  type="button"
                  role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
                  aria-checked={item.checked}
                  onClick={() => {
                    setOpen(false)
                    item.onSelect()
                  }}
                >
                  {item.checked !== undefined && <span className="sim-check">{item.checked ? '✓' : ''}</span>}
                  <span>{item.label}</span>
                  {item.hint && <kbd>{item.hint}</kbd>}
                </button>
                {item.onDelete && (
                  <button type="button" className="sim-dropdown-delete" aria-label={`Delete ${item.label}`} onClick={item.onDelete}>
                    ×
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ---------- Top bar ---------- */

type TopBarProps = {
  view: PageView
  onToggleLibrary: () => void
  fileName: string
  onFileNameChange: (name: string) => void
  fileMenu: MenuItem[]
  viewMenu: MenuItem[]
  hub: HubConnection | null
  hubBusy: boolean
  onConnectHub: () => void
}

function TopBar({ view, onToggleLibrary, fileName, onFileNameChange, fileMenu, viewMenu, hub, hubBusy, onConnectHub }: TopBarProps) {
  return (
    <header className="sim-topbar">
      <Link to="/" aria-label="NextTile home">
        <img src={logo} alt="NextTile" className="sim-logo" />
      </Link>
      {view === 'editor' && (
        <input
          className="sim-filename"
          placeholder="NAME OF FILE"
          aria-label="File name"
          value={fileName}
          onChange={(e) => onFileNameChange(e.target.value)}
        />
      )}
      <nav className="sim-menu">
        <Menu label="File" items={fileMenu} />
        <button
          type="button"
          className={`sim-menu-link ${view === 'library' ? 'is-active' : ''}`}
          aria-pressed={view === 'library'}
          onClick={onToggleLibrary}
        >
          Library
        </button>
        <Menu label="View" items={viewMenu} />
      </nav>
      <div className="sim-hub">
        <span className={`sim-hub-status ${hub ? 'is-connected' : ''}`}>
          {hub ? 'Hub connected' : 'Hub not connected'}
        </span>
        <button type="button" className="sim-pill sim-pill-green" onClick={onConnectHub} disabled={hubBusy}>
          {hubBusy ? 'Connecting…' : hub ? 'Disconnect hub' : 'Connect hub'}
        </button>
      </div>
    </header>
  )
}

/* ---------- Library view ---------- */

const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })

type LibraryProps = {
  files: SavedFile[]
  onOpen: (file: SavedFile) => void
  onDelete: (name: string) => void
  onOpenExample: (name: string) => void
}

function LibraryView({ files, onOpen, onDelete, onOpenExample }: LibraryProps) {
  return (
    <main className="sim-library">
      <section className="sim-card">
        <div className="sim-card-header sim-library-row sim-library-head" role="row">
          <span>Name</span>
          <span>Date</span>
          <span>Written In</span>
        </div>
        <div className="sim-library-body">
          {files.length === 0 && (
            <p className="sim-library-empty">No saved files yet. Name your file and press Save (⌘/Ctrl + S) in the editor.</p>
          )}
          {files.map((f) => (
            <div key={f.name} className="sim-library-row sim-library-item">
              <button type="button" className="sim-library-open" onClick={() => onOpen(f)}>{f.name}</button>
              <span>{formatDate(f.savedAt)}</span>
              <span>{f.language === 'python' ? 'Python' : 'Blocks'}</span>
              <button
                type="button"
                className="sim-library-delete"
                aria-label={`Delete ${f.name}`}
                onClick={() => window.confirm(`Delete "${f.name}"? This can't be undone.`) && onDelete(f.name)}
              >
                ×
              </button>
            </div>
          ))}
          <p className="sim-library-section">Example programs</p>
          {EXAMPLES.map((ex) => (
            <div key={ex.name} className="sim-library-row sim-library-item">
              <button type="button" className="sim-library-open" onClick={() => onOpenExample(ex.name)}>{ex.name}</button>
              <span className="sim-library-muted">{ex.description}</span>
              <span>Python</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}

/* ---------- Left panel: code editor ---------- */

type CodePanelProps = {
  language: CodeLanguage
  onLanguageChange: (language: CodeLanguage) => void
  steps: Step[]
  onStepsChange: (steps: Step[]) => void
  pythonText: string
  onPythonChange: (text: string) => void
  pythonError: PyError
}

function CodePanel({ language, onLanguageChange, steps, onStepsChange, pythonText, onPythonChange, pythonError }: CodePanelProps) {
  return (
    <section className="sim-card sim-code">
      <div className="sim-card-header">
        <label className="sim-code-label">
          code in
          <select
            className="sim-select"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as CodeLanguage)}
          >
            <option value="blocks">BLOCKS</option>
            <option value="python">PYTHON</option>
          </select>
        </label>      </div>
      <div className="sim-code-body">
        {language === 'blocks' ? (
          <>
            <BlockPalette onAdd={(kind) => onStepsChange([...steps, createStep(kind)])} />
            <BlockWorkspace steps={steps} onChange={onStepsChange} />
          </>
        ) : (
          <PythonEditor value={pythonText} onChange={onPythonChange} error={pythonError} />
        )}
      </div>
    </section>
  )
}

/* ---------- Right panel: preview ---------- */

type RunToolbarProps = {
  mode: Mode
  running: boolean
  onModeChange: (mode: Mode) => void
  onRun: () => void
  onStop: () => void
  onClear: () => void
  onCopyLive: () => void
}

function RunToolbar({ mode, running, onModeChange, onRun, onStop, onClear, onCopyLive }: RunToolbarProps) {
  return (
    <div className="sim-card-header sim-toolbar">
      <div className="sim-toggle" role="tablist" aria-label="Mode">
        {(['live', 'sandbox'] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            className={mode === m ? 'is-active' : ''}
            onClick={() => onModeChange(m)}
          >
            {m}
          </button>
        ))}
      </div>
      <button type="button" className="sim-tool" onClick={onRun} disabled={running}>
        <span className="sim-icon-play" aria-hidden /> Run
      </button>
      <button type="button" className="sim-tool" onClick={onStop} disabled={!running}>
        <span className="sim-icon-stop" aria-hidden /> Stop
      </button>
      <button type="button" className="sim-tool" onClick={onClear}>
        Clear
      </button>
      <button type="button" className="sim-tool" onClick={onCopyLive} title="Copy the live program into your sandbox">
        Copy live
      </button>
    </div>
  )
}

function HelpPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="sim-help" role="dialog" aria-label="Simulator help">
      <button type="button" className="sim-help-close" aria-label="Close help" onClick={onClose}>×</button>
      <h3>How it works</h3>
      <ol>
        <li>Drag blocks into your program (or switch to Python).</li>
        <li>Press <b>Run</b> — or <b>Save</b> (⌘/Ctrl + S) — to see it on the tile.</li>
        <li><b>Sandbox</b> is for trying ideas. <b>Live</b> is what goes to the hub.</li>
      </ol>
      <h3>Commands</h3>
      <dl>
        {BLOCKS.map((b) => (
          <div key={b.kind}>
            <dt><code>{b.container ? (b.kind === 'repeat' ? 'for i in range(3):' : 'while True:') : `${b.kind === 'wait' || b.kind === 'print' ? '' : 'tile.'}${b.kind}(${b.params.map((p) => p.name).join(', ')})`}</code></dt>
            <dd>{b.help}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

type TilePreviewProps = {
  frame: TileFrame
  zoom: number
  showGrid: boolean
  onZoom: (delta: number) => void
}

function TilePreview({ frame, zoom, showGrid, onZoom }: TilePreviewProps) {
  const [help, setHelp] = useState(false)
  return (
    <div className="sim-preview">
      <div className="sim-preview-controls">
        <button type="button" aria-label="Help" aria-expanded={help} onClick={() => setHelp((h) => !h)}>?</button>
        <button type="button" aria-label="Zoom in" onClick={() => onZoom(0.1)}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => onZoom(-0.1)}>−</button>
      </div>
      <div
        className={`sim-tile ${showGrid ? 'has-grid' : ''}`}
        style={{ transform: `scale(${zoom})`, gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)` }}
        role="img"
        aria-label="Simulated LED tile"
      >
        {frame.pixels.map(([r, g, b], i) => {
          const k = frame.brightness
          const lit = r + g + b > 8 && k > 0
          const color = `rgb(${r * k}, ${g * k}, ${b * k})`
          return (
            <span
              key={i}
              className="sim-pixel"
              style={lit ? { background: color, boxShadow: `0 0 ${6 * k}px ${color}` } : undefined}
            />
          )
        })}
      </div>
      {help && <HelpPanel onClose={() => setHelp(false)} />}
    </div>
  )
}

function HubConsole({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLPreElement>(null)
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight })
  }, [lines])

  return (
    <section className="sim-card sim-console">
      <h2>hub console</h2>
      <pre className="sim-console-output" ref={ref} aria-live="polite">
        {lines.length ? lines.join('\n') : <span className="sim-console-empty">Messages from your program show up here.</span>}
      </pre>
      <img src={mascot} alt="" className="sim-mascot" />
    </section>
  )
}

/* ---------- Page ---------- */

const time = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/x-python' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export default function Simulator() {
  const [fileName, setFileName] = useState('')
  const [mode, setMode] = useState<Mode>('sandbox')
  const [programs, setPrograms] = useState<Programs>({ live: [], sandbox: [] })
  const [language, setLanguage] = useState<CodeLanguage>('blocks')
  const [pythonText, setPythonText] = useState('')
  const [pythonError, setPythonError] = useState<PyError>(null)

  const [running, setRunning] = useState(false)
  const [frame, setFrame] = useState<TileFrame>(blankFrame)
  const [zoom, setZoom] = useState(1)
  const [showGrid, setShowGrid] = useState(true)
  const [consoleLines, setConsoleLines] = useState<string[]>([])

  const [hub, setHub] = useState<HubConnection | null>(null)
  const [hubBusy, setHubBusy] = useState(false)
  const [savedFiles, setSavedFiles] = useState<SavedFile[]>(listFiles)
  const [view, setView] = useState<PageView>('editor')

  const runRef = useRef<AbortController | null>(null)

  const log = useCallback((line: string) => setConsoleLines((prev) => [...prev.slice(-199), `[${time()}] ${line}`]), [])

  const setSteps = (steps: Step[]) => setPrograms((p) => ({ ...p, [mode]: steps }))

  /**
   * Makes sure `programs` reflects what's in the editor. In Python mode this
   * parses the text; returns null (and shows the error) if it can't.
   */
  const commit = (): Programs | null => {
    if (language === 'blocks') return programs
    try {
      const steps = parsePython(pythonText)
      const next = { ...programs, [mode]: steps }
      setPrograms(next)
      setPythonError(null)
      return next
    } catch (err) {
      if (err instanceof PythonError) {
        setPythonError({ message: err.message, line: err.line })
        log(`✗ ${err.message}`)
        return null
      }
      throw err
    }
  }

  /** Replace the program being edited (examples, open file, copy live). */
  const replaceProgram = (target: Mode, steps: Step[], all?: Programs) => {
    const next = { ...(all ?? programs), [target]: steps }
    setPrograms(next)
    if (target === mode && language === 'python') setPythonText(toPython(steps))
    setPythonError(null)
  }

  const stop = () => {
    runRef.current?.abort()
    runRef.current = null
  }

  const run = async (source?: Programs) => {
    const all = source ?? commit()
    if (!all) return
    const steps = all[mode]
    stop()
    if (!steps.length) {
      log('Your program is empty — add some blocks first!')
      return
    }
    const controller = new AbortController()
    runRef.current = controller

    setRunning(true)
    log(`▶ Running ${mode} program (${countSteps(steps)} blocks)`)
    if (mode === 'live') {
      if (hub) hub.upload(steps).catch((e) => log(`✗ Hub error: ${e.message}`))
      else log('No hub connected — showing it in the simulator only.')
    }

    try {
      await runProgram(steps, { onFrame: setFrame, log, signal: controller.signal })
      log('✓ Done')
    } catch (err) {
      if (err instanceof StoppedError) log('■ Stopped')
      else log(`✗ ${(err as Error).message}`)
    } finally {
      if (runRef.current === controller) runRef.current = null
      // Only flip the button back if a newer run hasn't started.
      if (!runRef.current) setRunning(false)
    }
  }

  const save = () => {
    const all = commit()
    if (!all) return
    const name = fileName.trim() || 'Untitled'
    if (!fileName.trim()) setFileName(name)
    if (saveFile({ name, live: all.live, sandbox: all.sandbox, savedAt: Date.now(), language })) {
      setSavedFiles(listFiles())
      log(`Saved "${name}"`)
    } else log('✗ Could not save — your browser blocked storage')
    // Saving shows the change right away on the tile.
    run(all)
  }

  // Keyboard shortcuts: ⌘/Ctrl+S saves, ⌘/Ctrl+Enter runs.
  const shortcuts = useRef({ save, run })
  shortcuts.current = { save, run }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return
      if (e.key === 's') {
        e.preventDefault()
        shortcuts.current.save()
      } else if (e.key === 'Enter') {
        e.preventDefault()
        shortcuts.current.run()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Stop any running program when leaving the page.
  useEffect(() => () => runRef.current?.abort(), [])

  const changeLanguage = (next: CodeLanguage) => {
    if (next === language) return
    if (next === 'python') {
      setPythonText(toPython(programs[mode]))
      setPythonError(null)
    } else if (!commit()) {
      log('Fix the error above before switching to blocks.')
      return
    }
    setLanguage(next)
  }

  const changeMode = (next: Mode) => {
    if (next === mode) return
    const all = commit()
    if (!all) return
    stop()
    if (language === 'python') setPythonText(toPython(all[next]))
    setMode(next)
  }

  const clear = () => {
    stop()
    setFrame(blankFrame())
    setConsoleLines([])
  }

  const copyLive = () => {
    const all = commit()
    if (!all) return
    if (!all.live.length) return log('The live program is empty — nothing to copy.')
    replaceProgram('sandbox', cloneSteps(all.live), all)
    if (mode !== 'sandbox') {
      stop()
      setMode('sandbox')
      if (language === 'python') setPythonText(toPython(all.live))
    }
    log('Copied the live program into your sandbox.')
  }

  const toggleHub = async () => {
    if (hub) {
      hub.disconnect()
      setHub(null)
      return
    }
    setHubBusy(true)
    try {
      setHub(await connectHub(log))
    } catch (err) {
      log(`✗ Could not connect: ${(err as Error).message}`)
    } finally {
      setHubBusy(false)
    }
  }

  const fileMenu: MenuItem[] = [
    {
      label: 'New file',
      onSelect: () => {
        stop()
        setFileName('')
        replaceProgram(mode, [], { live: [], sandbox: [] })
        setFrame(blankFrame())
      },
    },
    { label: 'Save', hint: '⌘S', onSelect: save },
    { label: 'Open…', onSelect: () => openLibrary() },
    {
      label: 'Download as Python',
      onSelect: () => {
        const all = commit()
        if (all) download(`${(fileName.trim() || 'nexttile').replace(/[^\w-]+/g, '_')}.py`, toPython(all[mode]) + '\n')
      },
    },
  ]

  const openLibrary = () => {
    // Keep unsaved Python edits if the code has no errors.
    if (view === 'editor' && language === 'python') commit()
    stop()
    setSavedFiles(listFiles())
    setView('library')
  }

  const openFile = (f: SavedFile) => {
    const lang = f.language ?? 'blocks'
    setFileName(f.name)
    setPrograms({ live: f.live, sandbox: f.sandbox })
    setLanguage(lang)
    if (lang === 'python') setPythonText(toPython(f[mode]))
    setPythonError(null)
    setFrame(blankFrame())
    setView('editor')
    log(`Opened "${f.name}"`)
  }

  const openExample = (name: string) => {
    replaceProgram(mode, loadExample(name))
    setFileName(name)
    setFrame(blankFrame())
    setView('editor')
    log(`Loaded example "${name}" — press Run to try it.`)
  }

  const viewMenu: MenuItem[] = [
    { label: 'Show pixel grid', checked: showGrid, onSelect: () => setShowGrid((g) => !g) },
    { label: 'Reset zoom', onSelect: () => setZoom(1) },
    { label: 'Clear console', onSelect: () => setConsoleLines([]) },
  ]

  return (
    <div className="simulator">
      <TopBar
        view={view}
        onToggleLibrary={() => (view === 'library' ? setView('editor') : openLibrary())}
        fileName={fileName}
        onFileNameChange={setFileName}
        fileMenu={fileMenu}
        viewMenu={viewMenu}
        hub={hub}
        hubBusy={hubBusy}
        onConnectHub={toggleHub}
      />
      {view === 'library' ? (
        <>
        <LibraryView
          files={savedFiles}
          onOpen={openFile}
          onOpenExample={openExample}
          onDelete={(name) => {
            deleteFile(name)
            setSavedFiles(listFiles())
          }}
        />
        <Footer />
        </>
      ) : (
      <main className="sim-main">
        <CodePanel
          language={language}
          onLanguageChange={changeLanguage}
          steps={programs[mode]}
          onStepsChange={setSteps}
          pythonText={pythonText}
          onPythonChange={(t) => {
            setPythonText(t)
            if (pythonError) setPythonError(null)
          }}
          pythonError={pythonError}
        />
        <div className="sim-right">
          <section className="sim-card sim-output">
            <RunToolbar
              mode={mode}
              running={running}
              onModeChange={changeMode}
              onRun={() => run()}
              onStop={stop}
              onClear={clear}
              onCopyLive={copyLive}
            />
            <TilePreview
              frame={frame}
              zoom={zoom}
              showGrid={showGrid}
              onZoom={(d) => setZoom((z) => Math.min(2, Math.max(0.5, +(z + d).toFixed(1))))}
            />
          </section>
          <HubConsole lines={consoleLines} />
        </div>
      </main>
      )}
    </div>
  )
}
