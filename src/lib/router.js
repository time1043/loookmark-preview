import { createStore } from './emitter.js'

export const VIEWS = ['library', 'graph', 'tags', 'notes', 'review']

/** `#/graph/r_vapor` or `#/r_vapor` -> { view, id } */
export function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (!parts.length) return { view: 'library', id: null }
  if (VIEWS.includes(parts[0]))
    return {
      view: parts[0],
      id: parts[1] ? decodeURIComponent(parts[1]) : null,
    }
  return { view: 'library', id: decodeURIComponent(parts[0]) }
}

/** Current view + open resource. Single source of truth, kept in the url. */
export const route = createStore(parseHash())

window.addEventListener('hashchange', () => route.set(parseHash()))

/**
 * Go to a view and/or open a resource in the drawer.
 * Pushes a history entry, so the back button closes the drawer on a phone.
 * @param {{ view?: string, id?: string | null }} next
 * @param {{ replace?: boolean }} [options] replace the current entry instead of pushing
 */
export function navigate(next, { replace = false } = {}) {
  const cur = route.get()
  const view = next.view ?? cur.view
  const id = next.id === undefined ? cur.id : next.id
  const path =
    view === 'library'
      ? id
        ? `/${encodeURIComponent(id)}`
        : ''
      : `/${view}${id ? `/${encodeURIComponent(id)}` : ''}`
  const hash = `#${path}`
  if (location.hash !== hash) {
    history[replace ? 'replaceState' : 'pushState'](null, '', hash)
  }
  route.set({ view, id })
}
