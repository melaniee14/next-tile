import { Link } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './simulator.css'
import logo from '../assets/logo-black.svg'
import mascotStill from '../assets/sim-mascot.png'
import mascotWebm from '../assets/sim-mascot.webm'
import mascotMov from '../assets/sim-mascot.mov'
import Footer from '../Footer'
import { BLOCKS, Step, createStep, generateTileScript, maxTileUsed, parseTileScript, stepLine } from '../simulator/blocks'
import { BlockPalette, BlockWorkspace } from '../simulator/BlockEditor'
import { PythonEditor } from '../simulator/PythonEditor'
import { PYTHON_HEADER, PYTHON_HELP, compilePython, packPython, pythonToSteps, stepsToPython } from '../simulator/python'
import {
  CompileResult,
  LedState,
  PIXELS_PER_TILE,
  Program,
  RGB,
  RunState,
  Runner,
  applyAct,
  compileScript,
  ledReset,
  newLedState,
  newRunner,
  parseCsvAct,
  renderPixels,
  runnerArm,
  runnerGo,
  runnerTick,
  tilesUsed,
} from '../simulator/tilescript'
import { TwinTile, TwinView } from '../simulator/TwinView'
import { Hub, Topology } from '../simulator/hub'
import { EXAMPLES, Example, Language, SavedFile, deleteFile, listFiles, saveFile } from '../simulator/library'

/*
 * Studio (simulator) page.
 *
 * Follows Nicolas's reference studio (nexttile_studio.html):
 *  - A script is TileScript, the language the hub runs. Blocks and Python are
 *    both turned into TileScript and run by a copy of the tile firmware.
 *  - Live / Sandbox picks which tiles are shown: your real build as the hub
 *    reports it, or pretend tiles you add yourself. It's the same script.
 *  - Copy live copies the real build's tiles into the sandbox.
 * Logic lives in src/simulator/; this file is layout and state wiring.
 */

type TwinSource = 'live' | 'sandbox'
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
  hubStatus: string | null
  hubBusy: boolean
  onConnectHub: () => void
}

function TopBar({ view, onToggleLibrary, fileName, onFileNameChange, fileMenu, viewMenu, hubStatus, hubBusy, onConnectHub }: TopBarProps) {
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
        <span className={`sim-hub-status ${hubStatus ? 'is-connected' : ''}`}>{hubStatus ?? 'Hub not connected'}</span>
        <button type="button" className="sim-pill sim-pill-green" onClick={onConnectHub} disabled={hubBusy}>
          {hubBusy ? 'Connecting…' : hubStatus ? 'Disconnect hub' : 'Connect hub'}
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
  onOpenExample: (ex: Example) => void
}

