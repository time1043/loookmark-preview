/** Escape text going into innerHTML templates. */
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )

export const $ = (sel, root = document) => root.querySelector(sel)

export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]

export const cx = (...parts) => parts.flat(Infinity).filter(Boolean).join(' ')

/**
 * Delegate clicks on `[data-action="name"]` elements inside `root`
 * to `handlers[name](dataset, element, event)`. Survives innerHTML re-renders.
 * @param {Element} root
 * @param {Record<string, (ds: DOMStringMap, el: Element, e: MouseEvent) => void>} handlers
 */
export function actions(root, handlers) {
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]')
    if (!el || !root.contains(el)) return
    handlers[el.dataset.action]?.(el.dataset, el, e)
  })
}

/** Put the caret at the end of an input. */
export const caretToEnd = (input) =>
  input.setSelectionRange(input.value.length, input.value.length)
