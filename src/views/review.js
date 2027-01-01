import { data } from '../store/store.js'
import { patchUI } from '../store/ui.js'
import { navigate } from '../lib/router.js'
import { actions, esc } from '../lib/dom.js'
import { timeAgo, weekLabel } from '../lib/util.js'
import { STATUSES } from '../data/schema.js'
import { STATUS_COLOR, statusIcon } from '../components/meta.js'
import { tagText } from '../components/card.js'
import {
  latestCompletedAt,
  tagUsage,
  thisMonday,
  topTags,
  weeklyActivity,
} from '../store/select.js'

const WEEKS = 12
const TITLE =
  'mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted'

/** 场景 3: what am I focusing on now, what did I do this week. */
export function mountReview(el) {
  const render = () => {
    const d = data.get()
    const monday = thisMonday()
    const doing = d.resources.filter((r) => r.status === 'in_progress')
    const savedThisWeek = d.resources.filter(
      (r) => new Date(r.createdAt) >= monday,
    )
    const doneThisWeek = d.resources.filter((r) => {
      const doneAt = latestCompletedAt(d, r.id)
      return doneAt && new Date(doneAt) >= monday
    })
    const weeks = weeklyActivity(d, WEEKS)

    el.innerHTML = `
      <div class="mb-5">
        <h1 class="text-xl font-semibold tracking-tight">Review</h1>
        <p class="mt-0.5 font-mono text-xs text-muted">${weekLabel(monday)} · this week ${savedThisWeek.length} saved, ${doneThisWeek.length} done</p>
      </div>
      ${statusBar(d)}
      <div class="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">${STATUSES.map((s) => statCard(d, s)).join('')}</div>
      <div class="mt-6 grid gap-6 md:grid-cols-2 md:items-start">
        <div class="flex min-w-0 flex-col gap-6">
          ${nowSection(d, doing, focusTags(d, monday))}
          ${activitySection(weeks)}
        </div>
        <div class="flex min-w-0 flex-col gap-6">
          ${weekSection(d, savedThisWeek, doneThisWeek)}
          <section>
            <h2 class="${TITLE}">Top topics</h2>
            ${bars(topTags(d, 'topic', 8), d.tagTypes)}
          </section>
        </div>
      </div>`
  }

  actions(el, {
    open: (ds) => navigate({ id: ds.id }),
    tag: (ds) => {
      patchUI({ tagIds: [ds.tag], status: 'all' })
      navigate({ view: 'library', id: null })
    },
  })

  render()
  const unsub = data.subscribe(render)
  return () => unsub()
}

const list = (items, render) =>
  items.length
    ? `<ul class="flex flex-col gap-1">${items.map(render).join('')}</ul>`
    : `<p class="text-xs text-muted">Nothing here.</p>`

function nowSection(d, doing, focus) {
  return `
    <section>
      <h2 class="${TITLE}">Now <span class="tnum">${doing.length}</span></h2>
      ${doing.length ? list(doing, (r) => rowHTML(d, r)) : `<p class="text-xs text-muted">Nothing in progress. Pick something from the unread pile.</p>`}
      ${
        focus.length
          ? `<p class="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted"><span class="font-mono text-[11px] uppercase tracking-wider">focusing on</span>${focus.map(({ tag }) => `<button data-action="tag" data-tag="${tag.id}" class="pill text-muted hover:border-accent/40 hover:text-accent">${esc(tagText(tag, d.tagTypes))}</button>`).join('')}</p>`
          : ''
      }
    </section>`
}

function weekSection(d, saved, done) {
  return `
    <section>
      <h2 class="${TITLE}">This week <span class="tnum">${saved.length} saved · ${done.length} done</span></h2>
      ${saved.length ? list(saved.slice(0, 8), (r) => rowHTML(d, r)) : `<p class="text-xs text-muted">Nothing saved this week.</p>`}
      ${done.length ? `<p class="mb-1 mt-4 font-mono text-[11px] uppercase tracking-wider text-muted">done</p>${list(done.slice(0, 5), (r) => rowHTML(d, r, true))}` : ''}
    </section>`
}

function activitySection(weeks) {
  return `
    <section>
      <h2 class="${TITLE}">Activity <span class="tnum">${WEEKS} weeks</span></h2>
      ${chart(weeks)}
      <p class="mt-1 flex items-center gap-4 font-mono text-[11px] text-muted"><span class="flex items-center gap-1"><i class="inline-block h-2 w-2 rounded-sm bg-fg/70"></i>saved</span><span class="flex items-center gap-1"><i class="inline-block h-2 w-2 rounded-sm bg-pass"></i>done</span></p>
    </section>`
}

