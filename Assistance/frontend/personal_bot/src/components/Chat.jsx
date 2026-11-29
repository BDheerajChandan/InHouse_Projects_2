// frontend/personal_bot/src/components/Chat.jsx
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { api, streamChat } from "../services/api";
import { APP_LABEL, APP_NAME, DEVELOPER, MODE_LABEL } from "../utils/constants";
import Markdown from "./Markdown";
import MemoryModal from "./MemoryModal";
import Sidebar from "./Sidebar";

const patchLast = (list, fn) => list.map((x, i) => (i === list.length - 1 ? fn(x) : x));
const dayOf = (v) => new Date(v).toLocaleDateString("en-US");
const timeOf = (v) => new Date(v).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

function Clock() {
  const [t, setT] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setT(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="clock">
      {t.toLocaleDateString("en-US")} || {t.toLocaleTimeString("en-US")}
    </span>
  );
}

export default function Chat({ botId, cfg, onBack, onSettings }) {
  const [convId, setConvId] = useState(null);
  const [convs, setConvs] = useState([]);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [memOpen, setMemOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const abortRef = useRef(null);
  const listRef = useRef(null);
  const stickRef = useRef(true);
  const busyRef = useRef(false);

  const loadConvs = useCallback(async () => {
    try {
      setConvs(await api.listConvs(botId));
    } catch {
      /* sidebar refresh is best-effort */
    }
  }, [botId]);

  const openConv = useCallback(
    async (id) => {
      setLoading(true);
      setNotice("");
      setSideOpen(false);
      try {
        setMessages(await api.getMessages(botId, id));
        setConvId(id);
      } catch (e) {
        setNotice(e.message);
      } finally {
        setLoading(false);
      }
    },
    [botId]
  );

  useEffect(() => {
    (async () => {
      try {
        const list = await api.listConvs(botId);
        setConvs(list);
        if (list.length) await openConv(list[0].id);
        else setLoading(false);
      } catch (e) {
        setNotice(e.message);
        setLoading(false);
      }
    })();
  }, [botId, openConv]);

  useEffect(() => {
    const el = listRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function onScroll() {
    const el = listRef.current;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  async function run({ content = "", regenerate = false }) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setNotice("");
    const ctl = new AbortController();
    abortRef.current = ctl;
    const rid = crypto.randomUUID();
    const at = new Date().toISOString();
    let placed = false;
    let saved = false;
    try {
      let cid = convId;
      if (!cid) {
        cid = (await api.createConv(botId)).id;
        setConvId(cid);
      }
      setMessages((m) => {
        const base = regenerate
          ? m.filter((x, i) => !(i === m.length - 1 && x.role === "assistant"))
          : [...m, { key: rid, role: "user", content, created_at: at }];
        return [...base, { key: rid + "a", role: "assistant", content: "", pending: true, created_at: at }];
      });
      placed = true;
      stickRef.current = true;
      await streamChat(botId, cid, { content, request_id: rid, regenerate }, ctl.signal, (ev) => {
        saved = true;
        if (ev.type === "delta") setMessages((m) => patchLast(m, (x) => ({ ...x, content: x.content + ev.text })));
        else if (ev.type === "done") setMessages((m) => patchLast(m, (x) => ({ ...x, id: ev.id, pending: false })));
        else if (ev.type === "error") throw new Error(ev.message);
      });
    } catch (e) {
      if (!placed) setNotice(e.message);
      else if (e.name === "AbortError") setMessages((m) => patchLast(m, (x) => ({ ...x, pending: false })));
      else
        setMessages((m) =>
          patchLast(m, (x) => ({ ...x, pending: false, error: e.message, retry: { content, saved } }))
        );
    } finally {
      busyRef.current = false;
      setBusy(false);
      abortRef.current = null;
      loadConvs();
    }
  }

  function send() {
    const t = input.trim();
    if (!t || busyRef.current) return;
    setInput("");
    run({ content: t });
  }

  function retry(msg) {
    if (msg.retry.saved) run({ regenerate: true });
    else {
      setMessages((m) => m.slice(0, -2));
      run({ content: msg.retry.content });
    }
  }

  function newChat() {
    abortRef.current?.abort();
    setConvId(null);
    setMessages([]);
    setNotice("");
    setSideOpen(false);
  }

  async function removeConv(id) {
    if (!window.confirm("Delete this conversation?")) return;
    try {
      await api.deleteConv(botId, id);
      setConvs((c) => c.filter((x) => x.id !== id));
      if (id === convId) newChat();
    } catch (e) {
      setNotice(e.message);
    }
  }

  async function removeAll() {
    if (!window.confirm("Delete ALL conversations of this bot?")) return;
    try {
      await api.deleteAllConvs(botId);
      setConvs([]);
      newChat();
    } catch (e) {
      setNotice(e.message);
    }
  }

  function exportChat() {
    const text = messages
      .filter((m) => m.content)
      .map((m) => `**${m.role === "user" ? "You" : cfg.display_name}:** ${m.content}`)
      .join("\n\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    a.download = `${cfg.display_name}-chat.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function onKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  const visible = messages.filter((m) => m.content || m.pending || m.error);
  const last = visible[visible.length - 1];
  const label =
    cfg.assistant_type === "romantic" ? `Romantic AI · ${cfg.relationship_persona}` : "Personal Assistant";
  const greetingAt = new Date().toISOString();

  return (
    <div className="chat-app">
      <header className="topbar">
        <div className="left">
          <button className="btn ghost sm menu-btn" onClick={() => setSideOpen((o) => !o)} aria-label="Toggle sidebar">
            ☰
          </button>
          <button className="btn ghost sm" onClick={onBack}>← Back</button>
          <span className="title">🤖 {APP_NAME}</span>
        </div>
        <Clock />
        <div className="right">{DEVELOPER}</div>
      </header>

      <div className="chat-layout">
        <Sidebar
          botId={botId}
          cfg={cfg}
          convs={convs}
          convId={convId}
          open={sideOpen}
          canExport={visible.length > 0}
          canMemory={cfg.memory_mode === "long_term"}
          onNew={newChat}
          onOpen={openConv}
          onDelete={removeConv}
          onDeleteAll={removeAll}
          onSettings={onSettings}
          onMemory={() => setMemOpen(true)}
          onExport={exportChat}
        />
        <div className={`scrim ${sideOpen ? "on" : ""}`} onClick={() => setSideOpen(false)} />

        <section className="main">
          <div className="main-head">
            <strong>🤖 {cfg.display_name}</strong>
            <div className="meta-chips">
              <span className="badge">{label}</span>
              <span className="badge">{MODE_LABEL[cfg.memory_mode]}</span>
              <span className="badge">{cfg.model}</span>
              <small>Chat: {convId ? convId.slice(0, 8) : "new"}</small>
            </div>
          </div>

          <div className="messages" ref={listRef} onScroll={onScroll} aria-live="polite">
            {loading && <p className="muted center-text">Loading…</p>}

            {!loading && visible.length === 0 && (
              <>
                <span className="date-pill">{dayOf(greetingAt)}</span>
                <div className="msg bot">
                  <div className="bubble">
                    <span className="who">{cfg.display_name}</span>
                    {cfg.greeting || `Hi, I'm ${cfg.display_name}. What's on your mind today?`}
                  </div>
                </div>
              </>
            )}

            {visible.map((m, i) => {
              const stamp = m.created_at;
              const showDate = stamp && (i === 0 || dayOf(visible[i - 1].created_at) !== dayOf(stamp));
              return (
                <Fragment key={m.id || m.key}>
                  {showDate && <span className="date-pill">{dayOf(stamp)}</span>}
                  <div className={`msg ${m.role === "user" ? "me" : "bot"}`}>
                    <div className={`bubble ${m.error ? "failed" : ""}`}>
                      <span className="who">{m.role === "user" ? "You" : cfg.display_name}</span>
                      {m.content ? <Markdown text={m.content} /> : m.pending ? <span className="dots">Thinking…</span> : null}
                      {m.error && (
                        <div className="row">
                          <span className="error">{m.error}</span>
                          <button className="btn ghost sm" onClick={() => retry(m)} disabled={busy}>Retry</button>
                        </div>
                      )}
                      {stamp && <span className="time">{timeOf(stamp)}</span>}
                    </div>
                    {m.role === "assistant" && m.content && !m.pending && (
                      <div className="row actions">
                        <button className="link" onClick={() => navigator.clipboard.writeText(m.content)}>Copy</button>
                        {i === visible.length - 1 && !busy && !m.error && (
                          <button className="link" onClick={() => run({ regenerate: true })}>Regenerate</button>
                        )}
                      </div>
                    )}
                  </div>
                </Fragment>
              );
            })}
            {notice && <p className="error" role="alert">{notice}</p>}
          </div>

          <footer className="composer">
            <div className="row grow">
              <textarea
                rows={1}
                value={input}
                placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
                aria-label="Message"
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                maxLength={4000}
              />
              {busy ? (
                <button className="btn danger" onClick={() => abortRef.current?.abort()}>Stop</button>
              ) : (
                <button className="btn grad" onClick={send} disabled={!input.trim() || last?.pending}>Send</button>
              )}
            </div>
            <small className="muted">
              {cfg.display_name} is an AI, not a real person. · {APP_LABEL}
            </small>
          </footer>
        </section>
      </div>

    {memOpen && <MemoryModal botId={botId} cfg={cfg} onClose={() => setMemOpen(false)} />}
    </div>
  );
}