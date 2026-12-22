// Drawing that can wait its turn. A page of a guide takes a few milliseconds to draw and a book has
// dozens: drawn all at once they hold up clicks and scrolling, drawn here they fill the gaps.
//
//   soon(task)   for what is coming into view: between frames, a few milliseconds at a time
//   later(task)  for what nobody is waiting for: only while the browser is idle
//
// Both return a function that takes the task back.

const SLICE = 7
const waiting = new Set()
let turning = false

const turn = () => {
  const started = performance.now()
  for (const task of waiting) {
    waiting.delete(task)
    task()
    if (performance.now() - started > SLICE) break
  }
  if (waiting.size) next()
  else turning = false
}
// After a frame has been painted. A hidden page paints none, so a timer stands in for it there.
const next = () => {
  if (globalThis.document?.hidden || !globalThis.requestAnimationFrame) setTimeout(turn, 16)
  else requestAnimationFrame(() => setTimeout(turn))
}

export const soon = (task) => {
  waiting.add(task)
  if (!turning) { turning = true; next() }
  return () => waiting.delete(task)
}

const ENOUGH = 8
export const later = (task) => {
  let handle
  if (!globalThis.requestIdleCallback) {
    handle = setTimeout(task, 120)
    return () => clearTimeout(handle)
  }
  const ask = () => {
    handle = requestIdleCallback((deadline) => {
      // Not in the last moments before a frame, nor ahead of a click waiting to be answered.
      if (deadline.timeRemaining() < ENOUGH || globalThis.navigator?.scheduling?.isInputPending?.() || waiting.size) ask()
      else task()
    })
  }
  ask()
  return () => cancelIdleCallback(handle)
}
