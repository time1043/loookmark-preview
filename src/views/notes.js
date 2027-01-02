import { data } from '../store/store.js'
import { navigate, route } from '../lib/router.js'
import { $, actions, esc } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { debounce, timeAgo } from '../lib/util.js'
import { toast } from '../lib/toast.js'
import { createEditor } from '../lib/md-editor.js'

const LIST_BTN =
  'flex w-full flex-col items-start gap-0.5 rounded-md border px-3 py-2 text-left transition-colors'

/**
 * Every note in one place, written in markdown. `#/notes/<id>` selects one.
 *
 * The list and the editor live in separate nodes: the list is re-rendered on every data
 * change, the editor only when another note is selected. Saving a note must not touch the
 * editor, or the caret would jump while typing.
 */
export function mountNotes(el) {
  let editor = null
  /** id of the note in the editor */
  let shownId = null
  /** content as last saved, so a re-render can tell whether the editor is out of date */
  let savedContent = ''
  /** words the list is narrowed down to; lives and dies with this view */
  let query = ''

  const selectedId = () => route.get().id
  const notes = () =>
    [...data.get().notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const resourceOf = (note) =>
    note && data.get().resources.find((r) => r.id === note.resourceId)
  /** the title, or the first line of the content with its markdown stripped */
  const titleOf = (note) =>
    note.title ||
    note.content
      .split('\n')
      .map((line) => line.replace(/[#>*`~\[\]()!|-]/g, '').trim())
      .find(Boolean) ||
    'Untitled'
  /** notes whose title, content or resource title contains every word of `query` */
  const matching = (list) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return list
    return list.filter((note) => {
      const haystack =
        `${note.title}\n${note.content}\n${resourceOf(note)?.title ?? ''}`.toLowerCase()
      return words.every((w) => haystack.includes(w))
    })
  }

  const save = debounce(() => {
    if (!editor || !shownId) return
    const content = editor.get()
    if (content === savedContent) return
    savedContent = content
    data.updateNote(shownId, { content })
  }, 400)

  const listItem = (note) => {
    const selected = note.id === selectedId()
    return `
      <li class="w-48 shrink-0 md:w-auto md:shrink">
        <button data-action="open" data-id="${note.id}" aria-current="${selected}" class="${LIST_BTN} ${selected ? 'border-accent/40 bg-accent-soft' : 'border-line hover:bg-active'}">
          <span class="block w-full truncate text-[13px] font-medium leading-snug">${esc(titleOf(note))}</span>
          <span class="block w-full truncate text-xs text-muted">${esc(resourceOf(note)?.title ?? '')}</span>
          <span class="font-mono text-[11px] text-muted">${timeAgo(note.updatedAt)}</span>
        </button>
      </li>`
  }

  function renderList() {
    const all = notes()
    const list = matching(all)
    const nav = $('nav', el)
    const empty = $('#notes-empty', el)
    const none = $('#notes-none', el)
    nav.classList.toggle('hidden', !all.length)
    empty.classList.toggle('hidden', Boolean(all.length))
    none.classList.toggle('hidden', Boolean(list.length))
    $('ul', nav).innerHTML = list.map(listItem).join('')
    $('#notes-count', el).textContent = query
      ? `${list.length} of ${all.length} notes`
      : `${all.length} notes`
    // the search box sits outside the list, so typing in it never loses the caret
    const input = $('#notes-search', el)
    if (input && input.value !== query) input.value = query
    $('#notes-clear', el)?.classList.toggle('hidden', !query)
  }

  function renderHeader(note) {
    const head = $('#notes-header', el)
    const r = resourceOf(note)
    head.classList.toggle('hidden', !note)
    if (!note) return
    const focused = document.activeElement === $('[data-role="title"]', head)
    const caret = focused
      ? [$('[data-role="title"]', head).selectionStart, $('[data-role="title"]', head).selectionEnd]
      : null
    head.innerHTML = `
      <input data-role="title" value="${esc(note.title)}" placeholder="Untitled" aria-label="Title" class="min-w-0 flex-1 bg-transparent text-lg font-semibold leading-snug tracking-tight outline-none placeholder:text-muted/50" />
      ${
        r
          ? `<div class="order-last min-w-0 basis-full md:order-none md:basis-auto"><button data-action="resource" data-id="${r.id}" class="btn min-w-0 max-w-full md:max-w-[14rem]" title="Open in Library">${icon('external', 'h-3.5 w-3.5 shrink-0')} <span class="min-w-0 truncate">${esc(r.title)}</span></button></div>`
          : ''
      }
      <button data-action="delete" data-id="${note.id}" class="icon-btn shrink-0" aria-label="Delete note">${icon('trash')}</button>`
    if (focused) {
      const input = $('[data-role="title"]', head)
      input.focus()
      input.setSelectionRange(caret[0], caret[1])
    }
  }

  /** Show `note` in the editor: load it into the existing instance, or create one. */
  async function show(note) {
    const host = $('#note-editor', el)
    host.classList.toggle('hidden', !note)
    const placeholder = $('#notes-placeholder', el)
    placeholder.classList.toggle('hidden', Boolean(note))
    if (!note) {
      // nothing left to edit: do not keep an instance around
      editor?.destroy()
      editor = null
      host.innerHTML = ''
      return
    }
    savedContent = note.content
    if (!editor) {
      host.innerHTML = ''
      const created = await createEditor(host, {
        value: note.content,
        placeholder: 'Write in markdown…',
        onChange: () => save(),
      })
      // another note was selected, or the view was left, while the script was loading
      if (selectedId() !== note.id || !host.isConnected) {
        created.destroy()
        return
      }
      editor = created
      return
    }
    editor.set(note.content)
  }

  function sync() {
    let note = data.get().notes.find((n) => n.id === selectedId()) ?? null
    // nothing selected: show the most recently changed one instead of an empty editor.
    // navigate() runs sync again right away; the rest is up to that run.
    if (!note && !selectedId()) {
      const first = matching(notes())[0]
      if (first) {
        navigate({ view: 'notes', id: first.id }, { replace: true })
        return
      }
    }
    renderList()
    renderHeader(note)
    if (note?.id === shownId) return
    save.cancel()
    shownId = note?.id ?? null
    show(note)
  }

  el.innerHTML = `
    <div class="mb-5">
      <h1 class="text-xl font-semibold tracking-tight">Notes</h1>
      <p class="mt-0.5 font-mono text-xs text-muted"><span id="notes-count">0 notes</span> · markdown</p>
    </div>
    <div id="notes-empty" class="hidden">
      <div class="flex flex-col items-center gap-2 py-16 text-center">
        ${icon('note', 'h-6 w-6 text-muted')}
        <p class="text-sm">No notes yet.</p>
        <p class="max-w-xs text-xs text-muted">Open a resource in the Library and add one under Notes.</p>
      </div>
    </div>
    <div class="grid gap-4 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:gap-6">
      <div class="-mx-4 min-w-0 overflow-hidden md:mx-0 md:sticky md:top-16 md:flex md:max-h-[calc(100vh-5rem)] md:flex-col md:overflow-visible">
        <div class="relative px-4 pb-2 md:px-0">
          ${icon('search', 'pointer-events-none absolute left-7 top-2.5 h-3.5 w-3.5 text-muted md:left-2.5')}
          <input id="notes-search" type="search" autocomplete="off" spellcheck="false" placeholder="Search notes" aria-label="Search notes" class="field h-8 w-full pl-8 pr-7 font-mono text-xs" />
          <button id="notes-clear" data-action="clear-search" class="icon-btn absolute right-7 top-0.5 hidden md:right-2" aria-label="Clear search">${icon('x', 'h-3.5 w-3.5')}</button>
        </div>
        <nav aria-label="Notes" class="overflow-y-auto">
          <ul class="scroll-none flex gap-2 overflow-x-auto px-4 pb-1 md:flex-col md:gap-1 md:overflow-visible md:px-0 md:pb-0"></ul>
        </nav>
        <p id="notes-none" class="hidden px-4 py-6 text-xs text-muted md:px-0">No note matches.</p>
      </div>
      <section class="flex min-w-0 flex-col">
        <div id="notes-header" class="mb-3 flex flex-wrap items-center gap-2 md:flex-nowrap"></div>
        <div id="notes-placeholder" class="hidden py-16 text-center text-sm text-muted">Pick a note on the left.</div>
        <div id="note-editor" class="min-h-[28rem] min-w-0 md:min-h-[calc(100vh-13rem)]"></div>
      </section>
    </div>`

  actions(el, {
    open: (ds) => navigate({ view: 'notes', id: ds.id }),
    resource: (ds) => navigate({ view: 'library', id: ds.id }),
    delete: (ds) => {
      const note = data.get().notes.find((n) => n.id === ds.id)
      if (!note) return
      // decide first: removeNote re-renders the list, and the note is gone from it
      const wasSelected = selectedId() === note.id
      data.removeNote(note.resourceId, note.id)
      toast('Deleted')
      // the url still names a note that no longer exists; drop it so the first one is picked
      if (wasSelected) navigate({ view: 'notes', id: null }, { replace: true })
    },
    'clear-search': () => {
      query = ''
      renderList()
      $('#notes-search', el)?.focus()
    },
  })

  el.addEventListener('input', (e) => {
    if (e.target?.id === 'notes-search') {
      query = e.target.value.trim()
      renderList()
      return
    }
    if (e.target?.dataset?.role !== 'title' || !shownId) return
    data.updateNote(shownId, { title: e.target.value })
  })

  // subscribe before the first sync: it may navigate to select a note, which re-runs sync
  const unsubs = [
    data.subscribe(sync),
    route.subscribe(sync),
  ]
  sync()
  return () => {
    save.cancel()
    unsubs.forEach((f) => f())
    editor?.destroy()
    editor = null
  }
}
