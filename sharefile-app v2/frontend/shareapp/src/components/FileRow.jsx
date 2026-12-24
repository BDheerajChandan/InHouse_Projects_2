import { useState } from 'react'
import { deleteFile, downloadPath } from '../services/api'
import { copyText, formatSize } from '../utils/format'

export default function FileRow({ file, base }) {
  const [copied, setCopied] = useState(false)
  const pct = file.size ? Math.floor((file.received / file.size) * 100) : 0

  return (
    <li>
      <div className="info">
        <b>{file.name}</b>
        <small>
          {file.done ? formatSize(file.size) : `Uploading ${pct}% (${formatSize(file.received)} of ${formatSize(file.size)})`}
        </small>
        {!file.done && <progress value={file.received} max={file.size || 1} />}
      </div>
      {file.done && (
        <div className="actions">
          <a className="btn primary" href={downloadPath(file.id)}>Download</a>
          <button className="btn" onClick={() => { copyText(base + downloadPath(file.id)); setCopied(true) }}>
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <button className="btn" onClick={() => deleteFile(file.id)}>Delete</button>
        </div>
      )}
    </li>
  )
}
