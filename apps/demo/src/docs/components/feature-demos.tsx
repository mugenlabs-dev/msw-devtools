import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

// Compact, self-contained mock replicas of the devtools UI — each one loops a
// tiny scripted animation showing exactly one feature. Colors mirror the
// plugin's own dark theme so the demos read as slices of the real panel.

const IN_VIEW_THRESHOLD = 0.3;

/** Looping demos stay on their first frame for users who asked for less motion. */
const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Cycles 0..steps-1 while the demo is on screen; pauses when scrolled away. */
const useDemoPhase = (steps: number, intervalMs: number) => {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: IN_VIEW_THRESHOLD }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!inView || prefersReducedMotion()) {
      return;
    }
    const id = window.setInterval(() => {
      setPhase((p) => (p + 1) % steps);
    }, intervalMs);
    return () => {
      window.clearInterval(id);
    };
  }, [inView, steps, intervalMs]);

  return { phase, ref };
};

// Fixed heights (tallest phase + a two-line caption slot) so cycling phases
// never resizes the box and causes layout shift.
const DemoShell = ({ caption, children }: { caption: string; children: ReactNode }) => (
  <div className="w-full rounded-xl border border-[#333] bg-[#1e1e1e] p-4 font-mono text-[11px] shadow-[0_12px_32px_rgba(0,0,0,0.3)]">
    <div className="flex h-[152px] flex-col justify-center gap-2">{children}</div>
    <div className="mt-3 border-t border-[#2a2a2a] pt-2.5">
      <p className="m-0 h-[30px] overflow-clip font-sans text-[11px] leading-[15px] text-[#888]">
        {caption}
      </p>
    </div>
  </div>
);

const MockSwitch = ({ on }: { on: boolean }) => (
  <span
    className={`flex h-4 w-7 shrink-0 items-center rounded-full px-0.5 transition-colors duration-300 ${on ? "bg-[#4ade80]/70" : "bg-[#444]"}`}
  >
    <span
      className={`size-3 rounded-full bg-white transition-transform duration-300 ${on ? "translate-x-3" : "translate-x-0"}`}
    />
  </span>
);

const TypeTag = ({ type }: { type: "GQL" | "REST" }) => (
  <span
    className={`rounded px-1 py-px text-[9px] ${type === "REST" ? "bg-[#3b82f6]/20 text-[#60a5fa]" : "bg-[#e535ab]/20 text-[#e879b9]"}`}
  >
    {type}
  </span>
);

const LiveBadge = ({ on }: { on: boolean }) => (
  <span
    className={`rounded bg-[#3b82f6] px-1 py-px text-[9px] text-white transition-opacity duration-300 ${on ? "animate-pulse opacity-100" : "opacity-0"}`}
  >
    LIVE
  </span>
);

const OpName = ({ children }: { children: ReactNode }) => (
  <span className="truncate text-[#e0e0e0]">{children}</span>
);

const MARK_TONES = {
  changed:
    "border-[color-mix(in_oklch,oklch(86.1%_0.173_91.9)_55%,transparent)] text-[oklch(86.1%_0.173_91.9)]",
  error: "border-[#ef4444]/60 text-[#ef4444]",
};

/** The panel's outlined mark for something changed on a mock. */
const ChangeMark = ({
  children,
  shown = true,
  tone = "changed",
}: {
  children: ReactNode;
  shown?: boolean;
  tone?: keyof typeof MARK_TONES;
}) => (
  <span
    className={`shrink-0 rounded border px-1 leading-[14px] whitespace-nowrap transition-opacity duration-300 ${MARK_TONES[tone]} ${shown ? "opacity-100" : "opacity-0"}`}
  >
    {children}
  </span>
);

// ---------------------------------------------------------------------------
// 1. Toggle Mocks — flip a handler off and watch it pass through
// ---------------------------------------------------------------------------

const TOGGLE_CAPTIONS = [
  "GET Charizard is mocked — instant, deterministic responses.",
  "One click disables the mock…",
  "…and requests pass straight through to the real PokéAPI.",
  "Toggle it back — no restarts, no code changes.",
];