/** 2px segmented bar, the proportions of the four statuses. */
const statusBar = (d) => {
  const n = d.resources.length || 1
  return `<div class="flex h-0.5 overflow-hidden rounded-full bg-active" aria-hidden="true">${STATUSES.map(
    (s) => {
      const count = d.resources.filter((r) => r.status === s).length
      return `<span class="${s === 'unread' ? 'bg-fg/60' : s === 'in_progress' ? 'bg-accent' : s === 'completed' ? 'bg-pass' : 'bg-muted'}" style="width:${(count / n) * 100}%"></span>`
    },
  ).join('')}</div>`
}

const statCard = (d, s) => {
  const count = d.resources.filter((r) => r.status === s).length
  return `<div class="rounded-md border border-line p-3">
    <p class="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">${statusIcon(s, `h-3.5 w-3.5 ${STATUS_COLOR[s]}`)}${s === 'in_progress' ? 'Doing' : s[0].toUpperCase() + s.slice(1)}</p>
    <p class="tnum mt-1 font-mono text-2xl leading-none">${count}</p>
  </div>`
}

const rowHTML = (d, r, done = false) => {
  const doneAt = done ? latestCompletedAt(d, r.id) : null
  return `
  <li>
    <button data-action="open" data-id="${r.id}" class="group flex w-full items-center gap-2 rounded-md border border-line px-2 py-1.5 text-left transition-colors hover:bg-active">
      ${statusIcon(r.status, `h-3.5 w-3.5 shrink-0 ${STATUS_COLOR[r.status]}`)}
      <span class="min-w-0 flex-1 truncate text-[13px]${done ? ' text-muted line-through decoration-fg/20' : ''} transition-colors group-hover:text-accent">${esc(r.title)}</span>
      <span class="shrink-0 font-mono text-[11px] text-muted">${doneAt ? timeAgo(doneAt) : timeAgo(r.createdAt)}</span>
    </button>
  </li>`
}

/** Topic and people tags on things being done or touched in the last 7 days. */
function focusTags(d, monday) {
  const active = d.resources.filter(
    (r) => r.status === 'in_progress' || new Date(r.updatedAt) >= monday,
  )
  const has = (r, tag) =>
    d.resourceTags.some((rt) => rt.resourceId === r.id && rt.tagId === tag.id)
  return d.tags
    .filter((tag) => tag.tagTypeId === 'topic' || tag.tagTypeId === 'people')
    .map((tag) => ({ tag, count: active.filter((r) => has(r, tag)).length }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
}

/** Two thin bars per week: saved and done. The current week is highlighted. */
function chart(weeks) {
  const W = 36
  const H = 110
  const max = Math.max(1, ...weeks.map((w) => Math.max(w.saved, w.completed)))
  const bw = Math.floor(W * 0.34)
  let out = `<svg viewBox="0 0 ${weeks.length * W} ${H + 16}" class="w-full" role="img" aria-label="Saved and completed per week">`
  weeks.forEach((w, i) => {
    const x = i * W
    const current = i === weeks.length - 1
    const hs = Math.round((w.saved / max) * (H - 10))
    const hd = Math.round((w.completed / max) * (H - 10))
    const title = `${weekLabel(w.start)}: ${w.saved} saved, ${w.completed} done`
    out += `<rect x="${x + 2}" y="0" width="${W - 4}" height="${H}" rx="2" class="${current ? 'fill-active-strong' : 'fill-transparent'}"><title>${title}</title></rect>`
    out += `<rect x="${x + 6}" y="${H - hs}" width="${bw}" height="${hs}" rx="1" class="fill-fg/70"><title>${title}</title></rect>`
    out += `<rect x="${x + 6 + bw + 3}" y="${H - hd}" width="${bw}" height="${hd}" rx="1" class="fill-pass"><title>${title}</title></rect>`
    if (current || i === 0 || i === Math.floor(weeks.length / 2)) {
      const label = current
        ? 'this wk'
        : `${weekLabel(w.start).split(' ')[0]} ${w.start.getDate()}`
      out += `<text x="${x + W / 2}" y="${H + 12}" text-anchor="middle" class="fill-muted font-mono" font-size="9">${label}</text>`
    }
  })
  out += `<line x1="0" y1="${H + 0.5}" x2="${weeks.length * W}" y2="${H + 0.5}" class="stroke-line"></line></svg>`
  return out
}

const bars = (list, tagTypes) => {
  const max = Math.max(1, ...list.map((x) => x.count))
  if (!list.length) return `<p class="text-xs text-muted">No topics yet.</p>`
  return `<ul class="flex flex-col gap-1.5">${list
    .map(
      ({ tag, count }) => `
    <li class="flex items-center gap-2 text-xs">
      <button data-action="tag" data-tag="${tag.id}" class="w-28 shrink-0 truncate text-left text-muted transition-colors hover:text-accent">${esc(tagText(tag, tagTypes))}</button>
      <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-active"><span class="block h-full rounded-full bg-fg/60" style="width:${(count / max) * 100}%"></span></span>
      <span class="tnum w-5 text-right font-mono text-[11px] text-muted">${count}</span>
    </li>`,
    )
    .join('')}</ul>`
}
