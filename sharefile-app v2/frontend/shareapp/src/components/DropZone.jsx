import { useState } from 'react'

export default function DropZone({ onFiles }) {
  const [over, setOver] = useState(false)

  return (
    <label
      className={over ? 'drop over' : 'drop'}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        // folders cannot be uploaded this way, so skip them
        const items = [...e.dataTransfer.items]
        onFiles(items.filter((i) => i.webkitGetAsEntry()?.isFile).map((i) => i.getAsFile()))
      }}
    >
      <strong>Drop files here</strong>
      <span>or click to browse</span>
      <input type="file" multiple hidden onChange={(e) => { onFiles([...e.target.files]); e.target.value = '' }} />
    </label>
  )
}
