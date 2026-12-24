export function formatSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = bytes ? Math.min(Math.floor(Math.log2(bytes) / 10), 4) : 0
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`
}

// navigator.clipboard is unavailable on plain-http LAN addresses
export function copyText(text) {
  const el = document.createElement('textarea')
  el.value = text
  document.body.appendChild(el)
  el.select()
  document.execCommand('copy')
  el.remove()
}
