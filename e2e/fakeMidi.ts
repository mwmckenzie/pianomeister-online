import type { Page } from '@playwright/test'

/**
 * Web MIDI without a device (milestone 17): stands in for `navigator.requestMIDIAccess` before the
 * app loads. `window.fakeMidi` plugs keyboards in and out and sends their messages. Plugged-in
 * devices and the permission survive a reload, as real ones do.
 */
export async function fakeMidi(
  page: Page,
  options: {
    readonly allow?: boolean
    /** A keyboard plugged in, picked and answered for before: it connects by itself. */
    readonly picked?: string
    /** Whether that one is calibrated too, at 0 ms: without it nothing is recorded. */
    readonly calibrated?: boolean
  } = {},
) {
  await page.addInitScript(
    ({ allow, picked, calibrated }) => {
      if (picked !== null && sessionStorage.getItem('fakeMidi') === null) {
        const key = `Kawai|${picked}`
        sessionStorage.setItem('fakeMidi', JSON.stringify([picked]))
        sessionStorage.setItem('fakeMidiGranted', 'yes')
        localStorage.setItem(
          'pianomeister.midi',
          JSON.stringify({
            picked: { key, name: picked },
            answered: [key],
            ...(calibrated ? { calibrated: { key, offsetMs: 0, spreadMs: 5, at: 1 } } : {}),
          }),
        )
      }
      type Handler = ((event: { data: Uint8Array; timeStamp: number }) => void) | null
      interface Port {
        name: string
        manufacturer: string
        state: string
        onmidimessage: Handler
        close(): Promise<void>
      }
      const load = (): string[] => JSON.parse(sessionStorage.getItem('fakeMidi') ?? '[]')
      const port = (name: string): Port => ({
        name,
        manufacturer: 'Kawai',
        state: 'connected',
        onmidimessage: null,
        close: () => Promise.resolve(),
      })
      const ports = new Map(load().map((name) => [name, port(name)]))
      const access = {
        inputs: { values: () => ports.values() },
        onstatechange: null as (() => void) | null,
      }
      const changed = () => {
        sessionStorage.setItem('fakeMidi', JSON.stringify([...ports.keys()]))
        access.onstatechange?.()
      }
      const fake = {
        requests: 0,
        sysex: false,
        allow,
        plug(name: string) {
          ports.set(name, port(name))
          changed()
        },
        unplug(name: string) {
          const gone = ports.get(name)
          if (gone !== undefined) gone.state = 'disconnected'
          ports.delete(name)
          changed()
        },
        /** `at`: the message's own timestamp, where the test needs one; else now. */
        send(name: string, bytes: number[], at = performance.now()) {
          const data = Uint8Array.from(bytes)
          ports.get(name)?.onmidimessage?.({ data, timeStamp: at })
        },
      }
      Object.defineProperty(navigator, 'requestMIDIAccess', {
        configurable: true,
        value: (asked?: { sysex?: boolean }) => {
          fake.requests++
          if (asked?.sysex === true) fake.sysex = true
          if (!fake.allow) return Promise.reject(new DOMException('denied', 'NotAllowedError'))
          sessionStorage.setItem('fakeMidiGranted', 'yes')
          return Promise.resolve(access)
        },
      })
      const query = navigator.permissions.query.bind(navigator.permissions)
      navigator.permissions.query = (descriptor) =>
        (descriptor.name as string) === 'midi'
          ? Promise.resolve({
              state: sessionStorage.getItem('fakeMidiGranted') === 'yes' ? 'granted' : 'prompt',
            } as PermissionStatus)
          : query(descriptor)
      ;(window as unknown as { fakeMidi: typeof fake }).fakeMidi = fake
    },
    {
      allow: options.allow ?? true,
      picked: options.picked ?? null,
      calibrated: options.calibrated ?? true,
    },
  )
  type Fake = {
    requests: number
    sysex: boolean
    allow: boolean
    plug(name: string): void
    unplug(name: string): void
    send(name: string, bytes: number[]): void
  }
  const call = <T>(run: (fake: Fake, args: readonly unknown[]) => T, ...args: unknown[]) =>
    page.evaluate(
      ([body, given]) =>
        // eslint-disable-next-line no-new-func
        new Function('fake', 'args', `return (${body})(fake, args)`)(
          (window as unknown as { fakeMidi: Fake }).fakeMidi,
          given,
        ) as T,
      [run.toString(), args] as const,
    )
  return {
    requests: () => call((f) => ({ count: f.requests, sysex: f.sysex })),
    allow: () => call((f) => void (f.allow = true)),
    plug: (name: string) => call((f, [n]) => f.plug(n as string), name),
    unplug: (name: string) => call((f, [n]) => f.unplug(n as string), name),
    send: (name: string, ...bytes: number[]) =>
      call((f, [n, b]) => f.send(n as string, b as number[]), name, bytes),
  }
}
