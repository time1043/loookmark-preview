import { createStore } from '../lib/emitter.js'

const LAYOUT_KEY = 'loookmark:layout'

/** UI state that is not part of the data: filters, layout, dialogs. */
export const ui = createStore({
  status: 'all',
  tagIds: [],
  focusId: null,
  q: '',
  layout: readLayout(),
  searchOpen: false,
  /** open dialog: null | 'save' | 'import' */
  dialog: null,
  graphTags: true,
})

export const patchUI = (patch) => ui.set((u) => ({ ...u, ...patch }))

export function setLayout(layout) {
  patchUI({ layout })
  try {
    localStorage.setItem(LAYOUT_KEY, layout)
  } catch {
    // not persisted, fine
  }
}

function readLayout() {
  try {
    return localStorage.getItem(LAYOUT_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}
