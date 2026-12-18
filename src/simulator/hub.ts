/*
 * Connection to the NextTile control tile (hub) over Web Serial, 115200 baud.
 * Ported from Nicolas's reference studio (nexttile_studio.html).
 *
 * The hub speaks line by line:
 *   we send   `hello`, `script begin <name>` ... `script end`, `script run <name>`,
 *             `script stop`, `script list`, `touch`
 *   it sends  `@TYPE {json}` events (HELLO, TOPO, LED, SHOW, RUN, OK, ERR, LIST,
 *             WAITTOUCH, TOUCH, WARN...) plus plain text for the console.
 * Web Serial only exists in Chrome and Edge on a computer.
 */

/** A tile the hub reports in its build (`@TOPO`). */
export type LiveTile = { id: number; x: number; y: number; r?: number; np?: number; on?: boolean; placed?: boolean; type?: number }

export type Topology = {
  /** Edges of the control tile that tiles can snap to (0 = top, 1 = right, 2 = bottom, 3 = left). */
  sides: number[]
  tiles: LiveTile[]
  warn: string
}

export type HubEvents = {
  log: (line: string, kind?: 'sent' | 'ok' | 'err' | 'ev') => void
  topo: (t: Topology) => void
  /** A tile changed what it shows: `tile` 0 means all tiles, `csv` like "SOLID,255,0,0". */
  led: (tile: number, csv: string) => void
  show: (text: string) => void
  run: (name: string, state: string) => void
  waitTouch: (waiting: boolean) => void
  hello: (info: { fw?: string; fs?: number }) => void
  disconnect: () => void
}

type Event = { type: string; data: Record<string, unknown> }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const serialSupported = () => typeof navigator !== 'undefined' && 'serial' in navigator

// Minimal Web Serial types (not in TypeScript's DOM lib yet).
type SerialPortLike = {
  open: (o: { baudRate: number }) => Promise<void>
  close: () => Promise<void>
  readable: ReadableStream<Uint8Array>
  writable: WritableStream<Uint8Array>
}

export class Hub {
  private port: SerialPortLike | null = null
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null
  private reader: ReadableStreamDefaultReader<string> | null = null
  private sendChain: Promise<boolean> = Promise.resolve(true)
  private waiters: { pred: (e: Event) => boolean; res: (e: Event | null) => void }[] = []
  private enc = new TextEncoder()
  /** True for hubs with firmware too old to send `@` events. */
  legacy = false
  name = 'Control tile'

  constructor(private on: HubEvents) {}

  get connected() {
    return !!this.port
  }

  /** Asks the browser for the hub's port and opens it. Returns false if the user cancelled. */
  async connect(): Promise<boolean> {
    if (!serialSupported()) throw new Error('Connecting to the hub needs Chrome or Edge on a computer. Simulating still works here.')
    const serial = (navigator as unknown as { serial: { requestPort: () => Promise<SerialPortLike> } }).serial
    try {
      this.port = await serial.requestPort()
      await this.port.open({ baudRate: 115200 })
      this.writer = this.port.writable.getWriter()
    } catch (e) {
      this.port = null
      this.writer = null
      if ((e as Error).name === 'NotFoundError') return false // user closed the picker
      throw e
    }
    this.on.log('-- connected --', 'ok')
    this.readLoop()
    this.legacy = false
    await this.send('hello', true)
    const hi = await this.waitEvent((e) => e.type === 'HELLO', 1600)
    if (!hi && this.port) {
      this.legacy = true
      this.on.log('This hub runs older firmware. Saving and running work; update it to see the live build.', 'err')
    }
    return true
  }

  async disconnect() {
    const p = this.port
    this.port = null
    try { await this.reader?.cancel() } catch { /* already closed */ }
    try { this.writer?.releaseLock() } catch { /* already closed */ }
    try { await p?.close() } catch { /* already closed */ }
    this.writer = null
    this.reader = null
    if (p) {
      this.on.log('-- disconnected --', 'sent')
      this.on.disconnect()
    }
  }

  send(text: string, quiet = false): Promise<boolean> {
    if (!this.writer) return Promise.resolve(false)
    this.sendChain = this.sendChain
      .then(async () => {
        if (!this.writer) return false
        if (!quiet) this.on.log('> ' + text, 'sent')
        await this.writer.write(this.enc.encode(text + '\n'))
        return true
      })
      .catch((e: Error) => {
        this.on.log('Send failed: ' + e.message, 'err')
        return false
      })
    return this.sendChain
  }

