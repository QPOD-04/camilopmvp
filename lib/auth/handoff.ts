type Entry = { token: string; exp: number }

const store: Map<string, Entry> = ((globalThis as unknown as { __cadenceHandoff?: Map<string, Entry> }).__cadenceHandoff ??=
  new Map())

export function createHandoff(token: string) {
  const code = crypto.randomUUID().replaceAll("-", "")
  store.set(code, { token, exp: Date.now() + 2 * 60 * 1000 })
  return code
}

export function readHandoff(code: string | null | undefined) {
  if (!code) return null
  const entry = store.get(code)
  if (!entry) return null
  if (entry.exp < Date.now()) {
    store.delete(code)
    return null
  }
  return entry.token
}
