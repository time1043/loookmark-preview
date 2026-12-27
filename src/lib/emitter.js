/**
 * Minimal observable store. Consumers subscribe and re-render on change.
 * @template T
 */
export function createStore(initial) {
  /** @type {T} */
  let value = initial
  /** @type {Set<(v: T) => void>} */
  const subs = new Set()

  return {
    get: () => value,
    /** @param {T | ((v: T) => T)} next */
    set(next) {
      value = typeof next === 'function' ? next(value) : next
      subs.forEach((fn) => fn(value))
    },
    /** Re-notify after mutating `get()` in place. */
    notify() {
      subs.forEach((fn) => fn(value))
    },
    /** @param {(v: T) => void} fn */
    subscribe(fn) {
      subs.add(fn)
      return () => subs.delete(fn)
    },
  }
}
