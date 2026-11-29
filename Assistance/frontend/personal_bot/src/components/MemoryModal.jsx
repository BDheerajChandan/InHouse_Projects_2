// frontend/personal_bot/src/components/MemoryModal.jsx
import { useEffect, useState } from "react";
import { api } from "../services/api";

export default function MemoryModal({ botId, cfg, onClose }) {
  const [mems, setMems] = useState([]);
  const [edit, setEdit] = useState(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    api.listMemories(botId).then(setMems).catch((e) => setErr(e.message));
  }, [botId]);

  async function run(fn) {
    try {
      setErr("");
      await fn();
    } catch (e) {
      setErr(e.message);
    }
  }

  const add = (e) => {
    e.preventDefault();
    const t = text.trim();
    if (t.length < 2) return;
    run(async () => {
      setMems(await api.addMemory(botId, t));
      setText("");
    });
  };

  const saveEdit = () =>
    run(async () => {
      await api.updateMemory(botId, edit.id, edit.content);
      setMems((m) => m.map((x) => (x.id === edit.id ? { ...x, content: edit.content } : x)));
      setEdit(null);
    });

  const delMem = (id) =>
    run(async () => {
      await api.deleteMemory(botId, id);
      setMems((m) => m.filter((x) => x.id !== id));
    });

  const clearMems = () =>
    window.confirm("Delete all saved memories of this bot?") &&
    run(async () => {
      await api.clearMemories(botId);
      setMems([]);
    });

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal narrow" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Memories">
        <div className="row between">
          <h1>{cfg.display_name}'s memories</h1>
          <button className="icon" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <small>
          Long-term memory saves useful facts from your chats (preferences, goals, projects) and uses them in later
          conversations. You can also add your own below.
        </small>

        <form className="row grow" onSubmit={add}>
          <label className="field" style={{ flex: 1 }}>
            <input value={text} maxLength={200} placeholder="e.g. My name is Dheeraj, I prefer short answers" onChange={(e) => setText(e.target.value)} />
          </label>
          <button className="btn primary" disabled={text.trim().length < 2}>Save memory</button>
        </form>

        {err && <p className="error" role="alert">{err}</p>}
        {mems.length === 0 && <small>No saved memories yet.</small>}

        <div className="stack">
          {mems.map((m) => (
            <div key={m.id} className="item">
              {edit?.id === m.id ? (
                <>
                  <input value={edit.content} maxLength={200} onChange={(e) => setEdit({ ...edit, content: e.target.value })} />
                  <div className="row">
                    <button className="btn primary sm" onClick={saveEdit}>Save</button>
                    <button className="btn ghost sm" onClick={() => setEdit(null)}>Cancel</button>
                  </div>
                </>
              ) : (
                <>
                  <span>{m.content}</span>
                  <div className="row">
                    <button className="btn ghost sm" onClick={() => setEdit({ id: m.id, content: m.content })}>Edit</button>
                    <button className="btn ghost sm danger" onClick={() => delMem(m.id)}>Delete</button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        {mems.length > 0 && (
          <div className="row">
            <button className="btn ghost danger" onClick={clearMems}>Clear all memories</button>
          </div>
        )}
      </div>
    </div>
  );
}