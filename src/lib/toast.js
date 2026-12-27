let host

/**
 * Bottom-center toast, mono text on an inverted pill.
 * @param {string} message
 * @param {'info' | 'pass' | 'fail'} [type]
 */
export function toast(message, type = 'info') {
  if (!host) {
    host = document.createElement('div')
    host.className =
      'pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-1 md:bottom-6'
    document.body.append(host)
  }
  const node = document.createElement('div')
  node.className = [
    'animate-rise rounded px-3 py-1.5 font-mono text-xs text-bg shadow-lg',
    type === 'pass' ? 'bg-pass' : type === 'fail' ? 'bg-fail' : 'bg-fg',
  ].join(' ')
  node.textContent = message
  host.append(node)
  setTimeout(() => {
    node.style.transition = 'opacity .2s'
    node.style.opacity = '0'
    setTimeout(() => node.remove(), 220)
  }, 1800)
}
