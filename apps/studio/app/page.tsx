"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PreviewStep, Project } from "@openverb/preview-core";
import { buildTree, fromFileList, fromZip, type TreeNode } from "@openverb/preview-importer";
import { OpenPreview, usePreviewSession, type Viewport } from "@openverb/preview-react";
import { PromptDialog } from "./prompt-dialog";

const STEP_LABELS: [PreviewStep, string][] = [
  ["detect", "Detect framework"],
  ["create_sandbox", "Create isolated sandbox"],
  ["upload", "Upload project files"],
  ["install", "Install dependencies"],
  ["start", "Start native dev server"],
  ["ready", "Preview ready"],
];

const I = {
  folder: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>,
  zip: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M10 9h1M10 12h1M10 15h1" /></svg>,
  git: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="6" cy="6" r="2.5" /><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="8" r="2.5" /><path d="M6 8.5v7M18 10.5a6 6 0 0 1-6 6H8.5" /></svg>,
  box: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5M12 13v8" /></svg>,
  refresh: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>,
  restart: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 3l14 9-14 9z" /></svg>,
  stop: <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>,
  full: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>,
  ext: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" /></svg>,
  desktop: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>,
  tablet: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M11 18h2" /></svg>,
  mobile: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M11 18h2" /></svg>,
  prompt: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="3" width="8" height="4" rx="1" /><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2M8 12h8M8 16h5" /></svg>,
  lock: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>,
};

function Tree({ nodes, depth = 0 }: { nodes: TreeNode[]; depth?: number }) {
  return (
    <>
      {nodes.map((n) => <TreeItem key={n.path} node={n} depth={depth} />)}
    </>
  );
}
function TreeItem({ node, depth }: { node: TreeNode; depth: number }) {
  const [open, setOpen] = useState(depth < 1 && node.name !== "public");
  return (
    <>
      <div className={`node ${node.dir ? "dir" : ""}`} style={{ paddingLeft: 8 + depth * 14 }} onClick={() => node.dir && setOpen(!open)}>
        <span style={{ width: 10, opacity: 0.6, fontSize: 10 }}>{node.dir ? (open ? "▾" : "▸") : ""}</span>
        <span>{node.dir ? "📁" : "📄"}</span>
        <span>{node.name}</span>
      </div>
      {node.dir && open && node.children && <Tree nodes={node.children} depth={depth + 1} />}
    </>
  );
}

interface Sample { name: string; title: string; category: string }

