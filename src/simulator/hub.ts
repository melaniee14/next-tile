/*
 * Hub connection — PLACEHOLDER.
 *
 * We don't have the hub's communication protocol yet (Web Serial? Bluetooth?
 * a local bridge app?). This module fakes a connection so the UI flow can be
 * built and user-tested. Replace `connectHub` with the real implementation;
 * the rest of the page only depends on the `HubConnection` interface.
 */
import type { Step } from './blocks'
import { toPython } from './python'

export interface HubConnection {
  name: string
  /** Simulated hubs don't light up a real tile. */
  simulated: boolean
  upload(program: Step[]): Promise<void>
  stop(): Promise<void>
  disconnect(): void
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function connectHub(log: (msg: string) => void): Promise<HubConnection> {
  log('Looking for a hub…')
  await delay(700)
  log('Connected to NextTile Hub (simulated — real hub support coming soon)')

  return {
    name: 'NextTile Hub',
    simulated: true,
    async upload(program) {
      const lines = toPython(program).split('\n').length
      log(`Uploading ${lines} line(s) to the hub…`)
      await delay(400)
      log('Hub is running your program.')
    },
    async stop() {
      log('Hub stopped.')
    },
    disconnect() {
      log('Hub disconnected.')
    },
  }
}
