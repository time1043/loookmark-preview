import { data } from '../store/store.js'
import { patchUI, ui } from '../store/ui.js'
import { navigate, route } from '../lib/router.js'
import { esc } from '../lib/dom.js'
import { icon } from '../lib/icons.js'
import { clamp } from '../lib/util.js'
import { tagText } from '../components/card.js'
import {
  filterBarActions,
  filterBarHTML,
  toggleTagFilter,
} from '../components/filter-bar.js'
import { filterResources, linkedOf, tagsOf } from '../store/select.js'

const NS = 'http://www.w3.org/2000/svg'
const FILL = {
  unread: 'var(--c-bg)',
  in_progress: 'var(--c-accent)',
  completed: 'var(--c-pass)',
  archived: 'var(--c-muted)',
}
const STROKE = {
  unread: 'var(--c-fg)',
  in_progress: 'var(--c-accent)',
  completed: 'var(--c-pass)',
  archived: 'var(--c-muted)',
}
const REST = { tag: 90, rel: 160 }
const SPRING = { tag: 0.04, rel: 0.1 }

/** Force layout: resources as status-colored dots, tags as mono labels, links as lines. */
export function mountGraph(el) {
  let showTags = ui.get().graphTags

  el.innerHTML = `
    <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-xl font-semibold tracking-tight">Graph</h1>
        <p id="graph-meta" class="mt-0.5 font-mono text-xs text-muted"></p>
      </div>
      <div class="flex flex-wrap items-center gap-1">
        <button data-action="toggle-tags" class="pill"></button>
        <div class="ml-1 flex items-center rounded-md border border-line">
          <button data-action="zoom" data-factor="0.8" class="icon-btn rounded-r-none" aria-label="Zoom out">${icon('zoomOut')}</button>
          <button data-action="zoom" data-factor="1.25" class="icon-btn rounded-none" aria-label="Zoom in">${icon('zoomIn')}</button>
          <button data-action="fit" class="icon-btn rounded-l-none" aria-label="Fit">${icon('fit')}</button>
        </div>
      </div>
    </div>
    <div id="graph-filters"></div>
    <div id="graph-stage" class="relative h-[calc(100dvh-18rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-[360px] touch-none overflow-hidden rounded-md border border-line select-none md:h-[calc(100dvh-13.5rem)] md:min-h-[420px]">
      <svg class="block h-full w-full touch-none cursor-grab active:cursor-grabbing" role="img" aria-label="Relation graph">
        <g class="graph-viewport">
          <g class="graph-edges"></g>
          <g class="graph-nodes"></g>
        </g>
      </svg>
      <div id="graph-empty" class="pointer-events-auto absolute inset-0 hidden flex-col items-center justify-center gap-2 text-center">
        ${icon('search', 'h-8 w-8 text-muted opacity-50')}
        <p class="text-sm">Nothing matches.</p>
        <p class="font-mono text-xs text-muted">Loosen the filters or search something else.</p>
        <button data-action="reset-filters" class="btn mt-2">Clear filters</button>
      </div>
      <div class="pointer-events-none absolute bottom-3 left-3 flex flex-col gap-0.5 rounded-md bg-bg/80 px-2 py-1.5 font-mono text-[11px] text-muted backdrop-blur">
        <span class="flex items-center gap-1.5"><i class="inline-block h-2 w-2 rounded-full border border-fg bg-bg"></i>unread<i class="ml-2 inline-block h-2 w-2 rounded-full bg-accent"></i>doing</span>
        <span class="flex items-center gap-1.5"><i class="inline-block h-2 w-2 rounded-full bg-pass"></i>done<i class="ml-2 inline-block h-2 w-2 rounded-full bg-muted"></i>archived</span>
        <span class="mt-1 flex items-center gap-1.5 border-t border-line pt-1"><i class="inline-block h-px w-3 bg-line"></i>tagged<i class="ml-2 inline-block h-px w-3 bg-accent"></i>linked</span>
      </div>
      <p class="pointer-events-none absolute right-3 top-3 hidden rounded bg-bg/80 px-1.5 py-0.5 font-mono text-[11px] text-muted opacity-70 sm:block">drag · scroll to zoom · click to open</p>
    </div>`

  const filtersEl = el.querySelector('#graph-filters')
  const emptyEl = el.querySelector('#graph-empty')
  const stage = el.querySelector('#graph-stage')
  const svg = stage.querySelector('svg')
  const gEdges = svg.querySelector('.graph-edges')
  const gNodes = svg.querySelector('.graph-nodes')
  const gViewport = svg.querySelector('.graph-viewport')
  const meta = el.querySelector('#graph-meta')

  /** @type {{ id: string, kind: 'res' | 'tag', x: number, y: number, vx: number, vy: number, deg: number, rad: number, fixed?: boolean, el: Element }[]} */
  let nodes = []
  /** @type {{ a: any, b: any, kind: 'tag' | 'rel', el: Element }[]} */
  let links = []
  const byId = new Map()
  let width = 0
  let height = 0
  let alpha = 0
  let raf = 0
  let pendingFit = false
  const view = { k: 1, tx: 0, ty: 0 }

  const world = (clientX, clientY) => {
    const rect = svg.getBoundingClientRect()
    return {
      x: (clientX - rect.left - view.tx) / view.k,
      y: (clientY - rect.top - view.ty) / view.k,
    }
  }

  const applyView = () =>
    gViewport.setAttribute(
      'transform',
      `translate(${view.tx} ${view.ty}) scale(${view.k})`,
    )

  function setZoom(k, cx = width / 2, cy = height / 2) {
    k = clamp(k, 0.35, 2.5)
    view.tx = cx - ((cx - view.tx) * k) / view.k
    view.ty = cy - ((cy - view.ty) * k) / view.k
    view.k = k
    applyView()
  }

  /** Show everything, or on a small screen zoom in on what is in progress. */
  function fit({ all = false } = {}) {
    if (!nodes.length) return
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const n of nodes) {
      minX = Math.min(minX, n.x - 50)
      maxX = Math.max(maxX, n.x + 50)
      minY = Math.min(minY, n.y - 26)
      maxY = Math.max(maxY, n.y + 26)
    }
    const bw = maxX - minX || 1
    const bh = maxY - minY || 1
    const k = Math.min((width - 40) / bw, (height - 90) / bh)
    const active = nodes.filter(
      (n) => n.kind === 'res' && n.r.status === 'in_progress',
    )
    if (!all && k < 0.6 && active.length) {
      // everything would be unreadable on a phone: start around the doing nodes instead
      const cx = active.reduce((sum, n) => sum + n.x, 0) / active.length
      const cy = active.reduce((sum, n) => sum + n.y, 0) / active.length
      view.k = 0.85
      view.tx = width / 2 - cx * view.k
      view.ty = height / 2 - cy * view.k
    } else {
      view.k = clamp(k, 0.35, 1.6)
      view.tx = (width - bw * view.k) / 2 - minX * view.k
      view.ty = (height - 40 - bh * view.k) / 2 - minY * view.k
    }
    applyView()
  }

  /** CJK aware shortening for labels: an ideograph counts as two letters. */
  function shorten(title) {
    let units = 0
    let out = ''
    for (const ch of title) {
      units += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 2 : 1
      if (units > 18) return out + '…'
      out += ch
    }
    return out
  }

  const focusId = () => (route.get().view === 'graph' ? route.get().focus : null)
  const filterKey = () => {
    const u = ui.get()
    return `${u.status}|${u.tagIds.join(',')}|${u.q}|${u.graphTags}|${focusId() ?? ''}`
  }
  let lastFilterKey = filterKey()
  let lastFocusId = focusId()

  /** (Re)build nodes, links and their svg elements, keeping existing positions. */
  function build() {
    const d = data.get()
    const u = ui.get()
    showTags = u.graphTags
    lastFilterKey = filterKey()
    const currentFocus = focusId()
    const focusRes = currentFocus
      ? d.resources.find((r) => r.id === currentFocus) ?? null
      : null
    filtersEl.innerHTML = focusRes
      ? `<div class="mb-4 flex flex-wrap items-center gap-2">
          <span class="font-mono text-[11px] uppercase tracking-wider text-muted">focus</span>
          <button data-action="clear-focus" class="pill border-accent/40 bg-accent-soft text-accent" title="Show full graph">
            <span class="max-w-[16rem] truncate">${esc(focusRes.title)}</span>
            ${icon('x', 'h-3 w-3 shrink-0')}
          </button>
          <button data-action="clear-focus" class="px-1.5 font-mono text-[11px] text-muted transition-colors hover:text-fg">Show full graph</button>
        </div>`
      : filterBarHTML(d, u)
    syncPills()
    if (!initialized) return

    const old = new Map(nodes.map((n) => [n.id, n]))
    const linkedNeighbors = focusRes ? linkedOf(d, focusRes.id) : []
    const resources = focusRes
      ? [focusRes, ...linkedNeighbors.map((x) => x.resource)]
      : filterResources(d, u)
    const resourceIds = new Set(resources.map((r) => r.id))
    const focusTagIds = focusRes
      ? new Set(tagsOf(d, focusRes.id).map((t) => t.id))
      : null
    const usage = new Map()
    for (const rt of d.resourceTags) {
      if (!resourceIds.has(rt.resourceId)) continue
      if (focusTagIds && !focusTagIds.has(rt.tagId)) continue
      usage.set(rt.tagId, (usage.get(rt.tagId) ?? 0) + 1)
    }
    const cx = width / 2
    const cy = height / 2
    const R = Math.min(width, height) * 0.3
    const place = (n, i, total, ring) => {
      const prev = old.get(n.id)
      if (prev) {
        n.x = prev.x
        n.y = prev.y
      } else if (focusRes && n.id === focusRes.id) {
        n.x = cx
        n.y = cy
      } else {
        const a = (i / total) * Math.PI * 2 + Math.random() * 0.4
        n.x = cx + Math.cos(a) * R * ring + (Math.random() - 0.5) * 20
        n.y = cy + Math.sin(a) * R * ring + (Math.random() - 0.5) * 20
      }
    }

    nodes = []
    links = []
    byId.clear()
    let tagCount = 0
    resources.forEach((r, i) => {
      const n = {
        id: r.id,
        kind: 'res',
        r,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        deg: 0,
        rad: 5,
      }
      place(n, i, resources.length, 0.8)
      nodes.push(n)
      byId.set(n.id, n)
    })
    if (showTags) {
      const tags = d.tags.filter((t) => usage.get(t.id))
      tagCount = tags.length
      tags.forEach((t, i) => {
        const n = {
          id: t.id,
          kind: 'tag',
          t,
          count: usage.get(t.id),
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          deg: 0,
          rad: 0,
        }
        place(n, i, tags.length, 1.5)
        nodes.push(n)
        byId.set(n.id, n)
      })
      for (const rt of d.resourceTags) {
        const a = byId.get(rt.resourceId)
        const b = byId.get(rt.tagId)
        if (a && b) links.push({ a, b, kind: 'tag' })
      }
    }
    let relCount = 0
    for (const rel of d.resourceRelations) {
      const a = byId.get(rel.resourceAId)
      const b = byId.get(rel.resourceBId)
      if (a && b) {
        links.push({ a, b, kind: 'rel' })
        relCount++
      }
    }
    for (const l of links) {
      l.a.deg++
      l.b.deg++
    }

    gEdges.replaceChildren()
    gNodes.replaceChildren()
    for (const l of links) {
      const line = document.createElementNS(NS, 'line')
      line.setAttribute('class', `graph-edge graph-edge-${l.kind}`)
      gEdges.append(line)
      l.el = line
    }
    for (const n of nodes) {
      const g = document.createElementNS(NS, 'g')
      g.setAttribute('class', 'graph-node')
      g.dataset.id = n.id
      if (n.kind === 'res') {
        const isFocus = Boolean(focusRes && n.id === focusRes.id)
        n.rad = clamp(5 + n.deg * 1.2, 5, 12) + (isFocus ? 3 : 0)
        const hit = document.createElementNS(NS, 'circle')
        hit.setAttribute('class', 'graph-hit')
        hit.setAttribute('r', Math.max(22, n.rad + 8))
        const circle = document.createElementNS(NS, 'circle')
        circle.setAttribute('r', n.rad)
        circle.setAttribute('fill', FILL[n.r.status])
        circle.setAttribute('stroke', STROKE[n.r.status])
        circle.setAttribute('stroke-width', n.r.status === 'unread' ? 1.5 : 0)
        const text = document.createElementNS(NS, 'text')
        text.setAttribute('class', 'graph-label')
        text.setAttribute('y', n.rad + 14)
        text.textContent = shorten(n.r.title)
        if (isFocus) {
          const halo = document.createElementNS(NS, 'circle')
          halo.setAttribute('r', n.rad + 5)
          halo.setAttribute('fill', 'none')
          halo.setAttribute('stroke', 'var(--c-accent)')
          halo.setAttribute('stroke-width', 1)
          halo.setAttribute('opacity', 0.65)
          text.setAttribute('fill', 'var(--c-fg)')
          text.style.fill = 'var(--c-fg)'
          text.style.fontWeight = '500'
          g.append(hit, halo, circle, text)
        } else {
          g.append(hit, circle, text)
        }
      } else {
        const text = document.createElementNS(NS, 'text')
        text.setAttribute('class', 'graph-label graph-label-tag')
        text.textContent = `${tagText(n.t, d.tagTypes)} ${n.count}`
        const hit = document.createElementNS(NS, 'rect')
        hit.setAttribute('class', 'graph-hit')
        hit.setAttribute('x', -40)
        hit.setAttribute('y', -10)
        hit.setAttribute('width', 80)
        hit.setAttribute('height', 20)
        g.append(hit, text)
      }
      gNodes.append(g)
      n.el = g
    }
    meta.textContent = focusRes
      ? `1 focus · ${linkedNeighbors.length} linked · ${tagCount} tags`
      : `${resources.length} resources · ${tagCount} tags · ${relCount} links`
    emptyEl.classList.toggle('hidden', resources.length > 0)
    emptyEl.classList.toggle('flex', resources.length === 0)
    reheat(0.5)
  }

  function syncPills() {
    const on = 'pill border-fg/40 bg-fg/10 text-fg'
    const off = 'pill text-muted'
    const tags = el.querySelector('[data-action="toggle-tags"]')
    tags.className = showTags ? on : off
    tags.innerHTML = `<span>Tags</span>${icon('check', 'h-3 w-3')}`
  }

  function tick() {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j]
        let dx = a.x - b.x
        let dy = a.y - b.y
        let d2 = dx * dx + dy * dy
        if (d2 < 1) {
          dx = Math.random() - 0.5
          dy = Math.random() - 0.5
          d2 = 1
        }
        const d = Math.sqrt(d2)
        const f = (4000 / (d2 + 400)) * alpha
        const fx = (dx / d) * f
        const fy = (dy / d) * f
        a.vx += fx
        a.vy += fy
        b.vx -= fx
        b.vy -= fy
      }
    }
    for (const l of links) {
      const dx = l.b.x - l.a.x
      const dy = l.b.y - l.a.y
      const d = Math.sqrt(dx * dx + dy * dy) || 1
      const f = (d - REST[l.kind]) * SPRING[l.kind] * alpha
      const fx = (dx / d) * f
      const fy = (dy / d) * f
      l.a.vx += fx
      l.a.vy += fy
      l.b.vx -= fx
      l.b.vy -= fy
    }
    for (const n of nodes) {
      if (n.fixed) continue
      const g = 0.002
      n.vx += (width / 2 - n.x) * g * alpha
      n.vy += (height / 2 - n.y) * g * alpha
      n.vx *= 0.85
      n.vy *= 0.85
      // cap the step so a reheated layout never explodes
      const speed = Math.hypot(n.vx, n.vy)
      if (speed > 8) {
        n.vx *= 8 / speed
        n.vy *= 8 / speed
      }
      n.x += n.vx
      n.y += n.vy
    }
  }

  function draw() {
    for (const l of links) {
      l.el.setAttribute('x1', l.a.x)
      l.el.setAttribute('y1', l.a.y)
      l.el.setAttribute('x2', l.b.x)
      l.el.setAttribute('y2', l.b.y)
    }
    for (const n of nodes)
      n.el.setAttribute('transform', `translate(${n.x} ${n.y})`)
  }

  function loop() {
    tick()
    draw()
    alpha *= 0.985
    raf =
      alpha > 0.02 || nodes.some((n) => n.fixed)
        ? requestAnimationFrame(loop)
        : 0
    if (!raf && pendingFit) {
      pendingFit = false
      fit()
    }
  }

  function reheat(a = 0.5) {
    alpha = Math.max(alpha, a)
    if (!raf) raf = requestAnimationFrame(loop)
  }

  // ---- interaction ----
  /** @type {Map<number, { x: number, y: number }>} */
  const pointers = new Map()
  let mode = null
  let dragNode = null
  let dragStart = null
  let dragMoved = false
  let pinch = null
  let hoverNode = null

  function hover(n) {
    if (hoverNode === n) return
    hoverNode = n
    svg.querySelectorAll('.g-dim').forEach((e) => e.classList.remove('g-dim'))
    if (!n) return
    const near = new Set([n])
    for (const l of links) if (l.a === n || l.b === n) near.add(l.a).add(l.b)
    for (const x of nodes) if (!near.has(x)) x.el.classList.add('g-dim')
    for (const l of links)
      if (!near.has(l.a) || !near.has(l.b)) l.el.classList.add('g-dim')
  }

  svg.addEventListener('pointerdown', (e) => {
    try {
      svg.setPointerCapture(e.pointerId)
    } catch {
      // some mobile browsers / synthetic events reject pointer capture
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()]
      pinch = {
        d: Math.hypot(p1.x - p2.x, p1.y - p2.y),
        k: view.k,
        mx: (p1.x + p2.x) / 2,
        my: (p1.y + p2.y) / 2,
        tx: view.tx,
        ty: view.ty,
      }
      if (dragNode) dragNode.fixed = false
      dragNode = null
      dragStart = null
      hover(null)
      mode = 'pinch'
      return
    }
    const g = e.target.closest('g.graph-node')
    if (g) {
      mode = 'drag'
      dragMoved = false
      dragStart = { x: e.clientX, y: e.clientY, pointerType: e.pointerType }
      dragNode = byId.get(g.dataset.id) ?? null
      if (dragNode) dragNode.fixed = true
    } else {
      mode = 'pan'
    }
  })

  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'touch') return
      const g = e.target.closest('g.graph-node')
      hover(g ? byId.get(g.dataset.id) : null)
      return
    }
    const prev = pointers.get(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (mode === 'pinch' && pointers.size === 2) {
      const [p1, p2] = [...pointers.values()]
      const rect = svg.getBoundingClientRect()
      const k = clamp(
        (pinch.k * Math.hypot(p1.x - p2.x, p1.y - p2.y)) / pinch.d,
        0.35,
        2.5,
      )
      const cx = pinch.mx - rect.left
      const cy = pinch.my - rect.top
      view.k = k
      view.tx =
        cx - (cx - pinch.tx) * (k / pinch.k) + (p1.x + p2.x) / 2 - pinch.mx
      view.ty =
        cy - (cy - pinch.ty) * (k / pinch.k) + (p1.y + p2.y) / 2 - pinch.my
      applyView()
      return
    }
    const dx = e.clientX - prev.x
    const dy = e.clientY - prev.y
    if (mode === 'drag' && dragNode) {
      if (!dragMoved && dragStart) {
        const threshold = dragStart.pointerType === 'touch' ? 14 : 8
        if (Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) < threshold) {
          return
        }
        dragMoved = true
      }
      hover(dragNode)
      const w = world(e.clientX, e.clientY)
      dragNode.x = w.x
      dragNode.y = w.y
      dragNode.vx = dragNode.vy = 0
      reheat(0.3)
    } else if (mode === 'pan') {
      view.tx += dx
      view.ty += dy
      applyView()
    }
  })

  const up = (e) => {
    const cancelled = e.type === 'pointercancel'
    pointers.delete(e.pointerId)
    if (mode === 'drag' && dragNode) {
      const clicked = !cancelled && !dragMoved ? dragNode : null
      const moved = dragMoved
      dragNode.fixed = false
      dragNode = null
      dragStart = null
      if (clicked?.kind === 'res') navigate({ view: 'graph', id: clicked.id })
      else if (clicked?.kind === 'tag' && !focusId()) toggleTagFilter(clicked.id)
      else if (moved) reheat(0.2)
      if (e.pointerType === 'touch') hover(null)
    }
    if (pointers.size < 2) pinch = null
    if (!pointers.size) mode = null
  }
  svg.addEventListener('pointerup', up)
  svg.addEventListener('pointercancel', up)
  svg.addEventListener('pointerleave', () => hover(null))

  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const rect = svg.getBoundingClientRect()
      setZoom(
        view.k * Math.exp(-e.deltaY * 0.0012),
        e.clientX - rect.left,
        e.clientY - rect.top,
      )
    },
    { passive: false },
  )

  const onClick = (e) => {
    const btn = e.target.closest('[data-action]')
    if (!btn || !el.contains(btn)) return
    const action = btn.dataset.action
    if (filterBarActions[action]) {
      filterBarActions[action](btn.dataset, btn, e)
      return
    }
    switch (action) {
      case 'zoom': {
        const rect = svg.getBoundingClientRect()
        setZoom(
          view.k * Number(btn.dataset.factor),
          rect.width / 2,
          rect.height / 2,
        )
        break
      }
      case 'fit':
        fit({ all: true })
        break
      case 'toggle-tags':
        patchUI({ graphTags: !ui.get().graphTags })
        break
      case 'clear-focus':
        navigate({ view: 'graph', focus: null })
        break
    }
  }
  el.addEventListener('click', onClick)

  // The Tailwind browser build styles new classes a tick after they land in the
  // DOM, so the stage has no real size yet at mount time: wait for the first
  // real measurement before laying anything out.
  let initialized = false
  const ro = new ResizeObserver(() => {
    const w = stage.clientWidth
    const h = stage.clientHeight
    if (!w || !h) return
    const resized = w !== width || h !== height
    width = w
    height = h
    if (!initialized) {
      initialized = true
      build()
      // settle most of the layout up front so it does not explode from the center
      alpha = 1
      for (let i = 0; i < 400; i++) {
        tick()
        alpha *= 0.99
      }
      draw()
      alpha = 0
      fit()
    } else if (resized) {
      reheat(0.1)
    }
  })
  ro.observe(stage)

  const unsubs = [
    data.subscribe(build),
    ui.subscribe(() => {
      if (filterKey() !== lastFilterKey) {
        build()
        pendingFit = true
      }
    }),
    route.subscribe(() => {
      const next = focusId()
      if (next !== lastFocusId) {
        lastFocusId = next
        build()
        pendingFit = true
      }
    }),
  ]
  build()
  return () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    unsubs.forEach((f) => f())
    el.removeEventListener('click', onClick)
  }
}
