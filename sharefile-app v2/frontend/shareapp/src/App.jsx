import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import DropZone from './components/DropZone'
import FileRow from './components/FileRow'
import { getInfo, uploadFile, watchFiles } from './services/api'

export default function App() {
  const [files, setFiles] = useState([])
  const [online, setOnline] = useState(false)
  const [base, setBase] = useState(location.origin)
  const [qr, setQr] = useState('')
  const [error, setError] = useState('')

  useEffect(() => watchFiles(setFiles, setOnline), [])

  useEffect(() => {
    getInfo()
      .then(({ ip }) => {
        const url = ['localhost', '127.0.0.1'].includes(location.hostname)
          ? `http://${ip}:${location.port}`
          : location.origin
        setBase(url)
        return QRCode.toDataURL(url, { width: 144, margin: 1 }).then(setQr)
      })
      .catch(() => {})
  }, [online])

  const upload = async (list) => {
    setError('')
    for (const file of list) {
      try {
        await uploadFile(file)
      } catch (e) {
        setError(`Upload failed: ${e.message}`)
      }
    }
  }

  return (
    <main>
      <header>
        <div>
          <h1>Share</h1>
          <p>Open on another device on this network:</p>
          <a href={base}>{base}</a>
          <p className={online ? 'status on' : 'status'}>{online ? 'Connected' : 'Reconnecting…'}</p>
        </div>
        {qr && <img src={qr} alt="QR code for this page" />}
      </header>

      <DropZone onFiles={upload} />
      {error && <p className="error">{error}</p>}

      {files.length === 0 ? (
        <p className="empty">No files shared yet.</p>
      ) : (
        <ul>
          {files.map((f) => <FileRow key={f.id} file={f} base={base} />)}
        </ul>
      )}
    </main>
  )
}
