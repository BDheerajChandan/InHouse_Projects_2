export const downloadPath = (id) => `/api/download/${id}`

export const getInfo = () => fetch('/api/info').then((r) => r.json())

export const deleteFile = (id) => fetch(`/api/files/${id}`, { method: 'DELETE' })

export const uploadFile = (file) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `/api/upload?name=${encodeURIComponent(file.name)}&size=${file.size}`)
    xhr.onload = () => (xhr.status === 200 ? resolve() : reject(new Error(file.name)))
    xhr.onerror = () => reject(new Error(file.name))
    xhr.send(file)
  })

export function watchFiles(onFiles, onStatus) {
  let ws, timer
  let stopped = false
  const connect = () => {
    ws = new WebSocket(`ws://${location.host}/api/ws`)
    ws.onopen = () => onStatus(true)
    ws.onmessage = (e) => onFiles(JSON.parse(e.data))
    ws.onclose = () => {
      onStatus(false)
      if (!stopped) timer = setTimeout(connect, 1000)
    }
  }
  connect()
  return () => {
    stopped = true
    clearTimeout(timer)
    ws.close()
  }
}
