import { data } from '../store/store.js'
import { navigate, route } from '../lib/router.js'
import { $, actions, esc } from '../lib/dom.js'
import { patchUI, ui } from '../store/ui.js'
import { icon } from '../lib/icons.js'
import { toast } from '../lib/toast.js'
import { copyText } from '../lib/clipboard.js'
import { crumbOf } from '../lib/url.js'
import { dateLong, formatDuration, timeAgo } from '../lib/util.js'
import {
  areLinked,
  firstTagOf,
  linkedOf,
  notesOf,
  suggestLinks,
  tagTypesInOrder,
  tagsOf,
} from '../store/select.js'
import { STATUSES } from '../data/schema.js'
import { overlayBadge, STATUS_COLOR, statusIcon } from '../components/meta.js'
import { coverHTML } from '../components/cover.js'
import { tagText } from '../components/card.js'

/** icon button as plain classes, so responsive display variants work on it */
const IB =
  'inline-flex items-center justify-center rounded-md transition-colors hover:bg-active w-[30px] h-[30px] opacity-60 hover:opacity-100'
const STATUS_ON = {
  unread: 'bg-active text-fg',
  in_progress: 'bg-accent-soft text-accent',
  completed: 'bg-pass-soft text-pass',
  archived: 'bg-active text-muted',
}
const LABEL = { in_progress: 'Doing' }

