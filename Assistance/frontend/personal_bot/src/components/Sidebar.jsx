// frontend/personal_bot/src/components/Sidebar.jsx
const day = (v) => new Date(v).toLocaleDateString("en-US");
const time = (v) => new Date(v).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

export default function Sidebar({
  cfg, convs, convId, open, canExport, canMemory,
  onNew, onOpen, onDelete, onDeleteAll, onSettings, onMemory, onExport,
}) {
  const groups = [];
  for (const c of convs) {
    const d = day(c.updated_at);
    const g = groups[groups.length - 1];
    if (g && g.date === d) g.items.push(c);
    else groups.push({ date: d, items: [c] });
  }

  return (
    <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Bot and chat history">
      <div className="side-bot">
        <div className="avatar" aria-hidden="true">{cfg.display_name[0].toUpperCase()}</div>
        <div className="side-bot-info">
          <strong>{cfg.display_name}</strong>
          <small>{cfg.provider} · {cfg.model}</small>
        </div>
      </div>

      <div className="side-actions">
        <button className="btn sm" onClick={onSettings}>✎ Edit bot</button>
        {canMemory && <button className="btn sm" onClick={onMemory}>🧠 Memories</button>}
        {canExport && <button className="btn sm" onClick={onExport}>⬇ Export</button>}
      </div>

      <button className="btn grad block-btn" onClick={onNew}>+ New Chat</button>

      <div className="side-head">
        <span className="side-label">Chat history</span>
        <button className="link danger-link" onClick={onDeleteAll} disabled={!convs.length}>Delete all</button>
      </div>

      <div className="history">
        {convs.length === 0 && <small>No conversations yet.</small>}
        {groups.map((g) => (
          <div key={g.date} className="stack">
            <span className="hist-date">{g.date}</span>
            {g.items.map((c) => (
              <div key={c.id} className={`hist-item ${c.id === convId ? "on" : ""}`}>
                <button className="hist-main" onClick={() => onOpen(c.id)}>
                  <span className="t">{c.title}</span>
                  <small>{time(c.updated_at)} · ID: {c.id.slice(0, 7)}</small>
                </button>
                <button className="x" onClick={() => onDelete(c.id)} aria-label={`Delete chat ${c.title}`}>✕</button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
}