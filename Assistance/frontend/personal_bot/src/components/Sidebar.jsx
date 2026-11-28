// frontend/personal_bot/src/components/Sidebar.jsx
const day = (v) => new Date(v).toLocaleDateString("en-US");
const time = (v) => new Date(v).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

export default function Sidebar({
  botId, cfg, convs, convId, open, canExport,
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
      <span className="side-label">Current bot</span>
      <div className="side-bot">
        <div className="name">
          <div className="avatar" aria-hidden="true">{cfg.display_name[0].toUpperCase()}</div>
          {cfg.display_name}
        </div>
        <small>{cfg.provider} · {cfg.model}</small>
        <small>ID: {botId.slice(0, 10)}</small>
      </div>

      <button className="btn sm block-btn" onClick={onSettings}>⚙ Bot settings</button>
      <button className="btn sm block-btn" onClick={onMemory}>🧠 Memory</button>
      {canExport && <button className="btn sm block-btn" onClick={onExport}>⬇ Export chat</button>}

      <hr className="side-divider" />
      <button className="btn grad block-btn" onClick={onNew}>+ New Chat</button>

      <span className="side-label">Chat history</span>
      <button className="btn sm block-btn" onClick={onDeleteAll} disabled={!convs.length}>Delete All</button>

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