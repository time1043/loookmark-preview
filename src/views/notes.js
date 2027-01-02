import { data } from '../store/store.js'
import { navigate, route } from '../lib/router.js'
import { $, actions, esc } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { debounce, timeAgo } from '../lib/util.js'
import { toast } from '../lib/toast.js'
import { createEditor } from '../lib/md-editor.js'

/**
 * Every note in one place, written in markdown. `#/notes/<id>` selects one.
 *
 * The list and the editor live in separate nodes: the list is re-rendered on every data
 * change, the editor only when another note is selected. Saving a note must not touch the
 * editor, or the caret would jump while typing.
 */
export function mountNotes(el) {
  const mq = window.matchMedia('(min-width: 768px)')
  let editor = null
  /** id of the note in the editor */
  let shownId = null
  /** content as last saved, so a re-render can tell whether the editor is out of date */
  let savedContent = ''
  /** whether the view has rendered at least once (for direct `#/notes/<resourceId>` loads) */
  let rendered = false
  /** words the list is narrowed down to; lives and dies with this view */
  let query = ''

  const selectedId = () => route.get().id
  const notes = () =>
    [...data.get().notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const resourceOf = (note) =>
    note && data.get().resources.find((r) => r.id === note.resourceId)
  /** Plain-text snippet of markdown content for compact previews in the mobile list. */
  const notePreview = (md) =>
    String(md ?? '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(
        /^[\t ]*(?:#{1,6}\s+|>+\s*|[-*+]\s+\[[ xX]\]\s*|[-*+]\s+|\d+\.\s+|---+\s*$)/gm,
        '',
      )
      .replace(
        /^[\t ]*\|?(?:[\t ]*:?-{3,}:?[\t ]*\|)+[\t ]*:?-{3,}:?[\t ]*\|?[\t ]*$/gm,
        '',
      )
      .replace(/[*_~`|]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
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
    const r = resourceOf(note)
    const preview = notePreview(note.content)
    return `
      <li class="group/item relative flex flex-col gap-1 rounded-md border px-3 py-2.5 transition-colors ${selected ? 'border-accent/40 bg-accent-soft' : 'border-line hover:bg-active'}">
        <button data-action="open" data-id="${note.id}" aria-current="${selected}" aria-label="${esc(titleOf(note))}" class="absolute inset-0 rounded-md"></button>
        <div class="pointer-events-none flex items-baseline gap-2">
          <span class="min-w-0 flex-1 truncate text-[13px] font-medium leading-snug">${esc(titleOf(note))}</span>
          <span class="shrink-0 font-mono text-[11px] text-muted">${timeAgo(note.updatedAt)}</span>
        </div>
        ${preview ? `<p class="pointer-events-none line-clamp-2 text-xs leading-relaxed text-fg/70 md:hidden">${esc(preview)}</p>` : ''}
        ${
          r
            ? `<div class="mt-0.5 flex min-w-0"><button data-action="resource" data-id="${r.id}" title="Open resource in Library" class="relative z-10 inline-flex min-w-0 max-w-full items-center gap-1 text-left text-xs text-muted transition-colors hover:text-accent">${icon('external', 'h-3 w-3 shrink-0')}<span class="min-w-0 truncate">${esc(r.title)}</span></button></div>`
            : ''
        }
      </li>`
  }

  function renderList() {
    const all = notes()
    const list = matching(all)
    const nav = $('nav', el)
    const none = $('#notes-none', el)
    const listEmpty = $('#notes-list-empty', el)
    const placeholder = $('#notes-placeholder', el)
    const hasNotes = all.length > 0
    nav.classList.toggle('hidden', !hasNotes)
    listEmpty?.classList.toggle('hidden', hasNotes)
    none.classList.toggle('hidden', !hasNotes || Boolean(list.length))
    if (placeholder) {
      placeholder.innerHTML = hasNotes
        ? `<p class="text-sm text-muted">Pick a note on the left.</p>`
        : `<div class="flex flex-col items-center gap-2 text-center">
            ${icon('note', 'h-6 w-6 text-muted')}
            <p class="text-sm text-fg">No notes yet.</p>
            <p class="max-w-xs text-xs text-muted">Open a resource in the Library and add one under Notes.</p>
          </div>`
    }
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
      <button data-action="back" class="icon-btn -ml-1.5 shrink-0 md:hidden" aria-label="Back to notes">${icon('arrowLeft')}</button>
      <input data-role="title" value="${esc(note.title)}" placeholder="Untitled" aria-label="Title" class="min-w-0 flex-1 bg-transparent text-lg font-semibold leading-snug tracking-tight outline-none placeholder:text-muted/50" />
      ${
        r
          ? `<div class="order-last min-w-0 basis-full md:order-none md:basis-auto"><button data-action="resource" data-id="${r.id}" class="btn min-w-0 max-w-full md:max-w-[14rem]" title="Open resource">${icon('external', 'h-3.5 w-3.5 shrink-0')} <span class="min-w-0 truncate">${esc(r.title)}</span></button></div>`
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
    const id = selectedId()
    const isResource = Boolean(
      id && data.get().resources.some((r) => r.id === id),
    )
    if (isResource) {
      // `#/notes/<resourceId>` opens the resource drawer over Notes.
      // Render the list on a direct load; otherwise keep the current view behind it.
      if (!rendered) {
        rendered = true
        $('#notes-page-header', el)?.classList.remove('hidden')
        $('#notes-list-col', el)?.classList.remove('hidden')
        const editorCol = $('#notes-editor-col', el)
        editorCol?.classList.add('hidden')
        editorCol?.classList.add('md:flex')
        renderList()
        renderHeader(null)
        show(null)
      }
      return
    }
    let note = data.get().notes.find((n) => n.id === id) ?? null
    // On desktop, auto-select the most recently changed note instead of showing an empty editor.
    // On mobile, `#/notes` is the list page and `#/notes/<id>` is the editor page.
    if (mq.matches && !note && !id) {
      const first = matching(notes())[0]
      if (first) {
        navigate({ view: 'notes', id: first.id }, { replace: true })
        return
      }
    }
    // Two-level layout on mobile: show either the list or the editor; both side-by-side on desktop.
    const inDetail = Boolean(note)
    $('#notes-page-header', el)?.classList.toggle('hidden', inDetail)
    $('#notes-page-header', el)?.classList.toggle('md:block', inDetail)
    const listCol = $('#notes-list-col', el)
    const editorCol = $('#notes-editor-col', el)
    listCol?.classList.toggle('hidden', inDetail)
    listCol?.classList.toggle('md:flex', inDetail)
    editorCol?.classList.toggle('hidden', !inDetail)
    editorCol?.classList.toggle('md:flex', !inDetail)

    rendered = true
    renderList()
    renderHeader(note)
    if (note?.id === shownId) return
    save.cancel()
    shownId = note?.id ?? null
    show(note)
  }

  el.innerHTML = `
    <div id="notes-page-header" class="mb-5">
      <h1 class="text-xl font-semibold tracking-tight">Notes</h1>
      <p class="mt-0.5 font-mono text-xs text-muted"><span id="notes-count">0 notes</span> · markdown</p>
    </div>
    <div class="grid gap-4 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:gap-6">
      <div id="notes-list-col" class="min-w-0 md:sticky md:top-16 md:flex md:max-h-[calc(100vh-5rem)] md:flex-col">
        <div class="relative pb-3 md:pb-2">
          ${icon('search', 'pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted')}
          <input id="notes-search" type="text" autocomplete="off" spellcheck="false" placeholder="Search notes" aria-label="Search notes" class="field h-8 w-full pl-8 pr-7 font-mono text-xs" />
          <button id="notes-clear" data-action="clear-search" class="icon-btn absolute right-2 top-0.5 hidden" aria-label="Clear search">${icon('x', 'h-3.5 w-3.5')}</button>
        </div>
        <nav aria-label="Notes" class="overflow-y-auto">
          <ul class="flex flex-col gap-2 md:gap-1"></ul>
        </nav>
        <div id="notes-list-empty" class="hidden py-6 text-xs text-muted">
          <p>No notes yet.</p>
          <p class="mt-1 opacity-80 md:hidden">Open a resource in the Library and add one under Notes.</p>
        </div>
        <p id="notes-none" class="hidden py-6 text-xs text-muted">No note matches.</p>
      </div>
      <section id="notes-editor-col" class="flex min-w-0 flex-col">
        <div id="notes-header" class="mb-3 flex flex-wrap items-center gap-2 md:flex-nowrap"></div>
        <div id="notes-placeholder" class="hidden py-16 text-center text-sm text-muted"></div>
        <div id="note-editor" class="min-h-[calc(100dvh-13rem)] min-w-0 md:min-h-[calc(100vh-13rem)]"></div>
      </section>
    </div>`

  actions(el, {
    open: (ds) => navigate({ view: 'notes', id: ds.id }),
    back: () => navigate({ view: 'notes', id: null }),
    resource: (ds) => {
      const { id } = route.get()
      const inNote = Boolean(id && data.get().notes.some((n) => n.id === id))
      if (inNote) navigate({ view: 'notes', id, subId: ds.id })
      else navigate({ view: 'notes', id: ds.id, subId: null })
    },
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

  el.addEventListener('keydown', (e) => {
    if (e.target?.id !== 'notes-search' || e.key !== 'Escape') return
    e.stopPropagation()
    // First Esc clears the box; a second Esc on an empty box blurs it.
    if (e.target.value) {
      e.target.value = ''
      query = ''
      renderList()
    } else {
      e.target.blur()
    }
  })

  const onMqChange = () => sync()
  mq.addEventListener('change', onMqChange)

  // subscribe before the first sync: it may navigate to select a note, which re-runs sync
  const unsubs = [
    data.subscribe(sync),
    route.subscribe(sync),
  ]
  sync()
  return () => {
    save.cancel()
    mq.removeEventListener('change', onMqChange)
    unsubs.forEach((f) => f())
    editor?.destroy()
    editor = null
  }
}