/** Right-hand panel on desktop, full screen sheet on phones. Lives in the url (route.id). */
export function mountDrawer(root) {
  root.innerHTML = `
    <div id="drawer-backdrop" class="fixed inset-0 z-40 hidden bg-black/60 transition-opacity duration-200 md:bg-transparent"></div>
    <aside id="drawer" class="fixed inset-y-0 right-0 z-50 hidden w-full translate-x-full flex flex-col border-l border-line bg-bg pt-[env(safe-area-inset-top)] transition-transform duration-200 ease-out md:w-[26rem]" aria-label="Resource">
      <div id="drawer-content" class="flex min-h-0 flex-1 flex-col"></div>
    </aside>`

  const backdrop = root.querySelector('#drawer-backdrop')
  const panel = root.querySelector('#drawer')
  const content = root.querySelector('#drawer-content')
  const mq = window.matchMedia('(min-width: 768px)')

  let shownId = null
  let openedAt = 0
  /** current text of the "link a resource" search */
  let linkQuery = ''
  const hasResource = (id) =>
    Boolean(id && data.get().resources.some((x) => x.id === id))
  const r = () => data.get().resources.find((x) => x.id === shownId)
  const close = () => {
    const { subId } = route.get()
    if (hasResource(subId)) navigate({ subId: null })
    else navigate({ id: null })
  }

  const statusHTML = (res) => `
    <div class="flex items-center gap-0.5 rounded-md border border-line p-0.5" role="radiogroup" aria-label="Status">
      ${STATUSES.map((s) => {
        const active = res.status === s
        return `<button role="radio" aria-checked="${active}" data-action="status" data-status="${s}" class="flex h-7 flex-1 items-center justify-center gap-1.5 rounded px-1 text-xs transition-colors${active ? ` ${STATUS_ON[s]}` : ' text-muted hover:bg-active'}">
          ${statusIcon(s, 'h-3.5 w-3.5')}
          <span class="hidden sm:inline">${LABEL[s] ?? s[0].toUpperCase() + s.slice(1)}</span>
        </button>`
      }).join('')}
    </div>`

  const metaPair = (label, value) =>
    `<span class="whitespace-nowrap"><span class="text-muted/60">${label}</span> <span class="tnum text-fg/80">${value}</span></span>`

  const coverCornerBadge = (d, res) => {
    const isVideo = firstTagOf(d, res.id, 'format')?.name === 'Video'
    const duration = formatDuration(res.durationSeconds)
    if (!isVideo && !duration) return ''
    return `<span class="absolute left-1.5 top-1.5">${overlayBadge(`${isVideo ? icon('play', 'h-3 w-3') : ''}${duration ? `<span class="tnum">${duration}</span>` : ''}`)}</span>`
  }

  const bodyHTML = (d, res) => `
    <div class="flex h-11 shrink-0 items-center gap-1 border-b border-line px-2">
      <button class="${IB} md:hidden" data-action="close" aria-label="Back">${icon('arrowLeft')}</button>
      <span class="min-w-0 flex-1 truncate px-1 font-mono text-xs text-muted">${esc(crumbOf(res.url))}</span>
      <a class="${IB}" href="${esc(res.url)}" target="_blank" rel="noopener" aria-label="Open in new tab">${icon('external')}</a>
      <button class="${IB} hidden md:inline-flex" data-action="close" aria-label="Close">${icon('x')}</button>
    </div>
    <div id="drawer-body" class="scroll-thin flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 md:p-5">
      <div>
        <a href="${esc(res.url)}" target="_blank" rel="noopener" class="group relative block aspect-video overflow-hidden rounded-md border border-line bg-active transition-colors hover:border-fg/30">
          ${coverHTML(d, res, { iconSize: 'h-8 w-8' })}
          ${coverCornerBadge(d, res)}
        </a>
      </div>
      <div>
        <div class="flex items-start gap-2">
          <h2 data-role="title" class="min-w-0 flex-1 text-lg font-semibold leading-snug tracking-tight">${esc(res.title)}</h2>
          <button class="${IB} -mt-1 shrink-0" data-action="edit-title" aria-label="Edit title">${icon('pencil')}</button>
        </div>
        <div class="mt-1.5 flex flex-col gap-0.5 font-mono text-xs">
          <div class="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
            ${metaPair('saved', dateLong(res.createdAt))}
            ${metaPair('updated', timeAgo(res.updatedAt))}
          </div>
          ${res.publishedAt ? `<div>${metaPair('published', dateLong(res.publishedAt))}</div>` : ''}
        </div>
      </div>
      ${statusHTML(res)}
      <div class="flex items-center gap-1">
        <span class="min-w-0 flex-1 truncate rounded-md border border-line px-2 py-1.5 font-mono text-xs text-muted" title="${esc(res.url)}">${esc(res.url)}</span>
        <button class="${IB}" data-action="copy" aria-label="Copy url">${icon('copy')}</button>
      </div>
      ${section('Tags', tagsOf(d, res.id).length, tagsHTML(d, res))}
      ${section('Links', linkedOf(d, res.id).length, linksHTML(d, res), `<button data-action="view-graph" class="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] normal-case tracking-normal text-muted transition-colors hover:bg-active hover:text-accent" title="View local graph" aria-label="View local graph">${icon('graph', 'h-3.5 w-3.5')}<span>Graph</span></button>`)}
      ${section('Notes', notesOf(d, res.id).length, notesHTML(d, res))}
      <footer class="mt-auto flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
        <span class="font-mono">${esc(res.id)}</span>
        <button data-action="delete" class="text-fail opacity-70 transition-opacity hover:opacity-100">Delete</button>
      </footer>
    </div>`

  /** mono label + count, like the panel headers of the Vitest UI */
  const section = (label, count, body, extra = '') => `
    <section class="border-t border-line pt-4">
      <h3 class="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted">${label}${count ? ` <span class="tnum opacity-60">${count}</span>` : ''}${extra}</h3>
      ${body}
    </section>`

  const thumb = (d, x, cls, attrs = '') => `
    <span class="relative block shrink-0 overflow-hidden rounded border border-line bg-active ${cls}" ${attrs}>
      <span class="absolute inset-0${x.status === 'archived' ? ' opacity-50 grayscale' : ''}">${coverHTML(d, x, { thumb: true, iconSize: 'h-3.5 w-3.5' })}</span>
    </span>`

  const OPEN = `data-action="open" data-id`

  const linkRow = (d, x) => `
    <li class="group/row flex items-center gap-2 rounded-md border border-line p-1.5 transition-colors hover:bg-active">
      ${thumb(d, x, 'aspect-video w-14 cursor-pointer', `${OPEN}="${x.id}"`)}
      <div class="min-w-0 flex-1">
        <button data-action="open" data-id="${x.id}" class="block w-full truncate text-left text-[13px] transition-colors hover:text-accent">${esc(x.title)}</button>
        <p class="font-mono text-[11px] text-muted">linked</p>
      </div>
      ${statusIcon(x.status, `h-3.5 w-3.5 shrink-0 ${STATUS_COLOR[x.status]}`)}
      <button data-action="unlink" data-id="${x.id}" class="shrink-0 opacity-30 transition-opacity hover:opacity-100 group-hover/row:opacity-70" aria-label="Unlink">${icon('x', 'h-3.5 w-3.5')}</button>
    </li>`

  const suggestRow = (d, x, shared) => `
    <li class="group/row flex items-center gap-2 rounded-md border border-dashed border-line p-1.5 transition-colors hover:bg-active">
      ${thumb(d, x, 'aspect-video w-14 cursor-pointer', `${OPEN}="${x.id}"`)}
      <div class="min-w-0 flex-1">
        <button data-action="open" data-id="${x.id}" class="block w-full truncate text-left text-[13px] transition-colors hover:text-accent">${esc(x.title)}</button>
        <p class="truncate font-mono text-[11px] text-muted">${shared.map(tagText).join(' ')}</p>
      </div>
      <button data-action="link" data-id="${x.id}" class="${IB} shrink-0" aria-label="Link">${icon('plus')}</button>
    </li>`

  const resultRow = (d, x) => `
    <button data-action="link" data-id="${x.id}" class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-active">
      ${thumb(d, x, 'aspect-video w-12')}
      <span class="min-w-0 flex-1 truncate text-[13px]">${esc(x.title)}</span>
      ${icon('plus', 'h-3.5 w-3.5 shrink-0 text-muted')}
    </button>`

  /** resources matching the link search, minus self and already linked ones */
  const linkResults = (d, res) => {
    const q = linkQuery.trim().toLowerCase()
    if (!q) return ''
    const hits = d.resources
      .filter(
        (x) =>
          x.id !== res.id &&
          (x.title.toLowerCase().includes(q) ||
            tagsOf(d, x.id).some((t) => t.name.toLowerCase().includes(q))),
      )
      .slice(0, 6)
    return hits.length
      ? `<div class="mt-1 rounded-md border border-line py-1 animate-fade-in">${hits.map((x) => resultRow(d, x)).join('')}</div>`
      : `<p class="mt-1 px-2 font-mono text-[11px] text-muted">No match.</p>`
  }

  const linksHTML = (d, res) => {
    const linked = linkedOf(d, res.id)
    const suggestions = suggestLinks(d, res.id)
    return `
      ${
        linked.length
          ? `<ul class="flex flex-col gap-1">${linked.map(({ resource: x }) => linkRow(d, x)).join('')}</ul>`
          : `<p class="text-xs text-muted">Not linked yet. Part 2 to part 1, a video to its repo…</p>`
      }
      ${
        !linkQuery && suggestions.length
          ? `<p class="mb-1 mt-3 font-mono text-[11px] text-muted opacity-70">suggested by shared tags</p>
             <ul class="flex flex-col gap-1">${suggestions.map(({ resource: x, shared }) => suggestRow(d, x, shared)).join('')}</ul>`
          : ''
      }
      <input data-keep="link" value="${esc(linkQuery)}" placeholder="Link a resource…" autocomplete="off" spellcheck="false" aria-label="Link a resource" class="field mt-3 h-8 w-full font-mono text-xs" />
      <div id="link-results">${linkResults(d, res)}</div>`
  }

  const tagsHTML = (d, res) => {
    const tags = tagsOf(d, res.id)
    // the user's tag types (`tag_types_table`) in display order; the built-ins while there are none
    const groups = tagTypesInOrder(d).map((tt) => tt.id)
    return `
      <div class="flex flex-wrap items-center gap-1.5">
        ${groups.map((type) =>
          tags
            .filter((t) => t.tagTypeId === type)
            .map(
              (
                t,
              ) => `<span class="pill group/chip${type === 'people' ? ' text-fg/80' : ''}">
                ${esc(tagText(t, d.tagTypes))}
                <button data-action="remove-tag" data-tag="${t.id}" class="opacity-40 transition-opacity hover:opacity-100 group-hover/chip:opacity-70" aria-label="Remove ${esc(t.name)}">${icon('x', 'h-3 w-3')}</button>
              </span>`,
            )
            .join(''),
        ).join('')}
        <input data-keep="tag" list="tag-suggestions" placeholder="+ tag" autocomplete="off" spellcheck="false" aria-label="Add tag" class="h-6 w-20 bg-transparent font-mono text-xs outline-none placeholder:text-muted/50" />
      </div>
      <datalist id="tag-suggestions">${d.tags.map((t) => `<option value="${esc(tagText(t, d.tagTypes))}"></option>`).join('')}</datalist>
      <p class="mt-2 font-mono text-[11px] text-muted opacity-70">@people&nbsp;&nbsp;#topic&nbsp;&nbsp;:source&nbsp;&nbsp;.format</p>`
  }

  /** Plain-text snippet of markdown content for compact previews in the drawer. */
  const notePreview = (md) =>
    String(md ?? '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(
        /^[\t ]*(?:#{1,6}\s+|>+\s*|[-*+]\s+\[[ xX]\]\s*|[-*+]\s+|\d+\.\s+|---+\s*$)/gm,
        '',
      )
      .replace(/^[\t ]*\|?(?:[\t ]*:?-{3,}:?[\t ]*\|)+[\t ]*:?-{3,}:?[\t ]*\|?[\t ]*$/gm, '')
      .replace(/[*_~`|]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()

  const notesHTML = (d, res) => {
    const notes = notesOf(d, res.id)
    return `
    ${
      notes.length
        ? `<ul class="flex flex-col gap-2">${notes
            .map((n) => {
              const preview = notePreview(n.content)
              return `
          <li class="group/note rounded-md border border-line bg-soft p-3 transition-colors hover:bg-active">
            <div class="flex items-center gap-2">
              <button data-action="edit-note" data-note="${n.id}" class="min-w-0 flex-1 truncate text-left text-[13px] font-medium leading-snug transition-colors hover:text-accent">${esc(n.title || 'Untitled')}</button>
              <span class="shrink-0 font-mono text-[11px] text-muted">${timeAgo(n.createdAt)}</span>
              <button data-action="edit-note" data-note="${n.id}" class="shrink-0 opacity-30 transition-opacity hover:opacity-100 group-hover/note:opacity-70" aria-label="Edit in Notes">${icon('pencil', 'h-3.5 w-3.5')}</button>
              <button data-action="remove-note" data-note="${n.id}" class="shrink-0 opacity-30 transition-opacity hover:opacity-100 group-hover/note:opacity-70" aria-label="Delete note">${icon('x', 'h-3.5 w-3.5')}</button>
            </div>
            ${preview ? `<p class="mt-1 line-clamp-2 text-[13px] leading-relaxed text-fg/80">${esc(preview)}</p>` : ''}
          </li>`
            })
            .join('')}</ul>`
        : `<p class="text-xs text-muted">No notes yet. One line is enough.</p>`
    }
    <form data-form="note" class="mt-3 flex flex-col gap-1.5">
      <input data-keep="note-title" placeholder="Title (optional)" autocomplete="off" aria-label="Note title" class="field h-8 w-full text-[13px]" />
      <textarea data-keep="note-content" rows="2" placeholder="What did you take away?" aria-label="Note" class="w-full resize-y rounded-md border border-line bg-transparent px-2 py-1.5 text-[13px] outline-none transition-colors placeholder:text-muted/50 focus:border-accent focus:ring-2 focus:ring-accent-soft"></textarea>
      <div class="flex items-center justify-between">
        <span class="font-mono text-[11px] text-muted opacity-70">⌘↵ to add</span>
        <button type="submit" class="btn">${icon('note')} Add note</button>
      </div>
    </form>`
  }

  /** Full re-render that keeps whatever the user was typing. */
  function render() {
    const res = r()
    if (!res) {
      close()
      return
    }
    const active = document.activeElement
    const keep = {}
    content
      .querySelectorAll('[data-keep]')
      .forEach((i) => (keep[i.dataset.keep] = i.value))
    const focused = active?.dataset?.keep
    const range =
      active && focused ? [active.selectionStart, active.selectionEnd] : null
    content.innerHTML = bodyHTML(data.get(), res)
    for (const [k, v] of Object.entries(keep)) {
      const input = content.querySelector(`[data-keep="${k}"]`)
      if (input) input.value = v
    }
    if (focused) {
      const input = content.querySelector(`[data-keep="${focused}"]`)
      input?.focus()
      if (input && range) input.setSelectionRange(...range)
    }
    wire(res)
  }

  function wire(res) {
    // typed values are restored across re-renders via data-keep,
    // so clear an input before the mutation that triggers the re-render
    $('[data-keep="tag"]', content)?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      const input = e.currentTarget
      if (!input.value.trim()) return
      const value = input.value
      input.value = ''
      data.addTag(res.id, value)
      $('[data-keep="tag"]', content)?.focus()
    })
    $('form[data-form="note"]', content)?.addEventListener('submit', (e) => {
      e.preventDefault()
      const title = $('[data-keep="note-title"]', content)
      const body = $('[data-keep="note-content"]', content)
      if (!body.value.trim()) return
      const note = { title: title.value, content: body.value }
      title.value = ''
      body.value = ''
      data.addNote(res.id, note)
      $('[data-keep="note-content"]', content)?.focus()
    })
    $('[data-keep="note-content"]', content)?.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault()
          $('form[data-form="note"]', content)?.requestSubmit()
        }
      },
    )
    $('[data-keep="link"]', content)?.addEventListener('input', (e) => {
      linkQuery = e.currentTarget.value
      $('#link-results', content).innerHTML = linkResults(data.get(), res)
    })
  }

  function editTitle(res) {
    const h = $('[data-role="title"]', content)
    if (!h) return
    h.outerHTML = `<input data-role="title-input" value="${esc(res.title)}" aria-label="Title" class="min-w-0 flex-1 rounded-md border border-accent bg-transparent px-2 py-0.5 text-lg font-semibold leading-snug tracking-tight outline-none ring-2 ring-accent-soft" />`
    const input = $('[data-role="title-input"]', content)
    let done = false
    const save = () => {
      if (done) return
      done = true
      const v = input.value.trim()
      if (v && v !== res.title) data.updateResource(res.id, { title: v })
      else render()
    }
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save()
      if (e.key === 'Escape') {
        done = true
        render()
      }
    })
    input.addEventListener('blur', save)
  }

  actions(content, {
    close,
    'edit-title': () => editTitle(r()),
    status: (ds) => data.setStatus(r().id, ds.status),
    copy: async () =>
      toast((await copyText(r().url)) ? 'Url copied' : 'Could not copy'),
    'remove-tag': (ds) => data.removeTag(r().id, ds.tag),
    'remove-note': (ds) => data.removeNote(r().id, ds.note),
    // the drawer is for quick one-liners; the markdown editor lives on the notes page
    'edit-note': (ds) => navigate({ view: 'notes', id: ds.note, subId: null }),
    open: (ds) => {
      const { subId } = route.get()
      if (hasResource(subId)) navigate({ subId: ds.id })
      else navigate({ id: ds.id })
    },
    'view-graph': () => {
      patchUI({ focusId: r().id, status: 'all', tagIds: [], q: '' })
      navigate({ view: 'graph', id: null })
    },
    link: (ds, btn) => {
      if (btn.closest('#link-results')) {
        const input = $('[data-keep="link"]', content)
        if (input) input.value = ''
        linkQuery = ''
      }
      data.addRelation(r().id, ds.id)
      toast('Linked', 'pass')
    },
    unlink: (ds) => data.removeRelation(r().id, ds.id),
    delete: (_, btn) => {
      if (content.dataset.confirm === '1') {
        data.deleteResource(r().id)
        close()
        toast('Deleted')
      } else {
        content.dataset.confirm = '1'
        btn.textContent = 'Really delete?'
        btn.classList.remove('opacity-70')
        setTimeout(() => {
          if (content.dataset.confirm === '1') {
            delete content.dataset.confirm
            render()
          }
        }, 3000)
      }
    },
  })

  function sync() {
    // Open whenever `subId` (e.g. `#/notes/<noteId>/<resourceId>`) or `id` names a resource.
    const { id, subId } = route.get()
    const resourceId = hasResource(subId) ? subId : hasResource(id) ? id : null
    if (resourceId) {
      const opening = !shownId
      const switching = shownId && shownId !== resourceId
      shownId = resourceId
      if (switching) linkQuery = ''
      render()
      if (opening) {
        openedAt = performance.now()
        backdrop.classList.remove('hidden')
        panel.classList.remove('hidden')
        void panel.offsetWidth // commit the translated state before animating in
        panel.classList.remove('translate-x-full')
        backdrop.classList.remove('opacity-0')
        document.body.style.overflow = mq.matches ? '' : 'hidden'
      }
      if (switching) $('#drawer-body', content)?.scrollTo(0, 0)
    } else if (shownId) {
      shownId = null
      linkQuery = ''
      panel.classList.add('translate-x-full')
      backdrop.classList.add('opacity-0')
      document.body.style.overflow = ''
      setTimeout(() => {
        if (shownId) return
        panel.classList.add('hidden')
        backdrop.classList.add('hidden')
      }, 220)
    }
  }

  backdrop.addEventListener('click', () => {
    // Ignore the synthetic click emitted right after a touch pointerup that opened the drawer.
    if (performance.now() - openedAt < 350) return
    close()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && shownId && !ui.get().dialog) close()
  })
  mq.addEventListener('change', () => {
    document.body.style.overflow = shownId && !mq.matches ? 'hidden' : ''
  })

  data.subscribe(() => {
    if (shownId) render()
  })
  route.subscribe(sync)
  sync()
}
