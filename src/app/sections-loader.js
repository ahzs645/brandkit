// Sections fetched on their own. `section` makes one; `prepare` fetches it ahead of being opened, so
// that by the time a tab is pressed its section is usually here.
import { lazy } from 'react'

const loaders = new Map()

export const section = (id, load, name) => {
  let fetched = null
  // One request however often it is asked for, and another try after one that failed.
  const once = () => (fetched ??= load().catch((error) => { fetched = null; throw error }))
  loaders.set(id, once)
  return lazy(() => once().then((module) => ({ default: module[name] })))
}

export const prepare = (id) => { loaders.get(id)?.().catch(() => { /* Opening the section says so. */ }) }

// The section a link opens on is fetched beside the brand, not after it.
const asked = new URLSearchParams(globalThis.location?.search ?? '').get('view')
if (asked) queueMicrotask(() => prepare(asked === 'guidebook' ? 'guide' : asked))
