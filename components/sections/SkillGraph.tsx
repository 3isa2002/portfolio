"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";

export type GraphGroup = {
  id: string;
  label: string;
  accent: "cyan" | "violet" | "neutral";
  skills: { name: string; projects: string[] }[];
};
export type GraphProject = { slug: string; title: string; url: string };

type Edge = {
  key: string;
  skill: string;
  slug: string;
  accent: GraphGroup["accent"];
  x1: number;
  y1Local: number;
  x2: number;
  y2: number;
  mx: number;
};
type Active = { skill: string } | { slug: string } | null;

const STROKE = { cyan: "var(--cyan)", violet: "var(--violet)", neutral: "var(--text-dim)" };
const CHIP = {
  cyan: "hover:border-cyan/60 data-[on]:border-cyan data-[on]:text-cyan",
  violet: "hover:border-violet/60 data-[on]:border-violet data-[on]:text-violet-ink",
  neutral: "hover:border-white/30 data-[on]:border-white/50",
} as const;

function edgePath(e: Edge, offset: number): string {
  const y1 = e.y1Local + offset;
  return `M${e.x1} ${y1} C${e.mx} ${y1} ${e.mx} ${e.y2} ${e.x2} ${e.y2}`;
}

/**
 * Interactive skill graph (SPEC §5.4, desktop): skills in three clusters on the left, projects on
 * the right, a line from each skill to every project whose `stack` lists it. Hovering or
 * focusing a skill lights its lines and projects; hovering a project lights its skills.
 * The skills column stays sticky and vertically centered while scrolling through long project
 * lists, and SVG edges re-anchor to the live sticky offset on scroll and resize. Keyboard: Tab
 * through the skills; each one also carries an sr-only "Used in" list. Phones get the chip list
 * instead.
 */
