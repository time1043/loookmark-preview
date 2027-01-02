import { createStore } from './emitter.js'

export const VIEWS = ['library', 'graph', 'tags', 'notes', 'review']

/** `#/graph/r_vapor`, `#/notes/r_vapor_n0/r_vapor` or `#/r_vapor` -> { view, id, subId } */
export function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (!parts.length) return { view: 'library', id: null, subId: null }
  if (VIEWS.includes(parts[0]))
    return {
      view: parts[0],
      id: parts[1] ? decodeURIComponent(parts[1]) : null,
      subId: parts[2] ? decodeURIComponent(parts[2]) : null,
    }
  return { view: 'library', id: decodeURIComponent(parts[0]), subId: null }
}

/** Current view + open id (and optional nested drawer `subId`). Single source of truth in the url. */
export const route = createStore(parseHash())

window.addEventListener('hashchange', () => route.set(parseHash()))

/**
 * Go to a view and/or open a resource in the drawer.
 * Pushes a history entry, so the back button closes the drawer on a phone.
 * @param {{ view?: string, id?: string | null, subId?: string | null }} next
 * @param {{ replace?: boolean }} [options] replace the current entry instead of pushing
 */
export function navigate(next, { replace = false } = {}) {
  const cur = route.get()
  const view = next.view ?? cur.view
  const id = next.id === undefined ? cur.id : next.id
  const subId =
    next.subId !== undefined
      ? next.subId
      : view === cur.view && id === cur.id
        ? cur.subId
        : null
  const path =
    view === 'library'
      ? id
        ? `/${encodeURIComponent(id)}`
        : ''
      : `/${view}${id ? `/${encodeURIComponent(id)}${subId ? `/${encodeURIComponent(subId)}` : ''}` : ''}`
  const hash = `#${path}`
  if (location.hash !== hash) {
    history[replace ? 'replaceState' : 'pushState'](null, '', hash)
  }
  route.set({ view, id, subId })
}
