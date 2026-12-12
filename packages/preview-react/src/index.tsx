"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { DetectionResult, PreviewEvent, Project } from "@openverb/preview-core";
import { toZip } from "@openverb/preview-importer";

export type Viewport = "desktop" | "tablet" | "mobile";
const WIDTHS: Record<Viewport, string> = { desktop: "100%", tablet: "820px", mobile: "390px" };

export type PreviewStatus = "idle" | "starting" | "ready" | "error" | "stopped";

export interface PreviewSessionState {
  status: PreviewStatus;
  events: PreviewEvent[];
  detection: DetectionResult | null;
  url: string | null;
  sessionId: string | null;
  adapter: string | null;
  error: string | null;
}

const initial: PreviewSessionState = { status: "idle", events: [], detection: null, url: null, sessionId: null, adapter: null, error: null };

/**
 * Client hook that talks to an OpenPreview server endpoint.
 * POST {endpoint} (zip body) → NDJSON stream of PreviewEvents.
 * POST {endpoint}/stop { sessionId, adapter }.
 */
export function usePreviewSession(endpoint = "/api/sessions") {
  const [state, setState] = useState<PreviewSessionState>(initial);
  const abortRef = useRef<AbortController | null>(null);
  const current = useRef<{ sessionId: string | null; adapter: string | null }>({ sessionId: null, adapter: null });

  const stop = useCallback(async () => {
    abortRef.current?.abort();
    const { sessionId, adapter } = current.current;
    current.current = { sessionId: null, adapter: null };
    if (sessionId) {
      await fetch(`${endpoint}/stop`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionId, adapter }) }).catch(() => {});
    }
    setState((s) => ({ ...s, status: s.status === "idle" ? "idle" : "stopped", url: null, sessionId: null }));
  }, [endpoint]);

  const start = useCallback(async (project: Project, opts: { adapter?: string; env?: Record<string, string> } = {}) => {
    await stop();
    const ac = new AbortController();
    abortRef.current = ac;
    setState({ ...initial, status: "starting" });
    const push = (e: PreviewEvent) =>
      setState((s) => {
        const next = { ...s, events: [...s.events, e] };
        if (e.type === "detected") next.detection = e.detection;
        if (e.type === "ready") Object.assign(next, { status: "ready", url: e.url, sessionId: e.sessionId, adapter: e.adapter });
        if (e.type === "error") Object.assign(next, { status: "error", error: e.message });
        return next;
      });
    try {
      const qs = new URLSearchParams({ name: project.name, ...(opts.adapter ? { adapter: opts.adapter } : {}) });
      const res = await fetch(`${endpoint}?${qs}`, {
        method: "POST",
        headers: { "content-type": "application/zip", ...(opts.env ? { "x-openpreview-env": btoa(JSON.stringify(opts.env)) } : {}) },
        body: toZip(project.files) as BodyInit,
        signal: ac.signal,
      });
      if (!res.ok || !res.body) throw new Error(`Server error: HTTP ${res.status} ${await res.text().catch(() => "")}`);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const ev = JSON.parse(line) as PreviewEvent;
          if (ev.type === "ready") current.current = { sessionId: ev.sessionId, adapter: ev.adapter };
          push(ev);
        }
      }
    } catch (e) {
      if (!ac.signal.aborted) push({ type: "error", message: (e as Error).message, at: Date.now() });
    }
  }, [endpoint, stop]);

  useEffect(() => () => { void stop(); }, [stop]);

  return { ...state, start, stop };
}

export interface OpenPreviewProps {
  url: string | null;
  viewport?: Viewport;
  /** Bump to force-reload the iframe. */
  reloadKey?: number;
  className?: string;
  style?: CSSProperties;
  placeholder?: React.ReactNode;
  title?: string;
}

/**
 * Isolated preview frame. The site runs on its own origin (sandbox URL), so the host
 * application's CSS/theme can never leak into it.
 */
export function OpenPreview({ url, viewport = "desktop", reloadKey = 0, className, style, placeholder, title = "Website preview" }: OpenPreviewProps) {
  return (
    <div className={className} style={{ display: "flex", justifyContent: "center", width: "100%", height: "100%", ...style }}>
      {url ? (
        <iframe
          key={`${url}#${reloadKey}`}
          data-testid="openpreview-frame"
          title={title}
          src={url}
          style={{ width: WIDTHS[viewport], maxWidth: "100%", height: "100%", border: 0, background: "#fff", colorScheme: "normal", transition: "width .35s cubic-bezier(.2,.8,.2,1)" }}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads"
          allow="clipboard-read; clipboard-write; fullscreen"
        />
      ) : (
        placeholder ?? null
      )}
    </div>
  );
}
