import { createStore } from './emitter.js'

export const VIEWS = ['library', 'graph', 'tags', 'notes', 'review']

/** `#/graph/r_vapor`, `#/graph?focus=r_vapor`, `#/notes/r_vapor_n0/r_vapor` or `#/r_vapor` -> { view, id, subId, focus } */
export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '')
  const qIdx = raw.indexOf('?')
  const pathPart = qIdx >= 0 ? raw.slice(0, qIdx) : raw
  const query = qIdx >= 0 ? new URLSearchParams(raw.slice(qIdx + 1)) : null
  const focus = query?.get('focus') || null
  const parts = pathPart.split('/').filter(Boolean)
  if (!parts.length) return { view: 'library', id: null, subId: null, focus }
  if (VIEWS.includes(parts[0]))
    return {
      view: parts[0],
      id: parts[1] ? decodeURIComponent(parts[1]) : null,
      subId: parts[2] ? decodeURIComponent(parts[2]) : null,
      focus,
    }
  return { view: 'library', id: decodeURIComponent(parts[0]), subId: null, focus }
}

/** Current view + open id (and optional nested drawer `subId` / graph `focus`). Single source of truth in the url. */
export const route = createStore(parseHash())

window.addEventListener('hashchange', () => route.set(parseHash()))

/**
 * Go to a view and/or open a resource in the drawer.
 * Pushes a history entry, so the back button closes the drawer on a phone.
 * @param {{ view?: string, id?: string | null, subId?: string | null, focus?: string | null }} next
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
  const focus =
    next.focus !== undefined
      ? next.focus
      : view === cur.view
        ? cur.focus
        : null
  const path =
    view === 'library'
      ? id
        ? `/${encodeURIComponent(id)}`
        : ''
      : `/${view}${id ? `/${encodeURIComponent(id)}${subId ? `/${encodeURIComponent(subId)}` : ''}` : ''}`
  const search = focus ? `?focus=${encodeURIComponent(focus)}` : ''
  const hash = `#${path}${search}`
  if (location.hash !== hash) {
    history[replace ? 'replaceState' : 'pushState'](null, '', hash)
  }
  route.set({ view, id, subId, focus })
}