export const ToggleMocksDemo = () => {
  const { phase, ref } = useDemoPhase(TOGGLE_CAPTIONS.length, 1900);
  const mocked = phase === 0 || phase === 3;

  return (
    <div ref={ref}>
      <DemoShell caption={TOGGLE_CAPTIONS[phase]}>
        <div className="flex items-center justify-between gap-2 rounded-md bg-[#1a1a1a] px-2.5 py-2">
          <span className="flex min-w-0 items-center gap-1.5">
            <TypeTag type="REST" />
            <OpName>GET Charizard</OpName>
          </span>
          <MockSwitch on={mocked} />
        </div>
        <div
          className={`px-2.5 transition-colors duration-300 ${mocked ? "text-[#a5b4fc]" : "text-[#fbbf24]"}`}
        >
          → 200 · {mocked ? "mock · 21 ms" : "real network · 174 ms"}
        </div>
        <div className="flex items-center justify-between gap-2 rounded-md bg-[#1a1a1a] px-2.5 py-2 opacity-60">
          <span className="flex min-w-0 items-center gap-1.5">
            <TypeTag type="REST" />
            <OpName>GET Gengar</OpName>
          </span>
          <MockSwitch on />
        </div>
      </DemoShell>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Switch Variants — swap responses from a dropdown
// ---------------------------------------------------------------------------

const VARIANT_STEPS = [
  {
    caption: "GetPancham serves its default response…",
    label: "Default",
    response: '{ name: "pancham", types: ["fighting"] }',
  },
  {
    caption: "…until you pick another variant from the dropdown.",
    label: "Not Found (empty)",
    response: "[]  · the UI shows its empty state",
  },
];

export const SwitchVariantsDemo = () => {
  const { phase, ref } = useDemoPhase(VARIANT_STEPS.length, 2400);
  const step = VARIANT_STEPS[phase];

  return (
    <div ref={ref}>
      <DemoShell caption={step.caption}>
        <div className="flex items-center justify-between gap-2 rounded-md bg-[#1a1a1a] px-2.5 py-2">
          <span className="flex min-w-0 items-center gap-1.5">
            <TypeTag type="GQL" />
            <OpName>GetPancham</OpName>
          </span>
        </div>
        <div className="flex items-center gap-2 px-2.5">
          <span className="text-[#666]">variant</span>
          <span className="flex items-center gap-2 rounded border border-[#444] bg-[#252525] px-2 py-1 text-[#e0e0e0] transition-colors duration-300">
            {step.label}
            <span className="text-[9px] text-[#666]">▾</span>
          </span>
        </div>
        <div className="truncate px-2.5 text-[#8b8b8b] transition-opacity duration-300">
          → {step.response}
        </div>
      </DemoShell>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Live Overrides — force an error, edit the body, then put the mock back
// ---------------------------------------------------------------------------

const ERROR_OPTIONS = [401, 404, 500] as const;
const FORCED_ERROR = 500;
const OWN_WEIGHT = "905";

const OVERRIDE_STEPS: { caption: string; error: boolean; reset: boolean; weight: string }[] = [
  {
    caption: "The captured response, ready to edit.",
    error: false,
    reset: false,
    weight: OWN_WEIGHT,
  },
  {
    caption: "Need to test your error UI? Force a 500.",
    error: true,
    reset: false,
    weight: OWN_WEIGHT,
  },
  {
    caption: "Or rewrite the JSON body on the fly.",
    error: false,
    reset: false,
    weight: "9001",
  },
  {
    caption: "Each change is marked on the mock. Reset all puts it back.",
    error: false,
    reset: true,
    weight: "9001",
  },
];

export const LiveOverridesDemo = () => {
  const { phase, ref } = useDemoPhase(OVERRIDE_STEPS.length, 2100);
  const step = OVERRIDE_STEPS[phase];
  const edited = step.weight !== OWN_WEIGHT;
  const changed = step.error || edited;

  return (
    <div ref={ref}>
      <DemoShell caption={step.caption}>
        <div className="flex h-[18px] items-center gap-1.5 px-1">
          <OpName>GET Charizard</OpName>
          {/* One slot for both marks, so the name and the button never move. */}
          <span className="grid">
            <span className="col-start-1 row-start-1 flex">
              <ChangeMark shown={step.error} tone="error">
                {FORCED_ERROR}
              </ChangeMark>
            </span>
            <span className="col-start-1 row-start-1 flex">
              <ChangeMark shown={edited}>body</ChangeMark>
            </span>
          </span>
          <span
            className={`ml-auto shrink-0 rounded border px-1.5 transition-[opacity,color,background-color,border-color] duration-300 ${step.reset ? "border-[#6366f1] bg-[#6366f1]/30 text-[#c7d2fe]" : "border-[#444] text-[#888]"} ${changed ? "opacity-100" : "opacity-0"}`}
          >
            Reset all
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-1">
          <span className="text-[#666]">status</span>
          <span
            className={`rounded border border-[#444] bg-[#252525] px-1.5 py-0.5 text-[#e0e0e0] transition-opacity duration-300 ${step.error ? "opacity-50" : "opacity-100"}`}
          >
            200
          </span>
          <span className="ml-1 text-[#666]">error</span>
          {ERROR_OPTIONS.map((code) => (
            <span
              className={`rounded border px-1.5 py-0.5 transition-colors duration-300 ${
                step.error && code === FORCED_ERROR
                  ? "border-[#ef4444]/60 bg-[#ef4444]/15 text-[#ef4444]"
                  : "border-[#333] text-[#666]"
              }`}
              key={code}
            >
              {code}
            </span>
          ))}
        </div>
        {/* A forced error answers on its own: the body is kept, dimmed, and not served. */}
        <div
          className={`rounded-md bg-[#161616] px-2.5 py-2 leading-relaxed transition-opacity duration-300 ${step.error ? "opacity-50" : "opacity-100"}`}
        >
          <div className="text-[#8b8b8b]">{"{"}</div>
          <div className="pl-3 text-[#8b8b8b]">
            <span className="text-[#93c5fd]">"name"</span>:{" "}
            <span className="text-[#fca5a5]">"charizard"</span>,
          </div>
          <div className="pl-3 text-[#8b8b8b]">
            <span className="text-[#93c5fd]">"weight"</span>:{" "}
            <span
              className={`rounded px-0.5 transition-colors duration-300 ${edited ? "bg-[#6366f1]/30 text-[#c7d2fe]" : "text-[#fcd34d]"}`}
            >
              {step.weight}
            </span>
          </div>
          <div className="text-[#8b8b8b]">{"}"}</div>
        </div>
      </DemoShell>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. LIVE Tracking — badges light up as requests are intercepted
// ---------------------------------------------------------------------------

const TRACKING_OPS: { live: number[]; caption: string }[] = [
  { caption: "The page loads quietly — nothing tracked yet.", live: [] },
  { caption: "A request fires: its operation is flagged LIVE.", live: [0] },
  { caption: "Every intercepted call lights up its handler.", live: [0, 1] },
  { caption: "So you always know which mocks this page really uses.", live: [0, 1, 2] },
];

const TRACKING_ROWS: { name: string; type: "GQL" | "REST" }[] = [
  { name: "GET Charizard", type: "REST" },
  { name: "GetPancham", type: "GQL" },
  { name: "GET Gengar", type: "REST" },
];

export const LiveTrackingDemo = () => {
  const { phase, ref } = useDemoPhase(TRACKING_OPS.length, 1800);
  const step = TRACKING_OPS[phase];

  return (
    <div ref={ref}>
      <DemoShell caption={step.caption}>
        {TRACKING_ROWS.map((row, index) => (
          <div
            className="flex items-center justify-between gap-2 rounded-md bg-[#1a1a1a] px-2.5 py-2"
            key={row.name}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <TypeTag type={row.type} />
              <OpName>{row.name}</OpName>
            </span>
            <LiveBadge on={step.live.includes(index)} />
          </div>
        ))}
      </DemoShell>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. Filter & Sort — find one mock, or cut a long list down to what matters
// ---------------------------------------------------------------------------

type FilterChip = "All" | "Edited" | "GraphQL" | "Live" | "On" | "REST";

// The panel's own order. The Edited chip carries how many mocks are edited.
const FILTER_CHIPS: { chip: FilterChip; label: string }[] = [
  { chip: "All", label: "All" },
  { chip: "Live", label: "Live" },
  { chip: "On", label: "On" },
  { chip: "Edited", label: "Edited 1" },
  { chip: "REST", label: "REST" },
  { chip: "GraphQL", label: "GraphQL" },
];

const FILTER_STEPS: { caption: string; chip: FilterChip; search: string }[] = [
  { caption: "36 mocks registered? The list shows them all…", chip: "All", search: "" },
  { caption: "…type part of a name to find one…", chip: "All", search: "char" },
  {
    caption: "…filter by Live to see what this page actually calls…",
    chip: "Live",
    search: "",
  },
  {
    caption: "…or by Edited to see the mocks you changed in the panel.",
    chip: "Edited",
    search: "",
  },
];

const FILTER_ROWS: { edited: boolean; live: boolean; name: string; type: "GQL" | "REST" }[] = [
  { edited: true, live: true, name: "GET Charizard", type: "REST" },
  { edited: false, live: true, name: "GetPancham", type: "GQL" },
  { edited: false, live: false, name: "GET Gengar", type: "REST" },
];

const rowVisible = (row: (typeof FILTER_ROWS)[number], step: (typeof FILTER_STEPS)[number]) => {
  if (!row.name.toLowerCase().includes(step.search)) {
    return false;
  }
  if (step.chip === "Live") {
    return row.live;
  }
  if (step.chip === "Edited") {
    return row.edited;
  }
  return true;
};

export const FilterSortDemo = () => {
  const { phase, ref } = useDemoPhase(FILTER_STEPS.length, 2000);
  const step = FILTER_STEPS[phase];
  const searching = step.search !== "";

  return (
    <div ref={ref}>
      <DemoShell caption={step.caption}>
        <div className="flex items-center gap-1.5 px-1">
          <span
            className={`min-w-0 flex-1 truncate rounded border bg-[#252525] px-1.5 py-0.5 transition-colors duration-300 ${searching ? "border-[#6366f1] text-[#e0e0e0]" : "border-[#444] text-[#666]"}`}
          >
            {searching ? step.search : "Find a mock"}
          </span>
          <span className="flex shrink-0 items-center gap-2 rounded border border-[#444] bg-[#252525] px-1.5 py-0.5 text-[#e0e0e0]">
            Default
            <span className="text-[9px] text-[#666]">▾</span>
          </span>
        </div>
        <div className="flex items-center gap-1 px-1">
          {FILTER_CHIPS.map(({ chip, label }) => (
            <span
              className={`rounded border px-1 py-0.5 whitespace-nowrap transition-colors duration-300 ${
                step.chip === chip
                  ? "border-[#6366f1]/70 bg-[#6366f1]/20 text-[#a5b4fc]"
                  : "border-[#333] text-[#666]"
              }`}
              key={chip}
            >
              {label}
            </span>
          ))}
        </div>
        {/* Fixed-height list so collapsing rows never re-center the bars above. */}
        <div className="flex h-[86px] flex-col gap-1.5">
          {FILTER_ROWS.map((row) => {
            const visible = rowVisible(row, step);
            return (
              <div
                className={`flex items-center justify-between gap-2 overflow-clip rounded-md bg-[#1a1a1a] px-2.5 transition-[max-height,padding,opacity] duration-300 ${visible ? "max-h-8 py-1 opacity-100" : "max-h-0 py-0 opacity-0"}`}
                key={row.name}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <TypeTag type={row.type} />
                  <OpName>{row.name}</OpName>
                  {row.edited ? <ChangeMark>body</ChangeMark> : null}
                </span>
                <LiveBadge on={row.live} />
              </div>
            );
          })}
        </div>
      </DemoShell>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. Auto Refetch — mock changes invalidate your data library's cache
// ---------------------------------------------------------------------------

const REFETCH_STEPS: {
  app: "data" | "empty" | "loading";
  caption: string;
  variant: string;
}[] = [
  { app: "data", caption: "Your app renders data from the mock, as usual.", variant: "Default" },
  {
    app: "loading",
    caption: "Switch the variant — the adapter invalidates the cache…",
    variant: "Not Found (empty)",
  },
  {
    app: "empty",
    caption: "…and the UI re-renders with the new response. No reload.",
    variant: "Not Found (empty)",
  },
  {
    app: "loading",
    caption: "Works with TanStack Query, RTK Query, SWR, Apollo, URQL.",
    variant: "Default",
  },
];

const Spinner = () => (
  <span className="size-3 animate-spin rounded-full border border-[#6366f1] border-t-transparent" />
);

export const AutoRefetchDemo = () => {
  const { phase, ref } = useDemoPhase(REFETCH_STEPS.length, 1900);
  const step = REFETCH_STEPS[phase];

  return (
    <div ref={ref}>
      <DemoShell caption={step.caption}>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="rounded-md bg-[#1a1a1a] px-2.5 py-2">
            <div className="mb-1 text-[9px] tracking-wide text-[#666] uppercase">Panel</div>
            <div className="truncate text-[#e0e0e0]">GetPancham</div>
            <div className="mt-1 flex items-center gap-1.5 truncate rounded border border-[#444] bg-[#252525] px-1.5 py-0.5 text-[10px] text-[#e0e0e0] transition-colors duration-300">
              <span className="truncate">{step.variant}</span>
              <span className="shrink-0 text-[8px] text-[#666]">▾</span>
            </div>
          </div>
          <span
            className={`text-[#6366f1] transition-opacity duration-300 ${step.app === "loading" ? "opacity-100" : "opacity-25"}`}
          >
            ⇢
          </span>
          <div className="rounded-md bg-[#1a1a1a] px-2.5 py-2">
            <div className="mb-1 text-[9px] tracking-wide text-[#666] uppercase">Your app</div>
            {step.app === "loading" ? (
              <div className="flex h-8 items-center gap-1.5 text-[#888]">
                <Spinner />
                refetching…
              </div>
            ) : null}
            {step.app === "data" ? (
              <div className="h-8">
                <div className="truncate text-[#e0e0e0]">pancham</div>
                <div className="text-[10px] text-[#666]">fighting · 80 wt</div>
              </div>
            ) : null}
            {step.app === "empty" ? (
              <div className="flex h-8 items-center text-[#888]">No Pokémon found</div>
            ) : null}
          </div>
        </div>
      </DemoShell>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 7. Unmocked Requests — turn a real request into a mock from the panel
// ---------------------------------------------------------------------------

const UNMOCKED_CAPTIONS = [
  "A request with no mock goes to the real API, and is listed in the Unmocked tab.",
  "Select it and press Mock this request…",
  "…and it becomes a mock, switched on and filled with the real answer.",
  "Edit it like any other mock. It is saved in the browser: no code.",
];

const DemoTab = ({ active, children }: { active: boolean; children: ReactNode }) => (
  <span
    className={`border-b-2 px-1.5 pb-1 transition-colors duration-300 ${active ? "border-[#6366f1] text-[#e0e0e0]" : "border-transparent text-[#666]"}`}
  >
    {children}
  </span>
);

export const UnmockedRequestsDemo = () => {
  const { phase, ref } = useDemoPhase(UNMOCKED_CAPTIONS.length, 2100);
  const mocked = phase >= 2;

  return (
    <div ref={ref}>
      <DemoShell caption={UNMOCKED_CAPTIONS[phase]}>
        <div className="flex items-center gap-2 border-b border-[#2a2a2a] px-1">
          <DemoTab active={mocked}>Mocks {mocked ? 3 : 2}</DemoTab>
          <DemoTab active={!mocked}>
            Unmocked <span className={mocked ? "" : "text-[#fbbf24]"}>{mocked ? 0 : 1}</span>
          </DemoTab>
        </div>
        <div
          className={`flex items-center justify-between gap-2 rounded-md bg-[#1a1a1a] px-2.5 py-2 ring-1 transition-shadow duration-300 ${mocked ? "ring-transparent" : "ring-[#fbbf24]/40"}`}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <TypeTag type="REST" />
            <OpName>GET /api/orders</OpName>
          </span>
          {mocked ? (
            <MockSwitch on />
          ) : (
            <span
              className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] transition-colors duration-300 ${phase === 1 ? "border-[#6366f1] bg-[#6366f1]/30 text-[#c7d2fe]" : "border-[#444] text-[#888]"}`}
            >
              Mock this request
            </span>
          )}
        </div>
        <div
          className={`px-2.5 transition-colors duration-300 ${mocked ? "text-[#a5b4fc]" : "text-[#fbbf24]"}`}
        >
          → 200 · {mocked ? "mock · variant Captured" : "real network · no mock"}
        </div>
      </DemoShell>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 8. Response Schemas — the editor lists where a body stops matching
// ---------------------------------------------------------------------------

// Starts on the warning: the first frame is all a visitor who asked for less motion sees.
const SCHEMA_STEPS: { caption: string; id: string; issue: boolean }[] = [
  {
    caption: "Edit a body in the panel and the editor lists where it stops matching the schema.",
    id: '"seven"',
    issue: true,
  },
  { caption: "It is a warning: the body is still served as written.", id: '"seven"', issue: true },
  { caption: "Fix the value and the list goes away.", id: "7", issue: false },
  { caption: "The schema comes from your mock: zod, valibot, arktype…", id: "7", issue: false },
];

export const ResponseSchemaDemo = () => {
  const { phase, ref } = useDemoPhase(SCHEMA_STEPS.length, 2100);
  const step = SCHEMA_STEPS[phase];
  const edited = step.id !== "7";

  return (
    <div ref={ref}>
      <DemoShell caption={step.caption}>
        <div
          className={`rounded-md border bg-[#161616] px-2.5 py-2 leading-relaxed transition-colors duration-300 ${step.issue ? "border-[oklch(86.1%_0.173_91.9)]" : "border-transparent"}`}
        >
          <div className="text-[#8b8b8b]">{"{"}</div>
          <div className="pl-3 text-[#8b8b8b]">
            <span className="text-[#93c5fd]">"id"</span>:{" "}
            <span
              className={`rounded px-0.5 transition-colors duration-300 ${edited ? "bg-[#6366f1]/30 text-[#c7d2fe]" : "text-[#fcd34d]"}`}
            >
              {step.id}
            </span>
            ,
          </div>
          <div className="pl-3 text-[#8b8b8b]">
            <span className="text-[#93c5fd]">"name"</span>:{" "}
            <span className="text-[#fca5a5]">"Alice"</span>
          </div>
          <div className="text-[#8b8b8b]">{"}"}</div>
        </div>
        {/* The plugin's own list: same colours, weights and wording as `SchemaIssueList`. */}
        <div
          className={`flex flex-col gap-0.5 rounded border border-[color-mix(in_oklch,oklch(86.1%_0.173_91.9)_35%,transparent)] bg-[color-mix(in_oklch,oklch(34%_0.05_108.8)_45%,oklch(23.5%_0_0))] px-2 py-1.5 font-sans text-[10px] transition-opacity duration-300 ${step.issue ? "opacity-100" : "opacity-0"}`}
        >
          <span className="font-semibold text-[oklch(86.1%_0.173_91.9)]">
            Doesn&apos;t match the schema (1). Still served as written.
          </span>
          <span className="flex gap-2 text-[oklch(90.7%_0_0)]">
            <code className="font-mono whitespace-nowrap text-[oklch(86.1%_0.173_91.9)]">id</code>
            <span>Invalid input: expected number, received string</span>
          </span>
        </div>
      </DemoShell>
    </div>
  );
};
