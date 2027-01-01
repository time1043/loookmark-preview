import { data } from '../store/store.js'
import { patchUI, ui } from '../store/ui.js'
import { navigate } from '../lib/router.js'
import { icon } from '../lib/icons.js'
import { $, actions, esc } from '../lib/dom.js'
import { toast } from '../lib/toast.js'
import { normalizeUrl } from '../lib/url.js'
import { guessTags, parseTagInput } from '../data/tags.js'
import { tagPrefix, tagText } from '../components/card.js'

export const openQuickSave = () => patchUI({ dialog: 'save' })

/** 场景 2: save a link in a few seconds without leaving the page. Bottom sheet on phones. */
export function mountQuickSave(root) {
  root.insertAdjacentHTML(
    'beforeend',
    `
    <div id="qs-backdrop" class="fixed inset-0 z-[60] hidden bg-black/30 backdrop-blur-[2px] transition-opacity duration-200 dark:bg-black/60"></div>
    <div id="qs" class="fixed inset-0 z-[61] hidden items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Save a link">
      <form id="qs-form" class="animate-rise w-full max-w-md rounded-t-2xl border border-line bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-4">
        <div class="mb-3 flex items-center justify-between">
          <h2 class="text-sm font-semibold">Save a link</h2>
          <button type="button" class="icon-btn" data-action="close" aria-label="Close">${icon('x')}</button>
        </div>
        <label class="block">
          <span class="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">Url</span>
          <input id="qs-url" class="field h-9 w-full font-mono text-xs" placeholder="https://" autocomplete="off" spellcheck="false" />
        </label>
        <p id="qs-hint" class="mt-1 min-h-4 font-mono text-[11px] text-muted"></p>
        <label class="mt-2 block">
          <span class="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">Title</span>
          <input id="qs-title" class="field h-9 w-full text-[13px]" placeholder="Leave empty, the clipper fills it in" autocomplete="off" />
        </label>
        <label class="mt-3 block">
          <span class="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">Tags</span>
          <input id="qs-tags" class="field h-9 w-full font-mono text-xs" placeholder="@people #topic :source .format" autocomplete="off" spellcheck="false" />
        </label>
        <div id="qs-preview" class="mt-1.5 flex min-h-5 flex-wrap gap-1"></div>
        <p class="font-mono text-[11px] text-muted opacity-70">@people&nbsp;&nbsp;#topic&nbsp;&nbsp;:source&nbsp;&nbsp;.format</p>
        <div class="mt-4 flex items-center justify-end gap-2">
          <span class="mr-auto hidden font-mono text-[11px] text-muted sm:inline"><kbd class="kbd">↵</kbd> save</span>
          <button type="button" class="btn" data-action="close">Cancel</button>
          <button type="submit" class="btn border-accent/40 text-accent hover:bg-accent-soft">Save</button>
        </div>
      </form>
    </div>`,
  )

  const backdrop = $('#qs-backdrop', root)
  const panel = $('#qs', root)
  const form = $('#qs-form', root)
  const url = $('#qs-url', root)
  const title = $('#qs-title', root)
  const tags = $('#qs-tags', root)
  const hint = $('#qs-hint', root)
  const preview = $('#qs-preview', root)
  let autoTags = ''

  const chip = (t) =>
    `<span class="badge text-muted">${esc(tagText(t, data.get().tagTypes))}</span>`

  function sync() {
    const open = ui.get().dialog === 'save'
    panel.classList.toggle('hidden', !open)
    panel.classList.toggle('flex', open)
    backdrop.classList.toggle('hidden', !open)
    if (open) {
      url.value = title.value = tags.value = ''
      autoTags = ''
      hint.textContent = ''
      preview.innerHTML = ''
      document.body.style.overflow = 'hidden'
      setTimeout(() => url.focus(), 30)
    } else {
      document.body.style.overflow = ''
    }
  }

  function onUrl() {
    const normalized = normalizeUrl(url.value)
    const dup =
      normalized && data.get().resources.find((r) => r.url === normalized)
    if (dup) {
      hint.innerHTML = `<button type="button" data-action="existing" class="text-fail underline decoration-fail/40 underline-offset-2">Already saved</button><span> · ${esc(dup.title)}</span>`
      url.closest('label').classList.add('text-fail')
    } else {
      hint.textContent = ''
      url.closest('label').classList.remove('text-fail')
    }
    const d = data.get()
    const guessed = normalized
      ? guessTags(normalized, d.tagUrlRules, d.tags)
      : []
    // typed back with their prefix, so each guess keeps its type
    const next = guessed
      .map(
        (t) => `${tagPrefix(t.tagTypeId, d.tagTypes)}${t.name.toLowerCase()}`,
      )
      .join(' ')
    if (tags.value.trim() === autoTags.trim()) {
      tags.value = next
      autoTags = next
    }
    onTags()
  }

  function onTags() {
    preview.innerHTML = parseTagInput(tags.value, data.get().tagTypes)
      .map(chip)
      .join('')
  }

  url.addEventListener('input', onUrl)
  tags.addEventListener('input', onTags)

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    try {
      const resource = data.addResource({
        url: url.value,
        title: title.value,
        tags: tags.value,
        coverUrl: coverFor(normalizeUrl(url.value)),
      })
      patchUI({ dialog: null, status: 'all', tagIds: [], q: '' })
      navigate({ view: 'library', id: null })
      toast('Saved', 'pass')
      setTimeout(() => navigate({ id: resource.id }), 250)
    } catch (err) {
      hint.innerHTML = `<button type="button" data-action="existing" class="text-fail underline decoration-fail/40 underline-offset-2">Already saved</button><span> · ${esc(err.resource?.title ?? '')}</span>`
      url.focus()
    }
  })

  actions(panel, {
    close: () => patchUI({ dialog: null }),
    existing: () => {
      const dup = data
        .get()
        .resources.find((r) => r.url === normalizeUrl(url.value))
      patchUI({ dialog: null })
      if (dup) navigate({ id: dup.id })
    },
  })
  backdrop.addEventListener('click', () => patchUI({ dialog: null }))
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui.get().dialog === 'save')
      patchUI({ dialog: null })
  })

  ui.subscribe(sync)
  sync()
}

/** GitHub repos get their social card as a cover for free. */
function coverFor(url) {
  const m = /^https:\/\/github\.com\/([^/]+)\/([^/?#]+)/.exec(url)
  return m ? `https://opengraph.githubassets.com/1/${m[1]}/${m[2]}` : null
}
