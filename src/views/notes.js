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
 * Every reflection in one place, written in markdown. `#/notes/<id>` selects one.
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
      <li class="shrink-0 md:shrink">
        <button data-action="open" data-id="${note.id}" aria-current="${selected}" class="${LIST_BTN} ${selected ? 'border-accent/40 bg-accent-soft' : 'border-line hover:bg-active'}">
          <span class="line-clamp-1 w-full text-[13px] font-medium leading-snug">${esc(titleOf(note))}</span>
          <span class="line-clamp-1 w-full text-xs text-muted">${esc(resourceOf(note)?.title ?? '')}</span>
          <span class="font-mono text-[11px] text-muted">${timeAgo(note.updatedAt)}</span>
        </button>
      </li>`
  }

  function renderList() {
    const list = notes()
    const nav = $('nav', el)
    const empty = $('#notes-empty', el)
    nav.classList.toggle('hidden', !list.length)
    empty.classList.toggle('hidden', Boolean(list.length))
    $('ul', nav).innerHTML = list.map(listItem).join('')
    $('#notes-count', el).textContent = `${list.length} reflections`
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
          ? `<button data-action="resource" data-id="${r.id}" class="btn max-w-[14rem] shrink-0" title="Open in Library">${icon('external', 'h-3.5 w-3.5')} <span class="truncate">${esc(r.title)}</span></button>`
          : ''
      }
      <button data-action="delete" data-id="${note.id}" class="icon-btn shrink-0" aria-label="Delete reflection">${icon('trash')}</button>`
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
    // nothing selected: show the most recently changed one instead of an empty editor
    if (!note && !selectedId() && notes().length) {
      note = notes()[0]
      navigate({ view: 'notes', id: note.id }, { replace: true })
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
      <p class="mt-0.5 font-mono text-xs text-muted"><span id="notes-count">0 reflections</span> · markdown</p>
    </div>
    <div id="notes-empty" class="hidden">
      <div class="flex flex-col items-center gap-2 py-16 text-center">
        ${icon('note', 'h-6 w-6 text-muted')}
        <p class="text-sm">No reflections yet.</p>
        <p class="max-w-xs text-xs text-muted">Open a resource in the Library and add one under Reflections.</p>
      </div>
    </div>
    <div class="grid gap-4 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:gap-6">
      <nav aria-label="Reflections" class="-mx-4 md:mx-0 md:sticky md:top-16 md:max-h-[calc(100vh-5rem)] md:overflow-y-auto">
        <ul class="flex gap-2 overflow-x-auto pb-1 md:flex-col md:gap-1 md:overflow-visible md:pb-0"></ul>
      </nav>
      <section class="flex min-w-0 flex-col">
        <div id="notes-header" class="mb-3 flex flex-wrap items-center gap-2"></div>
        <div id="notes-placeholder" class="hidden py-16 text-center text-sm text-muted">Pick a reflection on the left.</div>
        <div id="note-editor" class="min-h-[28rem] md:min-h-[calc(100vh-13rem)]"></div>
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
  })

  el.addEventListener('input', (e) => {
    if (e.target?.dataset?.role !== 'title' || !shownId) return
    data.updateNote(shownId, { title: e.target.value })
  })

  sync()
  const unsubs = [
    data.subscribe(sync),
    route.subscribe(sync),
  ]
  return () => {
    save.cancel()
    unsubs.forEach((f) => f())
    editor?.destroy()
    editor = null
  }
}
