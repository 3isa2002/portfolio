"use client";

import {
  Bot,
  CheckCircle2,
  Cpu,
  Link2,
  Loader2,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Terminal,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";

export type SanadSource = {
  doc_id: string;
  title: string;
  section: string;
  url: string;
  score: number;
  snippet: string;
};

export type SanadToolCall = {
  name: string;
  arguments: Record<string, string>;
  ok?: boolean;
};

export type SanadHandoff = {
  id: string;
  reason: string;
} | null;

export type SanadScenario = {
  id: string;
  label: string;
  question: string;
  answer: string;
  language: "ar" | "en";
  route: string;
  latencyMs: number;
  trace: string[];
  sources: SanadSource[];
  toolCalls: SanadToolCall[];
  handoff: SanadHandoff;
  groundingIssues?: string[];
  keywords?: string[];
};

export type SanadChatDemoProps = {
  scenarios?: SanadScenario[];
  defaultEndpoint?: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  mode: "recorded" | "live";
  trace?: string[];
  sources?: SanadSource[];
  toolCalls?: SanadToolCall[];
  handoff?: SanadHandoff;
  groundingIssues?: string[];
  latencyMs?: number;
};

type HealthPayload = {
  status?: string;
  llm?: { name?: string; reachable?: boolean };
  vector_backend?: string;
  index_chunks?: number;
  tracing?: string;
};

const s = t.demos.sanad;
const GRAPH_NODES = [
  "router",
  "retriever",
  "tool",
  "generator",
  "grounding_checker",
  "responder",
  "handoff",
] as const;

function pickScenario(query: string, scenarios: SanadScenario[]): SanadScenario | undefined {
  const q = query.toLowerCase();
  for (const item of scenarios) {
    if (item.question.toLowerCase() === q) return item;
  }
  let best: SanadScenario | undefined;
  let bestHits = 0;
  for (const item of scenarios) {
    const kws = item.keywords ?? [];
    const hits = kws.filter((k) => q.includes(k.toLowerCase())).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = item;
    }
  }
  return bestHits > 0 ? best : undefined;
}