  /** Saves a script on the hub. Resolves with an error message, or null when the hub confirmed it. */
  async saveScript(name: string, text: string): Promise<string | null> {
    const lines = text.replace(/\s+$/, '').split('\n').map((l) => l.replace(/\s+$/, '').slice(0, 200))
    if (lines.length > 590) return 'This script is too long to store on the hub (590 lines at most).'
    if (lines.some((l) => /^\s*script\s+(end|begin)\b/i.test(l))) return 'A line can’t start with “script end” or “script begin”.'
    this.on.log(`> script begin ${name}  (${lines.length} lines)  script end`, 'sent')
    await this.send('script begin ' + name, true)
    for (const l of lines) {
      await this.send(l, true)
      await sleep(6)
    }
    // Start listening before `script end`, so a fast reply isn't missed.
    const reply = this.legacy ? null : this.waitEvent((e) => (e.type === 'OK' || e.type === 'ERR') && (!e.data.name || e.data.name === name), 5000)
    await this.send('script end', true)
    if (!reply) {
      await sleep(400)
      return null
    }
    const ev = await reply
    if (!ev) return 'The hub didn’t confirm the save. Check the console.'
    if (ev.type === 'ERR') return `The hub found a problem on line ${ev.data.line}: ${ev.data.msg}`
    return null
  }

  runScript(name: string) {
    return this.send('script run ' + name)
  }

  stopScript() {
    return this.send('script stop')
  }

  touch() {
    return this.send('touch')
  }

  /* ---------- incoming ---------- */

  private waitEvent(pred: (e: Event) => boolean, ms: number): Promise<Event | null> {
    return new Promise((res) => {
      const w = { pred, res }
      this.waiters.push(w)
      setTimeout(() => {
        const i = this.waiters.indexOf(w)
        if (i >= 0) {
          this.waiters.splice(i, 1)
          res(null)
        }
      }, ms)
    })
  }

  private async readLoop() {
    if (!this.port) return
    const dec = new TextDecoderStream()
    this.port.readable.pipeTo(dec.writable as unknown as WritableStream<Uint8Array>).catch(() => {})
    this.reader = dec.readable.getReader()
    let buf = ''
    try {
      for (;;) {
        const { value, done } = await this.reader.read()
        if (done) break
        buf += value
        let i
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).replace(/\r$/, '')
          buf = buf.slice(i + 1)
          if (line.length) this.handleLine(line)
        }
        if (buf.length > 20000) buf = ''
      }
    } catch (e) {
      if (this.port) this.on.log('Read error: ' + (e as Error).message, 'err')
    }
    if (this.port) this.disconnect()
  }

  private handleLine(line: string) {
    if (line[0] === '@') {
      const sp = line.indexOf(' ')
      const type = (sp < 0 ? line.slice(1) : line.slice(1, sp)).toUpperCase()
      let data: Record<string, unknown> = {}
      if (sp >= 0) {
        const rest = line.slice(sp + 1).trim()
        if (rest) {
          try {
            const parsed = JSON.parse(rest)
            data = typeof parsed === 'object' && parsed ? parsed : { raw: rest }
          } catch {
            data = { raw: rest }
          }
        }
      }
      this.onEvent(type, data)
      return
    }
    let kind: 'ok' | 'err' | undefined
    if (/^(Error|Unknown command|No script|No known tile|Save failed|Tile bus off)/.test(line)) kind = 'err'
    else if (/^(Saved script|Running|Script '.*' finished|Tile \d+ is now|Renumbered)/.test(line)) kind = 'ok'
    this.on.log(line, kind)
  }

  private onEvent(type: string, d: Record<string, unknown>) {
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      if (this.waiters[i].pred({ type, data: d })) {
        this.waiters[i].res({ type, data: d })
        this.waiters.splice(i, 1)
      }
    }
    switch (type) {
      case 'HELLO':
        this.legacy = false
        this.name = `Control tile ${d.fw ?? ''}`.trim()
        this.on.hello(d as { fw?: string; fs?: number })
        if (d.fs === 0) this.on.log('The hub has no storage for scripts. In Arduino IDE pick a Flash Size with FS (256KB) and upload again.', 'err')
        break
      case 'TOPO': {
        const hub = (d.hub ?? {}) as { sides?: number[] }
        this.on.topo({
          sides: Array.isArray(hub.sides) && hub.sides.length ? hub.sides : [3, 2, 1],
          tiles: Array.isArray(d.tiles) ? (d.tiles as LiveTile[]) : [],
          warn: String(d.warn ?? ''),
        })
        break
      }
      case 'LED':
        this.on.led(Number(d.t), String(d.a))
        break
      case 'SHOW':
        this.on.show(String(d.text ?? ''))
        break
      case 'RUN':
        this.on.run(String(d.name ?? ''), String(d.state ?? 'idle'))
        break
      case 'ERR':
        this.on.log(d.line ? `The hub found a problem on line ${d.line}: ${d.msg}` : String(d.msg ?? 'The hub reported an error.'), 'err')
        break
      case 'WARN':
        this.on.log('Warning: ' + String(d.msg ?? ''), 'err')
        break
      case 'WAITTOUCH':
        this.on.waitTouch(true)
        break
      case 'TOUCH':
        this.on.waitTouch(false)
        break
    }
  }
}
