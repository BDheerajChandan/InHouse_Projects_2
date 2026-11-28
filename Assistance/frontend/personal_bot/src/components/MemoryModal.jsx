// frontend/personal_bot/src/components/MemoryModal.jsx
import { useEffect, useState } from "react";
import { api } from "../services/api";
import { MODE_INFO, MODE_LABEL } from "../utils/constants";

export default function MemoryModal({ botId, cfg, onClose, onDeleted }) {
  const [mems, setMems] = useState([]);
  const [edit, setEdit] = useState(null);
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

  const deleteBot = () =>
    window.confirm(`Delete "${cfg.display_name}" with all its chats and memories? This cannot be undone.`) &&
    run(async () => {
      await api.deleteBot(botId);
      onDeleted();
    });

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal narrow" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Memory">
        <div className="row between">
          <h1>Memory</h1>
          <button className="icon" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div>
          <strong>{MODE_LABEL[cfg.memory_mode]}</strong>
          <small className="block">{MODE_INFO[cfg.memory_mode]}</small>
        </div>

        {err && <p className="error" role="alert">{err}</p>}
        {cfg.memory_mode !== "long_term" && mems.length > 0 && (
          <small>Saved memories below are not used in this mode.</small>
        )}
        {mems.length === 0 && <small>No saved memories.</small>}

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

        <div className="row">
          {mems.length > 0 && <button className="btn ghost danger" onClick={clearMems}>Clear all memories</button>}
          <button className="btn ghost danger" onClick={deleteBot}>Delete this bot</button>
        </div>
      </div>
    </div>
  );
}