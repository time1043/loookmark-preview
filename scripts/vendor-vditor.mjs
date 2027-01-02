// Downloads the vditor files the markdown editor needs into vendor/vditor/, from the npm package on jsDelivr.
// Pinned to one version; the list is what the wysiwyg editor loads at runtime (checked with the spike).
// Usage: node vendor-vditor.mjs [version]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const VERSION = process.argv[2] ?? '4.0.1'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'vendor', 'vditor')

// Vditor appends `/dist/…` to its `cdn` option, so the package layout is kept under dist/.
// [source path inside the package, destination relative to vendor/vditor]
const FILES = [
  ['dist/index.min.js', 'dist/index.min.js'],
  ['dist/index.css', 'dist/index.css'],
  ['dist/js/lute/lute.min.js', 'dist/js/lute/lute.min.js'],
  ['dist/js/highlight.js/highlight.min.js', 'dist/js/highlight.js/highlight.min.js'],
  ['dist/js/highlight.js/third-languages.js', 'dist/js/highlight.js/third-languages.js'],
  ['dist/js/highlight.js/styles/github.min.css', 'dist/js/highlight.js/styles/github.min.css'],
  ['dist/js/highlight.js/styles/github-dark.min.css', 'dist/js/highlight.js/styles/github-dark.min.css'],
  ['dist/js/icons/ant.js', 'dist/js/icons/ant.js'],
  ['dist/js/i18n/zh_CN.js', 'dist/js/i18n/zh_CN.js'],
  ['dist/js/i18n/en_US.js', 'dist/js/i18n/en_US.js'],
  ['dist/css/content-theme/light.css', 'dist/css/content-theme/light.css'],
  ['dist/css/content-theme/dark.css', 'dist/css/content-theme/dark.css'],
  ['LICENSE', 'LICENSE'],
]

const base = `https://cdn.jsdelivr.net/npm/vditor@${VERSION}`
fs.rmSync(OUT, { recursive: true, force: true })
let total = 0
for (const [src, dest] of FILES) {
  const res = await fetch(`${base}/${src}`)
  if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const file = path.join(OUT, dest)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, buf)
  total += buf.length
  console.log(`${String(buf.length).padStart(9)}  ${dest}`)
}

fs.writeFileSync(
  path.join(OUT, 'README.md'),
  `# vditor

Vditor ${VERSION} (MIT), copied from the npm package for offline use.
Only the files the wysiwyg editor loads are kept; the package weighs 20 MB uncompressed.

Update: \`node scripts/vendor-vditor.mjs <version>\`.
`,
)
console.log(`\n${FILES.length} files, ${(total / 1024).toFixed(0)} KB -> vendor/vditor`)