function LibraryView({ files, onOpen, onDelete, onOpenExample }: LibraryProps) {
  const categories = [...new Set(EXAMPLES.map((e) => e.category))]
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
          {categories.map((cat) => (
            <div key={cat}>
              <p className="sim-library-section">Examples: {cat}</p>
              {EXAMPLES.filter((e) => e.category === cat).map((ex) => (
                <div key={ex.name} className="sim-library-row sim-library-item">
                  <button type="button" className="sim-library-open" onClick={() => onOpenExample(ex)}>{ex.name}</button>
                  <span className="sim-library-muted">{ex.description} ({ex.tiles})</span>
                  <span>{ex.language === 'python' ? 'Python' : 'Blocks'}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}

/* ---------- Left panel: code editor ---------- */

type CodePanelProps = {
  language: Language
  onLanguageChange: (language: Language) => void
  steps: Step[]
  onStepsChange: (steps: Step[]) => void
  tileCount: number
  pythonText: string
  onPythonChange: (text: string) => void
  pythonError: PyError
}

function CodePanel({ language, onLanguageChange, steps, onStepsChange, tileCount, pythonText, onPythonChange, pythonError }: CodePanelProps) {
  return (
    <section className="sim-card sim-code">
      <div className="sim-card-header">
        <label className="sim-code-label">
          code in
          <select className="sim-select" value={language} onChange={(e) => onLanguageChange(e.target.value as Language)}>
            <option value="blocks">BLOCKS</option>
            <option value="python">PYTHON</option>
          </select>
        </label>
      </div>
      <div className="sim-code-body">
        {language === 'blocks' ? (
          <>
            <BlockPalette onAdd={(kind) => onStepsChange([...steps, createStep(kind)])} />
            <BlockWorkspace steps={steps} onChange={onStepsChange} tileCount={tileCount} />
          </>
        ) : (
          <PythonEditor value={pythonText} onChange={onPythonChange} error={pythonError} />
        )}
      </div>
    </section>
  )
}

/* ---------- Right panel: the tiles ---------- */

type RunToolbarProps = {
  twin: TwinSource
  running: boolean
  onTwinChange: (t: TwinSource) => void
  onRun: () => void
  onStop: () => void
  onClear: () => void
  onCopyLive: () => void
}

function RunToolbar({ twin, running, onTwinChange, onRun, onStop, onClear, onCopyLive }: RunToolbarProps) {
  const sandOnly = twin === 'sandbox' ? undefined : 'Switch to Sandbox to use this'
  return (
    <div className="sim-card-header sim-toolbar">
      <div className="sim-toggle" role="tablist" aria-label="Which tiles to show">
        {(['live', 'sandbox'] as TwinSource[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={twin === m}
            className={twin === m ? 'is-active' : ''}
            title={m === 'live' ? 'Your real tiles, as the hub reports them' : 'Pretend tiles you can add and remove'}
            onClick={() => onTwinChange(m)}
          >
            {m}
          </button>
        ))}
      </div>
      <button type="button" className="sim-tool" onClick={onRun} title="Run the script (⌘/Ctrl + Enter)">
        <span className="sim-icon-play" aria-hidden /> Run
      </button>
      <button type="button" className="sim-tool" onClick={onStop} disabled={!running}>
        <span className="sim-icon-stop" aria-hidden /> Stop
      </button>
      <button type="button" className="sim-tool" onClick={onClear} disabled={!!sandOnly} title={sandOnly ?? 'Remove every tile from the sandbox'}>
        Clear
      </button>
      <button type="button" className="sim-tool" onClick={onCopyLive} disabled={!!sandOnly} title={sandOnly ?? 'Copy your real build into the sandbox'}>
        Copy live
      </button>
    </div>
  )
}

function HelpPanel({ language, onClose }: { language: Language; onClose: () => void }) {
  return (
    <div className="sim-help" role="dialog" aria-label="Studio help">
      <button type="button" className="sim-help-close" aria-label="Close help" onClick={onClose}>×</button>
      <h3>How it works</h3>
      <ol>
        <li>Build a script with blocks (or switch to Python).</li>
        <li>Press <b>Run</b> (⌘/Ctrl + Enter) or <b>Save</b> (⌘/Ctrl + S) to see it on the tiles.</li>
        <li><b>Sandbox</b> shows pretend tiles: click <b>+</b> to add one. <b>Live</b> shows your real tiles once the hub is connected, and Run sends the script to them.</li>
        <li><b>Copy live</b> copies your real build into the sandbox.</li>
        <li>Each LED tile has 10 pixels in a ring. Tap the pad on the control tile for “wait for a touch”.</li>
      </ol>
      <h3>{language === 'python' ? 'Python commands' : 'Blocks'}</h3>
      <dl>
        {language === 'python'
          ? PYTHON_HELP.map(([call, what, example]) => (
              <div key={call}>
                <dt><code>{call}</code></dt>
                <dd>{what}: <code>{example}</code></dd>
              </div>
            ))
          : BLOCKS.map((b) => (
              <div key={b.kind}>
                <dt><code>{stepLine(createStep(b.kind))}{b.container ? ' … end' : ''}</code></dt>
                <dd><b>{b.label}.</b> {b.help}</dd>
              </div>
            ))}
      </dl>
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
        {lines.length ? lines.join('\n') : <span className="sim-console-empty">Messages from the hub and your script show up here.</span>}
      </pre>
      <MascotHelper />
    </section>
  )
}

function MascotHelper() {
  const [playing, setPlaying] = useState(false)
  const [open, setOpen] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  function play() {
    const video = videoRef.current
    if (!video || !video.paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    video.currentTime = 0
    video.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }

  function stop() {
    const video = videoRef.current
    if (video) video.pause()
    setPlaying(false)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  return (
    <div className="sim-mascot" ref={wrapRef}>
      {open && (
        <div className="sim-mascot-popup" role="dialog" aria-label="Studio helper">
          <p>Coming soon! Our Studio helper is still learning.</p>
          <button type="button" className="sim-mascot-close" aria-label="Close" onClick={() => setOpen(false)}>
            ×
          </button>
        </div>
      )}
      <button
        type="button"
        className="sim-mascot-button"
        aria-label="Studio helper (coming soon)"
        aria-expanded={open}
        onMouseEnter={play}
        onMouseLeave={stop}
        onFocus={play}
        onBlur={stop}
        onClick={() => setOpen((o) => !o)}
      >
        <img className={`sim-mascot-still${playing ? ' is-hidden' : ''}`} src={mascotStill} alt="" />
        <video
          ref={videoRef}
          className={`sim-mascot-video${playing ? '' : ' is-hidden'}`}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        >
          <source src={mascotMov} type='video/quicktime; codecs="hvc1"' />
          <source src={mascotWebm} type="video/webm" />
        </video>
      </button>
    </div>
  )
}

/* ---------- Sandbox tiles (saved in the browser) ---------- */

const SAND_KEY = 'nexttile.studio.sandbox'
const DEFAULT_SIDES = [3, 2, 1]
const DX = [0, 1, 0, -1]
const DY = [-1, 0, 1, 0]

function loadSandbox(): TwinTile[] {
  try {
    const t = JSON.parse(localStorage.getItem(SAND_KEY) ?? 'null')
    if (Array.isArray(t)) return t
  } catch {
    /* storage unavailable */
  }
  return [{ id: 1, x: 1, y: 0, rot: 0, np: PIXELS_PER_TILE, on: true }]
}

/** First free spot next to the control tile, then next to other tiles (same order as the reference studio). */
function freeSpot(tiles: TwinTile[], sides: number[]): [number, number] {
  const occ = new Set(['0,0', ...tiles.map((t) => `${t.x},${t.y}`)])
  const order = [1, 2, 3, 0]
  for (const s of order) if (sides.includes(s) && !occ.has(`${DX[s]},${DY[s]}`)) return [DX[s], DY[s]]
  for (const t of tiles) for (const s of order) if (!occ.has(`${t.x + DX[s]},${t.y + DY[s]}`)) return [t.x + DX[s], t.y + DY[s]]
  return [tiles.length + 1, 0]
}

/** Hub script names: lower case letters, numbers, _ and -, up to 24 characters. */
const hubName = (n: string) => n.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_-]/g, '').slice(0, 24)

/* ---------- Page ---------- */

const time = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const nowMs = () => Math.floor(performance.now())

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

type Sim = {
  runner: Runner
  prog: Program
  twin: TwinSource
  leds: Map<number, LedState>
  display: string
  done: boolean
  warned: boolean
}

type Compiled = { ok: true; text: string; c: Extract<CompileResult, { ok: true }> } | { ok: false }

export default function Simulator() {
  const [fileName, setFileName] = useState('')
  const [language, setLanguage] = useState<Language>('blocks')
  const [steps, setSteps] = useState<Step[]>([])
  const [pythonText, setPythonText] = useState(PYTHON_HEADER)
  const [pythonError, setPythonError] = useState<PyError>(null)

  const [twin, setTwin] = useState<TwinSource>('sandbox')
  const [sandTiles, setSandTiles] = useState<TwinTile[]>(loadSandbox)
  const [liveTopo, setLiveTopo] = useState<Topology | null>(null)
  const [running, setRunning] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [consoleLines, setConsoleLines] = useState<string[]>([])
  const [help, setHelp] = useState(false)

  const [hubStatus, setHubStatus] = useState<string | null>(null)
  const [hubBusy, setHubBusy] = useState(false)
  const [savedFiles, setSavedFiles] = useState<SavedFile[]>(listFiles)
  const [view, setView] = useState<PageView>('editor')

  const simRef = useRef<Sim | null>(null)
  const hubRef = useRef<Hub | null>(null)
  // What the real tiles are showing, from the hub's @LED / @SHOW events.
  const live = useRef({ leds: new Map<number, LedState>(), display: '', waitTouch: false, running: false })

  const log = useCallback((line: string) => setConsoleLines((prev) => [...prev.slice(-299), `[${time()}] ${line}`]), [])

  useEffect(() => {
    try {
      localStorage.setItem(SAND_KEY, JSON.stringify(sandTiles))
    } catch {
      /* storage unavailable */
    }
  }, [sandTiles])

  const liveTiles: TwinTile[] = useMemo(
    () =>
      (liveTopo?.tiles ?? [])
        .filter((t) => t.placed !== false && t.type !== 3) // type 3 = distance sensor (not drawn yet)
        .map((t) => ({ id: t.id, x: t.x, y: t.y, rot: t.r ?? 0, np: t.np ?? PIXELS_PER_TILE, on: t.on !== false })),
    [liveTopo],
  )
  const sides = liveTopo?.sides ?? DEFAULT_SIDES
  const shownTiles = twin === 'live' ? liveTiles : sandTiles

  const tileCount = Math.max(4, ...sandTiles.map((t) => t.id), ...liveTiles.map((t) => t.id), maxTileUsed(steps))

  /* ----- compiling ----- */

  /** The script in the editor as TileScript, compiled. Shows the error if it can't be. */
  const compile = (): Compiled => {
    if (language === 'blocks') {
      const text = generateTileScript(steps)
      const c = compileScript(text)
      if (!c.ok) {
        log(`✗ Block problem: ${c.err}`)
        return { ok: false }
      }
      return { ok: true, text, c }
    }
    const py = compilePython(pythonText)
    if (!py.ok) {
      setPythonError({ message: `Line ${py.line}: ${py.err}`, line: py.line })
      log(`✗ Line ${py.line}: ${py.err}`)
      return { ok: false }
    }
    const c = compileScript(py.ts)
    if (!c.ok) {
      const line = py.map[c.line - 1] ?? 1
      setPythonError({ message: `Line ${line}: ${c.err}`, line })
      log(`✗ Line ${line}: ${c.err}`)
      return { ok: false }
    }
    setPythonError(null)
    return { ok: true, text: py.ts, c }
  }

  /** What gets stored: TileScript, plus the Python source when written in Python. */
  const storedText = (ts: string) => (language === 'python' ? packPython(ts, pythonText) : ts)

  /* ----- simulating ----- */

  const stopSim = () => {
    const sim = simRef.current
    if (!sim) return
    simRef.current = null
    const now = nowMs()
    for (const s of sim.leds.values()) ledReset(s, now)
    setRunning(false)
  }

  const simulate = (compiled: Extract<Compiled, { ok: true }>, on: TwinSource) => {
    const { c } = compiled
    if (c.usesSensor) {
      log('✗ This script waits for a distance sensor. Sensors aren’t in this Studio yet.')
      return
    }
    stopSim()
    let tiles = on === 'live' ? liveTiles : sandTiles
    if (on === 'sandbox') {
      // Add any tiles the script talks to that aren't in the sandbox yet.
      const { ids, all } = tilesUsed(c.lines)
      const want = ids.length ? ids : all && !tiles.length ? [1] : []
      const added: number[] = []
      let next = tiles
      for (const id of want) {
        if (next.some((t) => t.id === id)) continue
        const [x, y] = freeSpot(next, sides)
        next = [...next, { id, x, y, rot: 0, np: PIXELS_PER_TILE, on: true }]
        added.push(id)
      }
      if (added.length) {
        setSandTiles(next)
        tiles = next
        log(`Added tile${added.length > 1 ? 's' : ''} ${added.join(', ')} to the sandbox so you can see ${added.length > 1 ? 'them' : 'it'}.`)
      }
    }
    const leds = new Map<number, LedState>()
    for (const t of tiles) leds.set(t.id, newLedState(t.id, t.np))
    const runner = newRunner()
    runnerArm(runner, c.prog, nowMs() + 80, (Math.random() * 4294967296) >>> 0)
    simRef.current = { runner, prog: c.prog, twin: on, leds, display: '', done: false, warned: false }
    setRunning(true)
    log(`▶ Simulating on the ${on === 'live' ? 'live build' : 'sandbox'} (${c.lines.length} step${c.lines.length === 1 ? '' : 's'})`)
  }

  // Step the simulation every frame.
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const sim = simRef.current
      if (sim && !sim.done) {
        const now = nowMs()
        runnerTick(sim.runner, now, {
          onLed: (tgt, act, step, seed) => {
            for (const [id, s] of sim.leds) if (tgt === 0 || tgt === id) applyAct(s, act, now, id, step, seed)
          },
          onShow: (pc) => {
            sim.display = sim.prog.lines[pc].slice(2)
            log(`screen: ${sim.display}`)
          },
        })
        if (sim.runner.state === RunState.TOUCH && !sim.warned) {
          sim.warned = true
          log('Waiting for a touch: tap the pad on the control tile.')
        } else if (sim.runner.state !== RunState.TOUCH) sim.warned = false
        if (sim.runner.state === RunState.DONE) {
          // Like the real tiles, effects keep playing after the script ends; Stop turns them off.
          sim.done = true
          log('✓ Finished. Press Run to play it again, or Stop to turn the tiles off.')
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [log])

  /* ----- the twin reads these every frame ----- */

  const simHere = () => (simRef.current && simRef.current.twin === twin ? simRef.current : null)
  const twinRef = useRef(twin)
  twinRef.current = twin
  const getPixels = (id: number): RGB[] | null => {
    const sim = simRef.current && simRef.current.twin === twinRef.current ? simRef.current : null
    const s = sim ? sim.leds.get(id) : twinRef.current === 'live' ? live.current.leds.get(id) : undefined
    return s ? renderPixels(s, nowMs()) : null
  }
  const getHubText = () => {
    const sim = simRef.current && simRef.current.twin === twinRef.current ? simRef.current : null
    return sim ? sim.display : twinRef.current === 'live' ? live.current.display : ''
  }
  const isWaitingForTouch = () => {
    const sim = simRef.current && simRef.current.twin === twinRef.current ? simRef.current : null
    if (sim) return !sim.done && sim.runner.state === RunState.TOUCH
    return twinRef.current === 'live' && live.current.waitTouch
  }

  const touch = () => {
    const sim = simHere()
    if (sim && !sim.done) {
      if (sim.runner.state === RunState.TOUCH) runnerGo(sim.runner, sim.runner.touchIdx, nowMs())
      return
    }
    if (hubRef.current?.connected && twin === 'live') {
      hubRef.current.touch()
      return
    }
    log('The touch pad works while a script is running.')
  }

  /* ----- run / stop / save ----- */

  /** On the live view with a hub connected, the script goes to the real tiles. Otherwise it's simulated. */
  const onRealTiles = () => twin === 'live' && !!hubRef.current?.connected

  const run = async () => {
    const compiled = compile()
    if (!compiled.ok) return
    if (!compiled.c.lines.length) {
      log('Nothing to run yet. Add some blocks or code first.')
      return
    }
    if (onRealTiles()) {
      if (compiled.c.usesSensor) return log('✗ This script waits for a distance sensor, which isn’t built yet.')
      const hub = hubRef.current!
      const name = hubName(fileName) || 'my_script'
      if (!hubName(fileName)) setFileName(name)
      stopSim()
      log(`Sending “${name}” to the tiles…`)
      const err = await hub.saveScript(name, storedText(compiled.text))
      if (err) return log(`✗ ${err}`)
      await hub.runScript(name)
      return
    }
    let on = twin
    if (on === 'live') {
      log(hubRef.current?.connected ? 'No tiles are snapped onto the control tile, so this runs in the sandbox.' : 'The hub isn’t connected, so this runs in the sandbox.')
      on = 'sandbox'
      setTwin('sandbox')
    }
    simulate(compiled, on)
  }

  const stop = () => {
    if (simRef.current) log('■ Stopped')
    stopSim()
    if (onRealTiles()) hubRef.current!.stopScript()
  }

  const save = async () => {
    const compiled = compile()
    if (!compiled.ok) return
    const name = fileName.trim() || 'Untitled'
    if (!fileName.trim()) setFileName(name)
    const code = language === 'python' ? pythonText : compiled.text
    if (saveFile({ name, language, code, savedAt: Date.now() })) {
      setSavedFiles(listFiles())
      log(`Saved “${name}”`)
    } else log('✗ Could not save: your browser blocked storage')
    if (hubRef.current?.connected && !onRealTiles()) {
      // Keep a copy on the hub too (Run on the live view does this itself).
      const err = await hubRef.current.saveScript(hubName(name) || 'my_script', storedText(compiled.text))
      log(err ? `✗ ${err}` : `Saved “${hubName(name)}” on the hub.`)
    }
    // Saving shows the change on the tiles right away.
    run()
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

  // Let go of the hub when leaving the page.
  useEffect(() => () => void hubRef.current?.disconnect(), [])

  /* ----- editor ----- */

  const changeLanguage = (next: Language) => {
    if (next === language) return
    if (next === 'python') {
      setPythonText(stepsToPython(steps))
      setPythonError(null)
    } else {
      const r = pythonToSteps(pythonText)
      if (!r.ok) {
        setPythonError({ message: `Line ${r.line}: ${r.err}`, line: r.line })
        log('Fix the error in your Python before switching to blocks.')
        return
      }
      setSteps(r.steps)
    }
    setLanguage(next)
  }

  const loadProgram = (lang: Language, code: string) => {
    stopSim()
    setLanguage(lang)
    setPythonError(null)
    if (lang === 'python') setPythonText(code)
    else setSteps(parseTileScript(code).steps)
    setView('editor')
  }

  /* ----- tiles ----- */

  const changeTwin = (next: TwinSource) => {
    if (next === twin) return
    if (simRef.current && simRef.current.twin !== next) stopSim()
    setTwin(next)
    if (next === 'live' && !hubRef.current?.connected) log('Connect the hub to see your real tiles here.')
  }

  const addTile = (x: number, y: number) => {
    const used = new Set(sandTiles.map((t) => t.id))
    let id = 1
    while (used.has(id)) id++
    setSandTiles([...sandTiles, { id, x, y, rot: 0, np: PIXELS_PER_TILE, on: true }])
    simRef.current?.leds.set(id, newLedState(id))
  }

  const removeTile = (id: number) => {
    setSandTiles(sandTiles.filter((t) => t.id !== id))
    simRef.current?.leds.delete(id)
  }

  const clear = () => {
    if (sandTiles.length && !window.confirm('Remove every tile from the sandbox?')) return
    stopSim()
    setSandTiles([])
  }

  const copyLive = () => {
    if (!liveTiles.length) {
      log('No live build to copy yet. Connect the hub with some tiles attached.')
      return
    }
    stopSim()
    setSandTiles(liveTiles.map((t) => ({ ...t, on: true })))
    log(`Copied ${liveTiles.length} tile${liveTiles.length === 1 ? '' : 's'} from your real build into the sandbox.`)
  }

  /* ----- hub ----- */

  const toggleHub = async () => {
    if (hubRef.current?.connected) {
      await hubRef.current.disconnect()
      return
    }
    const liveState = (id: number, np = PIXELS_PER_TILE) => {
      let s = live.current.leds.get(id)
      if (!s) live.current.leds.set(id, (s = newLedState(id, np)))
      return s
    }
    const hub = new Hub({
      log: (line) => log(line),
      hello: () => {
        setHubStatus(hub.name)
        setTwin('live')
      },
      topo: (t) => setLiveTopo(t),
      led: (tile, csv) => {
        const a = parseCsvAct(csv)
        if (!a || a.rnd) return
        if (simRef.current?.twin === 'live') stopSim() // the real tiles win
        const now = nowMs()
        if (tile > 0) applyAct(liveState(tile), a, now, tile)
        else for (const id of live.current.leds.keys()) applyAct(liveState(id), a, now, id)
      },
      show: (text) => {
        live.current.display = text
      },
      run: (name, state) => {
        if (state === 'running') {
          for (const s of live.current.leds.values()) ledReset(s, nowMs())
          live.current.display = ''
          log(`▶ Running “${name}” on the tiles. Press Stop to end it.`)
        } else if (state === 'done') log(`✓ “${name}” finished.`)
        else if (state === 'stopped') log('■ Stopped.')
        live.current.running = state === 'running'
        if (state !== 'running') live.current.waitTouch = false
        setRunning(state === 'running' || state === 'uploading' || state === 'starting')
      },
      waitTouch: (w) => {
        live.current.waitTouch = w
      },
      disconnect: () => {
        hubRef.current = null
        setHubStatus(null)
        setLiveTopo(null)
        live.current = { leds: new Map(), display: '', waitTouch: false, running: false }
      },
    })
    setHubBusy(true)
    try {
      if (await hub.connect()) {
        hubRef.current = hub
        setHubStatus(hub.legacy ? 'Hub connected (older firmware)' : hub.name)
      }
    } catch (err) {
      log(`✗ ${(err as Error).message}`)
    } finally {
      setHubBusy(false)
    }
  }

  // Keep live LED states in step with the tiles the hub reports.
  useEffect(() => {
    for (const t of liveTiles) if (!live.current.leds.has(t.id)) live.current.leds.set(t.id, newLedState(t.id, t.np))
  }, [liveTiles])

  /* ----- menus ----- */

  const fileMenu: MenuItem[] = [
    {
      label: 'New file',
      onSelect: () => {
        setFileName('')
        loadProgram(language, language === 'python' ? PYTHON_HEADER : '')
      },
    },
    { label: 'Save', hint: '⌘S', onSelect: save },
    { label: 'Open…', onSelect: () => openLibrary() },
    {
      label: 'Download as Python',
      onSelect: () => {
        const text = language === 'python' ? pythonText : stepsToPython(steps)
        download(`${hubName(fileName) || 'nexttile'}.py`, text.replace(/\s*$/, '\n'))
      },
    },
    {
      label: 'Download as TileScript',
      onSelect: () => {
        const compiled = compile()
        if (compiled.ok) download(`${hubName(fileName) || 'nexttile'}.txt`, compiled.text + '\n')
      },
    },
  ]

  const openLibrary = () => {
    setSavedFiles(listFiles())
    setView('library')
  }

  const viewMenu: MenuItem[] = [
    { label: 'Zoom in', onSelect: () => setZoom((z) => Math.min(2, +(z + 0.2).toFixed(1))) },
    { label: 'Zoom out', onSelect: () => setZoom((z) => Math.max(0.4, +(z - 0.2).toFixed(1))) },
    { label: 'Reset zoom', onSelect: () => setZoom(1) },
    { label: 'Clear console', onSelect: () => setConsoleLines([]) },
  ]

  const note =
    twin === 'live'
      ? !hubStatus
        ? 'Connect the hub to see your real build'
        : !liveTiles.length
          ? 'Snap an LED tile onto the control tile'
          : ''
      : !sandTiles.length
        ? 'Click + to add a tile'
        : ''

  return (
    <div className="simulator">
      <TopBar
        view={view}
        onToggleLibrary={() => (view === 'library' ? setView('editor') : openLibrary())}
        fileName={fileName}
        onFileNameChange={setFileName}
        fileMenu={fileMenu}
        viewMenu={viewMenu}
        hubStatus={hubStatus}
        hubBusy={hubBusy}
        onConnectHub={toggleHub}
      />
      {view === 'library' ? (
        <>
          <LibraryView
            files={savedFiles}
            onOpen={(f) => {
              setFileName(f.name)
              loadProgram(f.language, f.code)
              log(`Opened “${f.name}”`)
            }}
            onOpenExample={(ex) => {
              setFileName(ex.name)
              loadProgram(ex.language, ex.code)
              log(`Loaded example “${ex.name}” (${ex.tiles}). Press Run to try it.`)
            }}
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
            steps={steps}
            onStepsChange={setSteps}
            tileCount={tileCount}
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
                twin={twin}
                running={running}
                onTwinChange={changeTwin}
                onRun={run}
                onStop={stop}
                onClear={clear}
                onCopyLive={copyLive}
              />
              <div className="sim-preview">
                <div className="sim-preview-controls">
                  <button type="button" aria-label="Help" aria-expanded={help} onClick={() => setHelp((h) => !h)}>?</button>
                  <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(2, +(z + 0.2).toFixed(1)))}>+</button>
                  <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.2).toFixed(1)))}>−</button>
                </div>
                <TwinView
                  tiles={shownTiles}
                  sides={sides}
                  editable={twin === 'sandbox'}
                  zoom={zoom}
                  note={note}
                  getPixels={getPixels}
                  getHubText={getHubText}
                  isWaitingForTouch={isWaitingForTouch}
                  onTouch={touch}
                  onAddTile={addTile}
                  onRemoveTile={removeTile}
                />
                {help && <HelpPanel language={language} onClose={() => setHelp(false)} />}
              </div>
            </section>
            <HubConsole lines={consoleLines} />
          </div>
        </main>
      )}
    </div>
  )
}