export function SkillGraph({
  groups,
  projects,
}: {
  groups: GraphGroup[];
  projects: GraphProject[];
}) {
  const root = useRef<HTMLDivElement>(null);
  const skillsCol = useRef<HTMLDivElement>(null);
  const pathRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const edgesRef = useRef<Edge[]>([]);
  const lastOffsetRef = useRef(Number.NaN);

  const [edges, setEdges] = useState<Edge[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [stickyTop, setStickyTop] = useState<number | null>(null);
  const [active, setActive] = useState<Active>(null);

  const syncPaths = useCallback((force = false) => {
    const el = root.current;
    const skills = skillsCol.current;
    if (!el || !skills) return;
    const box = el.getBoundingClientRect();
    const skillsBox = skills.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    const offset = skillsBox.top - box.top;
    if (!force && Math.abs(offset - lastOffsetRef.current) < 0.05) return;
    lastOffsetRef.current = offset;
    for (const e of edgesRef.current) {
      const path = pathRefs.current.get(e.key);
      if (path) path.setAttribute("d", edgePath(e, offset));
    }
  }, []);

  useEffect(() => {
    const el = root.current;
    const skills = skillsCol.current;
    if (!el || !skills) return;
    let cancelled = false;

    const measure = () => {
      if (cancelled) return;
      const box = el.getBoundingClientRect();
      const skillsBox = skills.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;

      const vh = window.innerHeight;
      const ideal = Math.round((vh - skillsBox.height) / 2);
      const maxTop = Math.max(24, vh - skillsBox.height - 24);
      setStickyTop(Math.min(maxTop, Math.max(84, ideal)));

      const next: Edge[] = [];
      for (const g of groups) {
        for (const s of g.skills) {
          const chip = skills.querySelector<HTMLElement>(`[data-skill="${CSS.escape(s.name)}"]`);
          if (!chip) continue;
          const a = chip.getBoundingClientRect();
          const x1 = a.right - box.left;
          const y1Local = a.top + a.height / 2 - skillsBox.top;
          for (const slug of s.projects) {
            const node = el.querySelector<HTMLElement>(`[data-project="${CSS.escape(slug)}"]`);
            if (!node) continue;
            const b = node.getBoundingClientRect();
            const x2 = b.left - box.left;
            const y2 = b.top + b.height / 2 - box.top;
            const mx = x1 + (x2 - x1) * 0.55;
            next.push({
              key: `${s.name}-${slug}`,
              skill: s.name,
              slug,
              accent: g.accent,
              x1,
              y1Local,
              x2,
              y2,
              mx,
            });
          }
        }
      }
      edgesRef.current = next;
      lastOffsetRef.current = Number.NaN;
      setSize({ w: box.width, h: box.height });
      setEdges(next);
    };

    const onScroll = () => syncPaths(false);

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(skills);
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    void document.fonts?.ready.then(measure);
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      cancelled = true;
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", onScroll);
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [groups, projects, syncPaths]);

  useLayoutEffect(() => {
    syncPaths(true);
  }, [edges, stickyTop, syncPaths]);

  const lit = (e: Edge) =>
    active !== null && ("skill" in active ? e.skill === active.skill : e.slug === active.slug);
  const skillOn = (name: string, projectSlugs: string[]) =>
    active !== null &&
    ("skill" in active ? active.skill === name : projectSlugs.includes(active.slug));
  const projectOn = (slug: string) =>
    active !== null &&
    ("slug" in active
      ? active.slug === slug
      : groups.some((g) =>
          g.skills.some((s) => s.name === active.skill && s.projects.includes(slug)),
        ));

  return (
    <div
      ref={root}
      className="skill-graph relative grid grid-cols-[1fr_17rem] gap-x-24"
      data-active={active ? "" : undefined}
    >
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0"
        width={size.w}
        height={size.h}
      >
        {edges.map((e) => (
          <path
            key={e.key}
            ref={(node) => {
              if (node) pathRefs.current.set(e.key, node);
              else pathRefs.current.delete(e.key);
            }}
            fill="none"
            stroke={STROKE[e.accent]}
            strokeWidth={lit(e) ? 1.6 : 1}
            strokeOpacity={lit(e) ? 0.9 : active ? 0.05 : 0.14}
            className="transition-[stroke-opacity] duration-200"
          />
        ))}
      </svg>

      <div
        ref={skillsCol}
        className="relative z-1 flex flex-col gap-8 lg:sticky lg:self-start"
        style={{
          top: stickyTop !== null ? `${stickyTop}px` : "clamp(5.25rem, calc(50dvh - 14rem), 22rem)",
        }}
      >
        {groups.map((g) => (
          <div key={g.id}>
            <h3 className="label mb-3 text-dim">{g.label}</h3>
            <ul className="flex flex-wrap gap-2">
              {g.skills.map((s) => {
                const on = skillOn(s.name, s.projects);
                return (
                  <li key={s.name}>
                    <button
                      type="button"
                      data-skill={s.name}
                      data-on={on || undefined}
                      onPointerEnter={() => setActive({ skill: s.name })}
                      onPointerLeave={() => setActive(null)}
                      onFocus={() => setActive({ skill: s.name })}
                      onBlur={() => setActive(null)}
                      className={`chip relative min-h-9 bg-bg-elev transition-[border-color,color,opacity] ${CHIP[g.accent]} ${
                        active && !on ? "opacity-45" : ""
                      }`}
                    >
                      {s.name}
                      {s.projects.length > 0 && (
                        <span className="text-xs text-dim" aria-hidden>
                          ×{s.projects.length}
                        </span>
                      )}
                      {s.projects.length > 0 && (
                        <span className="sr-only">
                          {" "}
                          — {t.skills.usedIn}:{" "}
                          {s.projects
                            .map((slug) => projects.find((p) => p.slug === slug)?.title)
                            .join(", ")}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className="relative z-1 flex flex-col justify-center gap-3">
        <p className="label text-dim">{t.skills.projectsLabel}</p>
        {projects.map((p) => {
          const on = projectOn(p.slug);
          return (
            <Link
              key={p.slug}
              href={p.url}
              data-project={p.slug}
              onPointerEnter={() => setActive({ slug: p.slug })}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive({ slug: p.slug })}
              onBlur={() => setActive(null)}
              className={`card flex min-h-12 items-center px-4 font-display text-sm font-semibold transition-[border-color,opacity] hover:border-white/25 ${
                on ? "border-white/40" : active ? "opacity-45" : ""
              }`}
            >
              {p.title}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
