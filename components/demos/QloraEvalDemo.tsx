"use client";

import { Activity, CheckCircle2, XCircle } from "lucide-react";
import { useState } from "react";
import { t } from "@/lib/i18n";

export type LossPoint = {
  step: number;
  epoch: number;
  loss: number;
  acc: number;
  lr?: string;
  best?: boolean;
};

export type EvalComparison = {
  id: string;
  tag: string;
  question: string;
  basePred: string;
  baseBug: string;
  tunedPred: string;
};

export type QloraEvalDemoProps = {
  trainPts?: LossPoint[];
  evalPts?: LossPoint[];
  examples?: EvalComparison[];
};

const s = t.demos.qlora;
const W = 640;
const H = 220;
const PAD = { left: 44, right: 16, top: 18, bottom: 28 };

export default function QloraEvalDemo({
  trainPts = [],
  evalPts = [],
  examples = [],
}: QloraEvalDemoProps) {
  const [chartMode, setChartMode] = useState<"loss" | "acc">("loss");
  const [selectedStep, setSelectedStep] = useState<number>(60);
  const [activeId, setActiveId] = useState<string>(examples[0]?.id ?? "");

  const pw = W - PAD.left - PAD.right;
  const ph = H - PAD.top - PAD.bottom;
  const xMax = 90;
  const yMin = chartMode === "loss" ? 0.3 : 0.6;
  const yMax = chartMode === "loss" ? 2.0 : 0.92;

  const xPx = (step: number) => PAD.left + (step / xMax) * pw;
  const yPx = (val: number) => PAD.top + (1 - (val - yMin) / (yMax - yMin)) * ph;

  const trainPath = trainPts
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"}${xPx(p.step).toFixed(1)},${yPx(chartMode === "loss" ? p.loss : p.acc).toFixed(1)}`,
    )
    .join(" ");
  const evalPath = evalPts
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"}${xPx(p.step).toFixed(1)},${yPx(chartMode === "loss" ? p.loss : p.acc).toFixed(1)}`,
    )
    .join(" ");

  const activeTrain =
    trainPts.find((p) => p.step === selectedStep) ?? trainPts[trainPts.length - 1];
  const activeEval = evalPts.find((p) => p.step === selectedStep) ?? evalPts.find((p) => p.best);
  const currentExample = examples.find((e) => e.id === activeId) ?? examples[0];

  const ticks = chartMode === "loss" ? [0.4, 0.8, 1.2, 1.6, 2.0] : [0.65, 0.72, 0.8, 0.88];

  return (
    <section aria-label={s.title} className="space-y-6 p-4 sm:p-6">
      {/* Training Curve Panel */}
      {trainPts.length > 0 && (
        <div className="rounded-card border border-line bg-bg/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs text-text">
              <Activity size={14} className="text-cyan" aria-hidden />
              <span>{s.chartTitle}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setChartMode("loss")}
                className={`cursor-pointer rounded-pill border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  chartMode === "loss"
                    ? "border-cyan bg-cyan/15 text-cyan"
                    : "border-line text-dim hover:text-text"
                }`}
              >
                {s.lossTab}
              </button>
              <button
                type="button"
                onClick={() => setChartMode("acc")}
                className={`cursor-pointer rounded-pill border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  chartMode === "acc"
                    ? "border-violet bg-violet/20 text-violet-ink"
                    : "border-line text-dim hover:text-text"
                }`}
              >
                {s.accTab}
              </button>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-52 w-full"
            role="img"
            aria-label={s.chartTitle}
          >
            {ticks.map((v) => {
              const y = yPx(v);
              return (
                <g key={v}>
                  <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="var(--border)" />
                  <text
                    x={PAD.left - 8}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--text-dim)"
                    className="font-mono text-[10px]"
                  >
                    {v.toFixed(2)}
                  </text>
                </g>
              );
            })}
            {[15, 30, 45, 60, 75, 87].map((st) => (
              <text
                key={st}
                x={xPx(st)}
                y={H - 8}
                textAnchor="middle"
                fill="var(--text-dim)"
                className="font-mono text-[10px]"
              >
                {st}
              </text>
            ))}

            {trainPath && (
              <path
                d={trainPath}
                fill="none"
                stroke="var(--cyan)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            )}
            {evalPath && (
              <path
                d={evalPath}
                fill="none"
                stroke="var(--violet-ink)"
                strokeWidth="2.5"
                strokeDasharray="5 4"
                strokeLinecap="round"
              />
            )}

            {trainPts.map((p) => (
              <circle
                key={`t-${p.step}`}
                cx={xPx(p.step)}
                cy={yPx(chartMode === "loss" ? p.loss : p.acc)}
                r={p.step === selectedStep ? 5 : 3}
                fill="var(--cyan)"
                className="cursor-pointer"
                onClick={() => setSelectedStep(p.step)}
                onMouseEnter={() => setSelectedStep(p.step)}
              />
            ))}
            {evalPts.map((p) => (
              <circle
                key={`e-${p.step}`}
                cx={xPx(p.step)}
                cy={yPx(chartMode === "loss" ? p.loss : p.acc)}
                r={p.best ? 5.5 : 4}
                fill={p.best ? "var(--ok)" : "var(--violet-ink)"}
                className="cursor-pointer"
                onClick={() => setSelectedStep(p.step)}
                onMouseEnter={() => setSelectedStep(p.step)}
              />
            ))}
          </svg>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 font-mono text-[11px] text-dim">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-cyan">
                <span className="size-2 rounded-full bg-cyan" aria-hidden /> train (17 pts)
              </span>
              <span className="inline-flex items-center gap-1.5 text-violet-ink">
                <span className="size-2 rounded-full bg-violet" aria-hidden /> eval (6 pts)
              </span>
              <span className="inline-flex items-center gap-1.5 text-ok">
                <span className="size-2 rounded-full bg-ok" aria-hidden /> best eval @ step 60
              </span>
            </div>
            <span className="text-text">
              step {selectedStep}:{" "}
              {activeTrain && (
                <>
                  train=
                  {chartMode === "loss"
                    ? activeTrain.loss.toFixed(4)
                    : `${(activeTrain.acc * 100).toFixed(1)}%`}
                </>
              )}
              {activeEval && (
                <>
                  {" · "}eval=
                  {chartMode === "loss"
                    ? activeEval.loss.toFixed(4)
                    : `${(activeEval.acc * 100).toFixed(1)}%`}
                </>
              )}
            </span>
          </div>
        </div>
      )}

      {/* Side-by-Side Held-Out Test Comparison */}
      {examples.length > 0 && currentExample && (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="label text-dim">{s.examplesTitle}</span>
            <div className="flex flex-wrap gap-1.5">
              {examples.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setActiveId(ex.id)}
                  className={`cursor-pointer rounded-pill border px-3 py-1 font-mono text-[11px] transition-colors ${
                    ex.id === currentExample.id
                      ? "border-violet bg-violet/20 text-text"
                      : "border-line text-dim hover:text-text"
                  }`}
                >
                  {ex.tag}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-card border border-line bg-bg/70 p-4">
            <p className="font-mono text-[11px] text-dim">{currentExample.id}</p>
            <p dir="auto" className="mt-1 text-sm font-medium text-text">
              {currentExample.question}
            </p>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-card border border-violet/30 bg-bg-elev p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-dim">{s.baseLabel}</span>
                  <span className="inline-flex items-center gap-1 text-violet-ink">
                    <XCircle size={12} aria-hidden /> FAIL · {currentExample.baseBug}
                  </span>
                </div>
                <p dir="auto" className="text-xs leading-relaxed text-dim">
                  {currentExample.basePred}
                </p>
              </div>

              <div className="rounded-card border border-ok/40 bg-bg-elev p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-text">{s.tunedLabel}</span>
                  <span className="inline-flex items-center gap-1 text-ok">
                    <CheckCircle2 size={12} aria-hidden /> PASS
                  </span>
                </div>
                <p dir="auto" className="text-xs leading-relaxed text-text">
                  {currentExample.tunedPred}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