export default function SanadChatDemo({
  scenarios = [],
  defaultEndpoint = "http://127.0.0.1:8000",
}: SanadChatDemoProps) {
  const [mode, setMode] = useState<"recorded" | "live">("recorded");
  const [endpoint, setEndpoint] = useState(defaultEndpoint);
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthState, setHealthState] = useState<"idle" | "checking" | "connected" | "error">(
    "idle",
  );
  const [healthError, setHealthError] = useState("");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [activeTrace, setActiveTrace] = useState<string[]>(scenarios[0]?.trace ?? []);
  const [conversationId] = useState(() => `portfolio-${Math.random().toString(36).slice(2, 8)}`);

  const initialMessages: ChatMessage[] = scenarios[0]
    ? [
        { id: "init-u", role: "user", text: scenarios[0].question, mode: "recorded" },
        {
          id: "init-a",
          role: "assistant",
          text: scenarios[0].answer,
          mode: "recorded",
          trace: scenarios[0].trace,
          sources: scenarios[0].sources,
          toolCalls: scenarios[0].toolCalls,
          handoff: scenarios[0].handoff,
          groundingIssues: scenarios[0].groundingIssues ?? [],
          latencyMs: scenarios[0].latencyMs,
        },
      ]
    : [];

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function checkHealth(targetUrl = endpoint) {
    const clean = targetUrl.trim().replace(/\/+$/, "");
    setEndpoint(clean);
    setHealthState("checking");
    setHealthError("");
    try {
      const res = await fetch(`${clean}/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as HealthPayload;
      setHealth(payload);
      setHealthState("connected");
      setMode("live");
    } catch (err) {
      setHealth(null);
      setHealthState("error");
      setHealthError(err instanceof Error ? err.message : "Failed to reach backend");
    }
  }

  async function submitQuestion(text: string) {
    const query = text.trim();
    if (!query || sending) return;
    setInput("");
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: query,
      mode,
    };
    setMessages((prev) => [...prev, userMsg]);

    if (mode === "live") {
      setSending(true);
      const t0 = performance.now();
      try {
        const clean = endpoint.trim().replace(/\/+$/, "");
        const res = await fetch(`${clean}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: query, conversation_id: conversationId }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = (await res.json()) as {
          answer?: string;
          sources?: SanadSource[];
          handoff?: SanadHandoff;
          tool_calls?: SanadToolCall[];
          trace?: string[];
          grounding_issues?: string[];
        };
        const elapsed = Math.round(performance.now() - t0);
        const traceList = payload.trace ?? [];
        setActiveTrace(traceList);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: payload.answer ?? "",
            mode: "live",
            trace: traceList,
            sources: payload.sources ?? [],
            toolCalls: payload.tool_calls ?? [],
            handoff: payload.handoff ?? null,
            groundingIssues: payload.grounding_issues ?? [],
            latencyMs: elapsed,
          },
        ]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            text: `${s.liveError} (${err instanceof Error ? err.message : "network error"})`,
            mode: "live",
            trace: ["router", "handoff"],
          },
        ]);
      } finally {
        setSending(false);
      }
      return;
    }

    const matched = pickScenario(query, scenarios);
    if (matched) {
      setActiveTrace(matched.trace);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: matched.answer,
          mode: "recorded",
          trace: matched.trace,
          sources: matched.sources,
          toolCalls: matched.toolCalls,
          handoff: matched.handoff,
          groundingIssues: matched.groundingIssues ?? [],
          latencyMs: matched.latencyMs,
        },
      ]);
      return;
    }

    setActiveTrace(["router"]);
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: s.recordedFallback,
        mode: "recorded",
        trace: ["router"],
      },
    ]);
  }

  return (
    <section aria-label={s.title} className="p-4 sm:p-6">
      {/* Mode + Backend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode("recorded")}
            className={`cursor-pointer rounded-pill border px-3 py-1.5 font-mono text-xs transition-colors ${
              mode === "recorded"
                ? "border-violet bg-violet/20 text-text"
                : "border-line text-dim hover:text-text"
            }`}
          >
            <Sparkles size={12} className="me-1.5 inline" aria-hidden />
            {s.recordedMode}
          </button>
          <button
            type="button"
            onClick={() => setMode("live")}
            className={`cursor-pointer rounded-pill border px-3 py-1.5 font-mono text-xs transition-colors ${
              mode === "live"
                ? "border-cyan bg-cyan/15 text-text"
                : "border-line text-dim hover:text-text"
            }`}
          >
            <Link2 size={12} className="me-1.5 inline" aria-hidden />
            {s.liveMode}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "live" && (
            <>
              <input
                type="url"
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
                aria-label={s.endpointLabel}
                placeholder="http://127.0.0.1:8000"
                className="w-52 rounded-md border border-line bg-bg px-2.5 py-1 font-mono text-xs text-text focus:border-cyan focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void checkHealth()}
                disabled={healthState === "checking"}
                className="cursor-pointer rounded-md border border-cyan/50 bg-cyan/10 px-2.5 py-1 font-mono text-xs text-cyan hover:bg-cyan/20 disabled:opacity-50"
              >
                {healthState === "checking" ? s.checking : s.connect}
              </button>
            </>
          )}
          <span className="font-mono text-[11px] text-dim">
            {mode === "live" ? (
              healthState === "connected" ? (
                <span className="text-ok">
                  {health?.llm?.name ?? "sanad"} · {health?.vector_backend ?? "qdrant"} (
                  {health?.index_chunks ?? 0})
                </span>
              ) : healthState === "error" ? (
                <span className="text-violet-ink">{healthError}</span>
              ) : (
                s.notConnected
              )
            ) : (
              s.recordedBadge
            )}
          </span>
        </div>
      </div>

      {/* Live LangGraph Trace Bar */}
      <div className="mt-4 rounded-card border border-line bg-bg/60 p-3">
        <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px] text-dim">
          <span className="flex items-center gap-1.5">
            <Cpu size={12} className="text-violet-ink" aria-hidden />
            {s.graphLabel}
          </span>
          <span>{activeTrace.length > 0 ? activeTrace.join(" → ") : "idle"}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {GRAPH_NODES.map((node) => {
            const active = activeTrace.includes(node);
            return (
              <span
                key={node}
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                  active
                    ? node === "handoff"
                      ? "border-violet bg-violet/20 text-violet-ink"
                      : "border-cyan/60 bg-cyan/15 text-cyan"
                    : "border-line text-dim/55"
                }`}
              >
                {node}
              </span>
            );
          })}
        </div>
      </div>

      {/* Quick Scenario Pills */}
      {scenarios.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {scenarios.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => void submitQuestion(sc.question)}
              className="cursor-pointer rounded-pill border border-line bg-bg-elev-2 px-3 py-1 text-xs text-dim transition-colors hover:border-violet/60 hover:text-text"
            >
              <Play size={10} className="me-1.5 inline text-cyan" aria-hidden />
              {sc.label}
            </button>
          ))}
        </div>
      )}

      {/* Message Thread */}
      <div
        ref={logRef}
        className="mt-4 max-h-96 space-y-3 overflow-y-auto rounded-card border border-line bg-bg/70 p-4"
        data-lenis-prevent
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col gap-1.5 ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              dir="auto"
              className={`max-w-[90%] rounded-card px-3.5 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "border border-violet/40 bg-violet/15 text-text"
                  : "border border-line bg-bg-elev text-text"
              }`}
            >
              <p className="whitespace-pre-wrap">{m.text}</p>

              {m.toolCalls && m.toolCalls.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line/70 pt-2">
                  {m.toolCalls.map((tc, i) => (
                    <span
                      key={`${tc.name}-${i}`}
                      className="rounded border border-cyan/40 bg-cyan/10 px-2 py-0.5 font-mono text-[11px] text-cyan"
                    >
                      <Terminal size={10} className="me-1 inline" aria-hidden />
                      {tc.name}({Object.values(tc.arguments).join(", ")})
                    </span>
                  ))}
                </div>
              )}

              {m.handoff && (
                <div className="mt-2 flex items-center gap-1.5 border-t border-line/70 pt-2 font-mono text-[11px] text-violet-ink">
                  <ShieldAlert size={12} aria-hidden />
                  <span>
                    Ticket {m.handoff.id} · {m.handoff.reason}
                  </span>
                </div>
              )}

              {m.sources && m.sources.length > 0 && (
                <ul className="mt-2 space-y-1 border-t border-line/70 pt-2 text-xs text-dim">
                  {m.sources.map((src, idx) => (
                    <li
                      key={`${src.doc_id}-${idx}`}
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      <span className="font-mono text-ok">[{idx + 1}]</span>
                      <span className="text-text">{src.title}</span>
                      <span>› {src.section}</span>
                      <span className="font-mono text-[10px]">({src.score.toFixed(2)})</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {m.role === "assistant" && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-dim">
                <Bot size={11} aria-hidden />
                <span>{m.mode === "live" ? "live API" : "recorded v3"}</span>
                {typeof m.latencyMs === "number" && <span>· {m.latencyMs.toFixed(0)} ms</span>}
                {m.groundingIssues && m.groundingIssues.length === 0 && !m.handoff && (
                  <span className="inline-flex items-center gap-1 text-ok">
                    <CheckCircle2 size={10} aria-hidden /> grounded
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
        {sending && (
          <div className="flex items-center gap-2 font-mono text-xs text-cyan">
            <Loader2 size={14} className="animate-spin" aria-hidden />
            <span>{s.waiting}</span>
          </div>
        )}
      </div>

      {/* Input Composer */}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(input);
        }}
      >
        <input
          type="text"
          dir="auto"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={mode === "live" ? s.placeholderLive : s.placeholderRecorded}
          className="min-w-0 flex-1 rounded-card border border-line bg-bg px-3.5 py-2 text-sm text-text placeholder:text-dim focus:border-cyan focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="btn btn-primary cursor-pointer px-4 py-2 text-xs disabled:opacity-50"
        >
          <Send size={13} aria-hidden />
          {s.send}
        </button>
      </form>

      <p className="mt-3 font-mono text-[11px] text-dim">{s.interviewHint}</p>
    </section>
  );
}
