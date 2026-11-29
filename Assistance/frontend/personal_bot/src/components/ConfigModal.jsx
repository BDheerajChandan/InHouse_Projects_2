// frontend/personal_bot/src/components/ConfigModal.jsx
import { useEffect, useState } from "react";
import { api } from "../services/api";
import { MODE_INFO, MODE_LABEL } from "../utils/constants";

const NAMES = { assistant: "Nova", Girlfriend: "Aria", Boyfriend: "Aiden" };
const EMPTY = { chat: [], embedding: [], source: "" };

function Tabs({ value, onChange, items }) {
  return (
    <div className="tabs" role="tablist">
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          className={value === id ? "on" : ""}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function ConfigModal({ options, initial, saving, error, onSave, onCancel }) {
  const tb = options.token_budget || { min: 500, max: 32000, default: 3000 };

  const [type, setType] = useState(initial?.assistant_type || "assistant");
  const [persona, setPersona] = useState(initial?.relationship_persona || "");
  const [traits, setTraits] = useState({
    assistant: initial?.assistant_type === "assistant" ? initial.personality_traits : [],
    romantic: initial?.assistant_type === "romantic" ? initial.personality_traits : [],
  });
  const [style, setStyle] = useState(initial?.conversation_style || options.styles[0]);
  const [name, setName] = useState(initial?.display_name || NAMES.assistant);
  const [nameTouched, setNameTouched] = useState(!!initial);
  const [language, setLanguage] = useState(initial?.preferred_language || "English");
  const [length, setLength] = useState(initial?.response_length || "Balanced");
  const [greeting, setGreeting] = useState(initial?.greeting || "");
  const [prompt, setPrompt] = useState(initial?.custom_prompt || "");
  const [userPrompt, setUserPrompt] = useState(initial?.user_prompt || "");
  const [mode, setMode] = useState(initial?.memory_mode || "session");
  const [budget, setBudget] = useState(initial?.token_budget || tb.default);
  const [adult, setAdult] = useState(initial?.adult_confirmed || false);
  const [errs, setErrs] = useState([]);

  const [providers, setProviders] = useState([]);
  const [provider, setProvider] = useState(initial?.provider || "");
  const [keySource, setKeySource] = useState(initial?.key_source || "env");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [ollamaMode, setOllamaMode] = useState(initial?.ollama_mode || "local");
  const [baseUrl, setBaseUrl] = useState(initial?.base_url || "");
  const [model, setModel] = useState(initial?.model || "");
  const [embedModel, setEmbedModel] = useState(initial?.embedding_model || "");
  const [models, setModels] = useState(EMPTY);
  const [mState, setMState] = useState({ loading: false, error: "" });

  const romantic = type === "romantic";
  const traitList = romantic ? options.romantic_traits : options.assistant_traits;
  const selected = traits[type];

  const active = providers.find((p) => p.id === provider);
  const isOllama = !!active?.ollama;
  const local = isOllama && ollamaMode === "local";
  const custom = isOllama ? !local : keySource === "custom";
  const savedKey = !!initial?.has_key && initial?.provider === provider && initial?.key_source === "custom";
  const envReady = !!active && !isOllama && active.env_configured;
  const ready = !!active && (local || (custom ? (isOllama ? !!baseUrl.trim() : !!apiKey.trim() || savedKey) : envReady));

  const chatOptions = model && !models.chat.includes(model) ? [model, ...models.chat] : models.chat;
  const embedOptions =
    embedModel && !models.embedding.includes(embedModel) ? [embedModel, ...models.embedding] : models.embedding;

  useEffect(() => {
    api
      .providers()
      .then((list) => {
        setProviders(list);
        setProvider((cur) => cur || list[0]?.id || "");
      })
      .catch((e) => setMState({ loading: false, error: e.message }));
  }, []);

  function loadModels(refresh = false) {
    if (!provider) return;
    setMState({ loading: true, error: "" });
    api
      .models({
        provider,
        key_source: custom ? "custom" : "env",
        api_key: apiKey.trim(),
        ollama_mode: isOllama ? ollamaMode : "local",
        base_url: baseUrl.trim(),
        bot_id: initial?.id || null,
        refresh,
      })
      .then((res) => {
        const m = { chat: res.chat || [], embedding: res.embedding || [], source: res.source || "" };
        setModels(m);
        setModel((cur) => (m.chat.includes(cur) ? cur : m.chat[0] || cur));
        setEmbedModel((cur) => (m.embedding.includes(cur) ? cur : ""));
        setMState({ loading: false, error: m.chat.length ? "" : "No chat models found." });
      })
      .catch((e) => {
        setModels(EMPTY);
        setMState({ loading: false, error: e.message });
      });
  }

  useEffect(() => {
    if (ready) loadModels(false);
    else setModels(EMPTY);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, ollamaMode, keySource, providers.length]);

  function chooseProvider(id) {
    setProvider(id);
    setKeySource("env");
    setApiKey("");
    setOllamaMode("local");
    setBaseUrl("");
    setModel("");
    setEmbedModel("");
    setModels(EMPTY);
  }

  function chooseType(t) {
    setType(t);
    if (!nameTouched) setName(t === "assistant" ? NAMES.assistant : persona ? NAMES[persona] : name);
  }

  function choosePersona(p) {
    setPersona(p);
    if (!nameTouched) setName(NAMES[p]);
  }

  function toggle(t) {
    setTraits((s) => ({
      ...s,
      [type]: s[type].includes(t) ? s[type].filter((x) => x !== t) : [...s[type], t],
    }));
  }

  function reset() {
    setType("assistant");
    setPersona("");
    setTraits({ assistant: [], romantic: [] });
    setStyle(options.styles[0]);
    setName(NAMES.assistant);
    setNameTouched(false);
    setLanguage("English");
    setLength("Balanced");
    setGreeting("");
    setPrompt("");
    setUserPrompt("");
    setMode("session");
    setBudget(tb.default);
    setAdult(false);
    setModel(models.chat[0] || "");
    setEmbedModel("");
    setErrs([]);
  }

  function submit(e, openChat = false) {
    e.preventDefault();
    const list = [];
    const budgetNum = Number(budget);
    if (romantic && !persona) list.push("Choose Girlfriend or Boyfriend.");
    if (romantic && !adult) list.push("Confirm you are 18 or older to use romantic mode.");
    if (!selected.length) list.push("Select at least one personality trait.");
    if (!name.trim()) list.push("Enter a name for your companion.");
    if (!provider) list.push("Choose an AI provider.");
    if (provider && !local) {
      if (isOllama && !baseUrl.trim()) list.push("Enter the Ollama server URL.");
      if (!isOllama && custom && !apiKey.trim() && !savedKey) list.push("Enter an API key or switch to the Dynamic tab.");
      if (!isOllama && !custom && !envReady) list.push(`${active?.env_var} is not set in backend/.env.`);
    }
    if (!model) list.push("Choose a model.");
    if (!Number.isInteger(budgetNum) || budgetNum < tb.min || budgetNum > tb.max)
      list.push(`Token budget must be between ${tb.min} and ${tb.max}.`);
    setErrs(list);
    if (list.length) return;
    onSave({
      assistant_type: type,
      relationship_persona: romantic ? persona : null,
      display_name: name.trim(),
      personality_traits: selected,
      conversation_style: style,
      preferred_language: language.trim() || "English",
      response_length: length,
      greeting: greeting.trim(),
      custom_prompt: prompt.trim(),
      user_prompt: userPrompt.trim(),      
      provider,
      model,
      embedding_model: embedModel,
      key_source: custom ? "custom" : "env",
      api_key: custom ? apiKey.trim() : "",
      ollama_mode: isOllama ? ollamaMode : "local",
      base_url: isOllama && !local && custom ? baseUrl.trim() : "",
      token_budget: budgetNum,
      memory_mode: mode,
      adult_confirmed: romantic && adult,
    }, openChat);
  }

  const keyInput = (label, optional) => (
    <label className="field">
      {label}
      <div className="row grow">
        <input
          type={showKey ? "text" : "password"}
          value={apiKey}
          autoComplete="new-password"
          placeholder={savedKey ? `Saved key ${initial.key_preview} — leave blank to keep` : optional ? "Optional" : "Paste your API key"}
          onChange={(e) => setApiKey(e.target.value)}
        />
        <button type="button" className="btn ghost sm" onClick={() => setShowKey((s) => !s)}>
          {showKey ? "Hide" : "Show"}
        </button>
      </div>
      <small>Stored on the server and never shown again.</small>
    </label>
  );

  return (
    <div className="backdrop">
      <form className="modal" onSubmit={submit} aria-labelledby="cfg-title">
        <h1 id="cfg-title">{initial ? "Edit bot" : "Create new bot"}</h1>

        <fieldset>
          <legend>Assistant type</legend>
          <div className="cards">
            <label className="card">
              <input type="radio" name="type" checked={!romantic} onChange={() => chooseType("assistant")} />
              <span className="card-body">
                <strong>🧭 Personal Assistant</strong>
                <small>Motivation, emotional support, everyday guidance, productivity, learning and career growth.</small>
              </span>
            </label>
            <label className="card">
              <input type="radio" name="type" checked={romantic} onChange={() => chooseType("romantic")} />
              <span className="card-body">
                <strong>💞 Romantic AI Companion</strong>
                <small>A customizable AI that talks with a fictional romantic persona you choose.</small>
              </span>
            </label>
          </div>
        </fieldset>

        {romantic && (
          <fieldset>
            <legend>Persona</legend>
            <div className="row">
              {options.personas.map((p) => (
                <label key={p} className="radio">
                  <input type="radio" name="persona" checked={persona === p} onChange={() => choosePersona(p)} />
                  {p}
                </label>
              ))}
            </div>
            <label className="radio check">
              <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
              I confirm I am 18 or older. I understand this is a fictional AI persona, not a real person.
            </label>
          </fieldset>
        )}

        <label className="field">
          Companion name
          <input
            value={name}
            maxLength={40}
            onChange={(e) => {
              setName(e.target.value);
              setNameTouched(true);
            }}
          />
        </label>

        <fieldset>
          <legend>AI provider & model</legend>
          <div className="stack">
            <label className="field">
              Provider
              <select value={provider} onChange={(e) => chooseProvider(e.target.value)}>
                <option value="" disabled>
                  Select provider…
                </option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            {isOllama && (
              <Tabs
                value={ollamaMode}
                onChange={setOllamaMode}
                items={[
                  ["local", "Local"],
                  ["server", "Server"],
                ]}
              />
            )}

            {local && (
              <small>
                Uses Ollama on the machine running the backend ({active.local_url}). Models are read with{" "}
                <code>ollama list</code>. No API key or internet needed.
              </small>
            )}

            {provider && !local && (
              <>
                {isOllama ? (
                  <>
                    <label className="field">
                      Ollama server URL
                      <input value={baseUrl} placeholder="http://192.168.1.10:11434" onChange={(e) => setBaseUrl(e.target.value)} />
                    </label>
                    {keyInput("API key (optional)", true)}
                  </>
                ) : (
                  <>
                    <Tabs
                      value={keySource}
                      onChange={setKeySource}
                      items={[
                        ["custom", "Static"],
                        ["env", "Dynamic"],
                      ]}
                    />
                    {custom ? (
                      keyInput("API key", false)
                    ) : (
                      <small>
                        {active?.env_configured
                          ? `Using ${active.env_var} from backend/.env: ${active.key_preview}`
                          : `${active?.env_var} is not set in backend/.env. Add it there or use the Static tab.`}
                      </small>
                    )}
                  </>
                )}
              </>
            )}

            <label className="field">
              Chat model
              <select value={model} onChange={(e) => setModel(e.target.value)} disabled={!provider || mState.loading}>
                {!chatOptions.length && (
                  <option value="">{mState.loading ? "Loading models…" : "No models loaded"}</option>
                )}
                {chatOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            {(embedOptions.length > 0 || mState.loading) && (
              <label className="field">
                Embedding model (optional)
                <select value={embedModel} onChange={(e) => setEmbedModel(e.target.value)} disabled={mState.loading}>
                  <option value="">None (keyword matching)</option>
                  {embedOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <small>Used only with long-term memory for semantic search.</small>
              </label>
            )}

            <div className="row">
              <button type="button" className="btn ghost sm" disabled={!ready || mState.loading} onClick={() => loadModels(true)}>
                {mState.loading ? "Loading…" : local ? "Load local models (ollama list)" : "Fetch models"}
              </button>
              {!mState.loading && !mState.error && models.source && (
                <small>
                  {models.chat.length} chat · {models.embedding.length} embedding ·{" "}
                  {models.source === "cli" ? "from ollama list" : "from API"}
                </small>
              )}
              {mState.error && <span className="error">{mState.error}</span>}
            </div>
            {local && !mState.loading && !models.chat.length && (
              <small>Pull a model first, e.g. ollama pull llama3.2 and ollama pull nomic-embed-text</small>
            )}
          </div>
        </fieldset>

        <label className="field">
          System prompt (optional)
          <textarea
            rows={4}
            maxLength={1500}
            value={prompt}
            placeholder="How the bot should behave. e.g. Talk like a close friend, keep messages short, call me Dheeraj."
            onChange={(e) => setPrompt(e.target.value)}
          />
          <small>{prompt.length}/1500 · Added to the bot's system instructions on every request.</small>
        </label>

        <label className="field">
          User prompt template (optional)
          <textarea
            rows={3}
            maxLength={1000}
            value={userPrompt}
            placeholder="Applied to every message you send. Use {message} for your text, e.g. Answer in 3 bullet points: {message}"
            onChange={(e) => setUserPrompt(e.target.value)}
          />
          <small>{userPrompt.length}/1000 · Without {"{message}"} the text is added before your message.</small>
        </label>

        <fieldset>
          <legend>Personality traits</legend>
          <div className="chips">
            {traitList.map((t) => (
              <label key={t} className="chip">
                <input type="checkbox" checked={selected.includes(t)} onChange={() => toggle(t)} />
                <span>{t}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Conversation style</legend>
          <div className="chips">
            {options.styles.map((s) => (
              <label key={s} className="chip">
                <input type="radio" name="style" checked={style === s} onChange={() => setStyle(s)} />
                <span>{s}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Memory</legend>
          <div className="stack">
            {options.memory_modes.map((m) => (
              <label key={m} className="radio">
                <input type="radio" name="memory" checked={mode === m} onChange={() => setMode(m)} />
                <span>
                  <strong>{MODE_LABEL[m]}</strong>
                  <small className="block">{MODE_INFO[m]}</small>
                </span>
              </label>
            ))}
            {mode !== "disabled" && (
              <label className="field">
                Token budget (max conversation history per reply)
                <input
                  type="number"
                  min={tb.min}
                  max={tb.max}
                  step={100}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                />
                <small>
                  {tb.min}–{tb.max} tokens
                </small>
              </label>
            )}
          </div>
        </fieldset>

        <details>
          <summary>Advanced settings</summary>
          <div className="stack pad">
            <label className="field">
              Preferred language
              <input value={language} maxLength={30} onChange={(e) => setLanguage(e.target.value)} />
            </label>
            <label className="field">
              Response length
              <select value={length} onChange={(e) => setLength(e.target.value)}>
                {options.lengths.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Greeting message (optional)
              <input value={greeting} maxLength={300} placeholder="Hey, how was your day?" onChange={(e) => setGreeting(e.target.value)} />
            </label>
            <button type="button" className="btn ghost" onClick={reset}>
              Reset configuration
            </button>
          </div>
        </details>

        {[...errs, ...(error ? [error] : [])].map((m) => (
          <p key={m} className="error" role="alert">
            {m}
          </p>
        ))}

        <div className="row end">
          {onCancel && (
            <button type="button" className="btn ghost" onClick={onCancel}>
              Cancel
            </button>
          )}
          {!initial && (
            <button type="button" className="btn" disabled={saving} onClick={(e) => submit(e, true)}>
              Save & open chat
            </button>
          )}
          <button className="btn primary" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
