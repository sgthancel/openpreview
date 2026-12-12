"use client";
import { useEffect, useMemo, useState } from "react";
import { fillPrompt, type AgentPrompt } from "../lib/agent-prompt";

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API is blocked in some embedded/insecure contexts: fall back to a hidden textarea.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** "Test prompt" dialog: a copy-paste prompt for other coding agents, built from fixtures/community/AGENT_PROMPT.md. */
export function PromptDialog({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<AgentPrompt | null>(null);
  const [error, setError] = useState("");
  const [stack, setStack] = useState("");
  const [idea, setIdea] = useState("");
  const [hooks, setHooks] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/agent-prompt")
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(await r.text()))))
      .then(setData)
      .catch((e) => setError((e as Error).message || "Could not load the prompt."));
  }, []);

  const text = useMemo(
    () => (data ? fillPrompt(hooks ? data.prompt : data.naturalPrompt, stack, idea) : ""),
    [data, hooks, stack, idea],
  );
  useEffect(() => setCopied(false), [text]);

  const onCopy = async () => {
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal wide" id="prompt-dialog" onClick={(e) => e.stopPropagation()}>
        <h3>Test prompt for other coding agents</h3>
        <p>
          Paste this into Cursor, Claude, ChatGPT, Gemini, Manus or any other agent. Import what it builds
          here, or drop it into <code>fixtures/community/</code> to add it to the test suite.
        </p>
        {error && <p className="l-error">{error}</p>}
        {data && (
          <>
            <div className="prompt-controls">
              <label>
                <span>Stack</span>
                <select id="prompt-stack" className="select" value={stack} onChange={(e) => setStack(e.target.value)}>
                  <option value="">Choose a stack… (or leave blank)</option>
                  {data.stacks.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
                </select>
              </label>
              <label>
                <span>App idea</span>
                <select id="prompt-idea" className="select" value={idea} onChange={(e) => setIdea(e.target.value)}>
                  <option value="">Choose an idea… (or leave blank)</option>
                  {data.ideas.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
                </select>
              </label>
              <button id="prompt-random" className="btn" onClick={() => { setStack(pick(data.stacks).name); setIdea(pick(data.ideas).name); }}>
                Surprise me
              </button>
            </div>
            <label className="prompt-hooks">
              <input id="prompt-hooks" type="checkbox" checked={hooks} onChange={(e) => setHooks(e.target.checked)} />
              <span>
                Include test hooks <small>(checks styling, clicks, navigation, assets, API; untick for a natural build that gets only a smoke test)</small>
              </span>
            </label>
            <textarea id="prompt-text" className="prompt-text" readOnly value={text} onFocus={(e) => e.currentTarget.select()} />
          </>
        )}
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Close</button>
          <button id="prompt-copy" className="btn primary" disabled={!text} onClick={onCopy}>{copied ? "Copied ✓" : "Copy prompt"}</button>
        </div>
      </div>
    </div>
  );
}
