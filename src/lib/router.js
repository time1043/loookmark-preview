import { createStore } from './emitter.js'

export const VIEWS = ['library', 'graph', 'tags', 'review']

/** `#/graph/r_vapor` -> { view: 'graph', id: 'r_vapor' } */
export function parseHash() {
  const [view = 'library', id = ''] = location.hash.replace(/^#\/?/, '').split('/')
  return { view: VIEWS.includes(view) ? view : 'library', id: id ? decodeURIComponent(id) : null }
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
  const hash = `#/${view === 'library' ? '' : view}${id ? `/${encodeURIComponent(id)}` : ''}`
  if (location.hash !== hash) {
    history[replace ? 'replaceState' : 'pushState'](null, '', hash)
  }
  route.set({ view, id })
}