export default function Studio() {
  const session = usePreviewSession("/api/sessions");
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(-1);
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [reloadKey, setReloadKey] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(true);
  const [modal, setModal] = useState<null | "github" | "samples" | "prompt">(null);
  const [ghUrl, setGhUrl] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [adapters, setAdapters] = useState<{ name: string; available: boolean }[]>([]);
  const [adapter, setAdapter] = useState<string>("");
  const [dragging, setDragging] = useState(false);
  const folderInput = useRef<HTMLInputElement>(null);
  const zipInput = useRef<HTMLInputElement>(null);
  const logEnd = useRef<HTMLDivElement>(null);

  const active = projects[activeIdx] ?? null;
  const tree = useMemo(() => (active ? buildTree(active.files.map((f) => f.path)) : []), [active]);

  useEffect(() => {
    fetch("/api/import").then((r) => r.json()).then((d) => setAdapters(d.adapters ?? [])).catch(() => {});
    fetch("/api/fixtures").then((r) => (r.ok ? r.json() : [])).then(setSamples).catch(() => {});
  }, []);
  useEffect(() => { logEnd.current?.scrollIntoView({ block: "end" }); }, [session.events.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (setFullscreen(false), setModal(null));
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const launch = useCallback((p: Project) => {
    setProjects((ps) => {
      const next = [p, ...ps.filter((x) => x !== p)].slice(0, 20);
      return next;
    });
    setActiveIdx(0);
    setReloadKey(0);
    void session.start(p, { adapter: adapter || undefined });
  }, [session, adapter]);

  const guard = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try { await fn(); } catch (e) { alert((e as Error).message); } finally { setBusy(null); }
  };

  const onFolder = (files: FileList | null) => files?.length && guard("folder", async () => launch(await fromFileList(files)));
  const onZip = (files: FileList | null) => {
    const f = files?.[0];
    if (f) void guard("zip", async () => { const p = fromZip(new Uint8Array(await f.arrayBuffer()), f.name.replace(/\.zip$/i, "")); launch(p); });
  };
  const onGithub = () => guard("github", async () => {
    const res = await fetch(`/api/import?github=${encodeURIComponent(ghUrl)}`);
    if (!res.ok) throw new Error(await res.text());
    const p = fromZip(new Uint8Array(await res.arrayBuffer()), res.headers.get("x-project-name") ?? "repo");
    p.source = "github";
    setModal(null);
    launch(p);
  });
  const onSample = (s: Sample) => guard("sample", async () => {
    const res = await fetch(`/api/fixtures?name=${encodeURIComponent(s.name)}`);
    if (!res.ok) throw new Error("Sample not available");
    setModal(null);
    launch(fromZip(new Uint8Array(await res.arrayBuffer()), s.name.split("/").pop()!));
  });

  // Drag & drop: folders (via webkitGetAsEntry) or a ZIP.
  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const items = Array.from(e.dataTransfer.items);
    const first = e.dataTransfer.files[0];
    if (first && /\.zip$/i.test(first.name)) return onZip(e.dataTransfer.files);
    const files: File[] = [];
    const walk = async (entry: any, prefix: string): Promise<void> => {
      if (entry.isFile) {
        const file: File = await new Promise((res, rej) => entry.file(res, rej));
        Object.defineProperty(file, "relativePath", { value: prefix + file.name });
        files.push(file);
      } else if (entry.isDirectory) {
        if (/^(node_modules|\.git|\.next|dist)$/.test(entry.name)) return;
        const reader = entry.createReader();
        let batch: any[];
        do {
          batch = await new Promise((res, rej) => reader.readEntries(res, rej));
          for (const c of batch) await walk(c, prefix + entry.name + "/");
        } while (batch.length);
      }
    };
    await guard("folder", async () => {
      for (const it of items) { const en = it.webkitGetAsEntry?.(); if (en) await walk(en, ""); }
      if (files.length) launch(await fromFileList(files));
    });
  };

  const stepState = (step: PreviewStep) => {
    let s: "pending" | "start" | "done" | "fail" = "pending";
    let msg = "";
    for (const e of session.events) if (e.type === "step" && e.step === step) { s = e.status; msg = e.message ?? msg; }
    return { s, msg };
  };
  const lastError = [...session.events].reverse().find((e) => e.type === "error");
  const logLines = session.events.filter((e) => e.type === "log" || e.type === "step" || e.type === "error");

  return (
    <div className="app" onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)} onDrop={onDrop}>
      <header className="header">
        <div className="brand">
          <div className="logo">{I.box}</div>
          OpenPreview <small>Studio</small>
        </div>
        <span id="status-pill" className={`pill ${session.status}`}><span className="dot" />{session.status}</span>
        {session.detection && <span className="pill hide-sm" style={{ textTransform: "none" }}>{session.detection.label}</span>}
        <div className="spacer" />
        <select id="runtime-select" className="select hide-sm" value={adapter} onChange={(e) => setAdapter(e.target.value)} title="Runtime adapter">
          <option value="">Runtime: auto</option>
          {adapters.map((a) => <option key={a.name} value={a.name} disabled={!a.available}>{a.name}{a.available ? "" : " (unavailable)"}</option>)}
        </select>
        <button id="import-folder" className="btn" disabled={!!busy} onClick={() => folderInput.current?.click()}>{I.folder}<span className="hide-sm">Import folder</span></button>
        <button id="import-zip" className="btn" disabled={!!busy} onClick={() => zipInput.current?.click()}>{I.zip}<span className="hide-sm">Import ZIP</span></button>
        <button id="import-github" className="btn" disabled={!!busy} onClick={() => setModal("github")}>{I.git}<span className="hide-sm">Import repo</span></button>
        <button id="open-prompt" className="btn" onClick={() => setModal("prompt")} title="Copy a prompt that makes another coding agent build a test site">{I.prompt}<span className="hide-sm">Test prompt</span></button>
        {samples.length > 0 && <button id="open-samples" className="btn primary" disabled={!!busy} onClick={() => setModal("samples")}>{I.box}<span className="hide-sm">Samples</span></button>}
        <input ref={folderInput} type="file" hidden multiple {...({ webkitdirectory: "", directory: "" } as any)} onChange={(e) => { onFolder(e.target.files); e.target.value = ""; }} />
        <input ref={zipInput} id="zip-input" type="file" hidden accept=".zip,application/zip" onChange={(e) => { onZip(e.target.files); e.target.value = ""; }} />
      </header>

      <div className="main">
        <aside className="sidebar">
          <div className="section-title">Projects <span>{projects.length || ""}</span></div>
          <div className="projects">
            {projects.length === 0 && <div className="empty-note">Imported websites appear here. Switch between them any time.</div>}
            {projects.map((p, i) => (
              <button key={i} className={`project ${i === activeIdx ? "active" : ""}`} onClick={() => { setActiveIdx(i); void session.start(p, { adapter: adapter || undefined }); }}>
                <span className="name">{p.name}</span>
                <span className="meta">{p.source} · {p.files.length} files</span>
              </button>
            ))}
          </div>
          <div className="section-title">Project files</div>
          <div className="tree" id="file-tree">
            {tree.length ? <Tree nodes={tree} /> : <div className="empty-note">No project loaded.</div>}
          </div>
        </aside>

        <section className="workspace">
          <div className="toolbar">
            <div className="address" id="preview-url">{I.lock}<span>{session.url ?? (session.status === "starting" ? "Starting…" : "Preview /")}</span></div>
            <div className="seg">
              {(["desktop", "tablet", "mobile"] as Viewport[]).map((v) => (
                <button key={v} id={`vp-${v}`} className={`btn icon ${viewport === v ? "active" : ""}`} title={v} onClick={() => setViewport(v)}>{I[v]}</button>
              ))}
            </div>
            <button id="btn-refresh" className="btn icon" title="Refresh" disabled={!session.url} onClick={() => setReloadKey((k) => k + 1)}>{I.refresh}</button>
            <button id="btn-restart" className="btn icon" title="Restart server" disabled={!active || session.status === "starting"} onClick={() => active && session.start(active, { adapter: adapter || undefined })}>{I.restart}</button>
            <button id="btn-stop" className="btn icon" title="Stop" disabled={session.status !== "ready" && session.status !== "starting"} onClick={() => session.stop()}>{I.stop}</button>
            <button id="btn-fullscreen" className="btn icon" title="Fullscreen (Esc to exit)" disabled={!session.url} onClick={() => setFullscreen(true)}>{I.full}</button>
            <button id="btn-open" className="btn icon" title="Open in new tab" disabled={!session.url} onClick={() => session.url && window.open(session.url, "_blank", "noopener")}>{I.ext}</button>
          </div>

          <div className={`stage ${fullscreen ? "fullscreen" : ""}`}>
            <div className="frame-shell">
              {session.status === "ready" && session.url ? (
                <OpenPreview url={session.url} viewport={viewport} reloadKey={reloadKey} />
              ) : session.status === "starting" || session.status === "error" ? (
                <div className="progress">
                  <h2>{session.status === "error" ? "Preview failed" : `Launching ${active?.name ?? "project"}`}</h2>
                  <div className="sub">{session.detection?.label ?? "Analyzing project…"}</div>
                  <ul className="steps">
                    {STEP_LABELS.map(([k, label]) => {
                      const { s, msg } = stepState(k);
                      return (
                        <li key={k} className={`step ${s}`}>
                          <span className="ic">{s === "done" ? "✓" : s === "fail" ? "✕" : ""}</span>
                          {label}
                          {msg && <span className="msg">{msg}</span>}
                        </li>
                      );
                    })}
                  </ul>
                  {lastError && lastError.type === "error" && (
                    <div className="error-card" id="error-card">
                      <strong>{lastError.diagnosis?.summary ?? "Error"}</strong>
                      <div>{lastError.message}</div>
                      {lastError.diagnosis?.hint && <div className="hint">{lastError.diagnosis.hint}</div>}
                    </div>
                  )}
                </div>
              ) : (
                <div className="placeholder">
                  <div className="orb">{I.box}</div>
                  <h1>Preview <em>any</em> website.</h1>
                  <p>Import a project made by Cursor, Claude, ChatGPT, Gemini, Manus — or by hand. OpenPreview detects the framework, runs its native dev server in an isolated sandbox and shows the real site.</p>
                  <div className="actions">
                    <button className="btn primary" onClick={() => folderInput.current?.click()}>{I.folder}Import folder</button>
                    <button className="btn" onClick={() => zipInput.current?.click()}>{I.zip}Import ZIP</button>
                    <button className="btn" onClick={() => setModal("github")}>{I.git}GitHub repo</button>
                    <button className="btn" onClick={() => setModal("prompt")}>{I.prompt}Get a test prompt</button>
                  </div>
                  <p style={{ marginTop: 18, fontSize: 12 }}>…or drop a folder / ZIP anywhere on this window.</p>
                </div>
              )}
            </div>
          </div>

          <div className={`logs ${logsOpen ? "" : "collapsed"}`}>
            <div className="logs-head" onClick={() => setLogsOpen(!logsOpen)}>
              Execution log <span className="badge">{logLines.length} entries</span>
              <div className="spacer" />
              <span>{logsOpen ? "▾" : "▸"}</span>
            </div>
            {logsOpen && (
              <div className="logs-body" id="execution-log">
                {logLines.map((e, i) =>
                  e.type === "log" ? <span key={i} className={`l-${e.level}`}>{e.level === "stdout" || e.level === "stderr" ? e.message : `${e.message}\n`}</span>
                  : e.type === "step" ? <span key={i} className={e.status === "done" ? "l-success" : e.status === "fail" ? "l-error" : "l-info"}>{e.status === "done" ? "✓" : e.status === "fail" ? "✕" : "›"} {e.step}{e.message ? ` — ${e.message}` : ""}{"\n"}</span>
                  : e.type === "error" ? <span key={i} className="l-error">✕ {e.message}{"\n"}</span> : null,
                )}
                <div ref={logEnd} />
              </div>
            )}
          </div>
        </section>
      </div>

      {modal === "github" && (
        <div className="modal-bg" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Import GitHub repository</h3>
            <p>Public repositories: <code>owner/repo</code>, a repo URL, or a <code>/tree/branch/subfolder</code> URL.</p>
            <input id="github-url" className="input" autoFocus placeholder="https://github.com/owner/repo" value={ghUrl} onChange={(e) => setGhUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ghUrl && onGithub()} />
            <div className="modal-actions">
              <button className="btn" onClick={() => setModal(null)}>Cancel</button>
              <button id="github-submit" className="btn primary" disabled={!ghUrl || !!busy} onClick={onGithub}>{busy === "github" ? "Downloading…" : "Import & preview"}</button>
            </div>
          </div>
        </div>
      )}
      {modal === "prompt" && <PromptDialog onClose={() => setModal(null)} />}
      {modal === "samples" && (
        <div className="modal-bg" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Compatibility samples</h3>
            <p>Regression fixtures bundled with OpenPreview. Each is an ordinary, unmodified project.</p>
            <div className="samples">
              {samples.map((s) => (
                <button key={s.name} id={`sample-${s.name.replace("/", "--")}`} className="sample" onClick={() => onSample(s)}>
                  <b>{s.title}</b><span>{s.category || s.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {dragging && <div className="drop-overlay">Drop a project folder or ZIP to preview it</div>}
    </div>
  );
}
