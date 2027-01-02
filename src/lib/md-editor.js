/**
 * Markdown editor for notes: Vditor in ir (instant rendering) mode, where markdown is
 * rendered as you type and syntax markers appear under the cursor.
 * Vditor is a UMD script, so this module is the only place that knows about it; views use
 * `createEditor` and talk markdown.
 *
 * The files are vendored (vendor/vditor) and pre-cached by the service worker, so the editor
 * works offline. Vditor lazy-loads its engine and highlighter at runtime by appending paths
 * to `CDN`.
 */
const CDN = new URL('../../vendor/vditor', import.meta.url).href
const SCRIPT_ID = 'vditor-script'
const STYLE_ID = 'vditor-style'

/** Resolves once Vditor is on `window`; loads the script and the stylesheet on first use. */
export function loadVditor() {
  if (window.Vditor) return Promise.resolve(window.Vditor)
  return new Promise((resolve, reject) => {
    if (!document.getElementById(STYLE_ID)) {
      const link = document.createElement('link')
      link.id = STYLE_ID
      link.rel = 'stylesheet'
      link.href = `${CDN}/dist/index.css`
      document.head.appendChild(link)
    }
    const script = document.getElementById(SCRIPT_ID) ?? document.createElement('script')
    const settle = () =>
      window.Vditor ? resolve(window.Vditor) : reject(new Error('Vditor failed to load'))
    script.addEventListener('load', settle)
    script.addEventListener('error', () => reject(new Error('Vditor failed to load')))
    if (script.id) return
    script.id = SCRIPT_ID
    script.src = `${CDN}/dist/index.min.js`
    document.head.appendChild(script)
  })
}

/**
 * One editor instance inside a DOM element. Resolves once the editor is ready.
 *
 * Vditor turns the element it is given into its own root (it adds the `vditor` class and
 * takes the node over), so the editor is mounted in a child of `el`: `el` stays the view's,
 * the child is the editor's.
 *
 * @param {HTMLElement} el
 * @param {{ value?: string, placeholder?: string, onChange?: (markdown: string) => void }} [options]
 * @returns {Promise<{ get: () => string, set: (markdown: string) => void, focus: () => void, destroy: () => void }>}
 */
export async function createEditor(
  el,
  { value = '', placeholder = '', onChange } = {},
) {
  const Vditor = await loadVditor()
  const dark = document.documentElement.classList.contains('dark')
  const root = document.createElement('div')
  el.appendChild(root)
  const editor = await new Promise((resolve, reject) => {
    let instance
    try {
      instance = new Vditor(root, {
        mode: 'ir',
        cdn: CDN,
        theme: dark ? 'dark' : 'light',
        height: '100%',
        cache: { enable: false },
        toolbar: [],
        counter: { enable: false },
        outline: { enable: false },
        resize: { enable: false },
        placeholder,
        preview: {
          markdown: { toc: false, footnotes: true, autoSpace: true },
          theme: { current: dark ? 'dark' : 'light', path: `${CDN}/dist/css/content-theme` },
          hljs: { style: dark ? 'github-dark' : 'github', lineNumber: false },
        },
        value,
        input: (markdown) => onChange?.(markdown),
        // called once the engine is loaded and the ui is up
        after: () => resolve(instance),
      })
    } catch (err) {
      reject(err)
    }
  })
  return {
    get: () => editor.getValue(),
    set: (markdown) => editor.setValue(markdown),
    focus: () => editor.focus(),
    destroy: () => {
      editor.destroy()
      root.remove()
    },
  }
}
