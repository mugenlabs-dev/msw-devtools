/*
 * This oracle owns variant ids: the id each variant of an operation gets from
 * its label or its handler, and which variant answers once an id is selected,
 * saved, and read back after the variants were reordered. It owns
 * `src/registry/variant-ids.ts`.
 *
 * ```ts
 * registerRestMocks({
 *   operationName: "Users",
 *   variants: [
 *     { handler: ok, label: "A" },       // → id "a"
 *     { handler: empty, label: "A" },    // → an id of its own, not "a"
 *     { handler: failed, label: "A 2" }, // → "a-2": its label spells it, so the duplicate above gets another
 *   ],
 * });
 * // nothing selected yet                 → the first variant answers
 * store.setActiveVariant("Users", "a-2"); // → `failed` answers
 * // reload, with `failed` now listed first → `failed` still answers
 * ```
 *
 * What does the id of the second `A` have to be? Anything, as long as no other
 * variant has it. Counting duplicates and appending the count gives `a-2`,
 * which is the id the third variant's own label spells: two options with one
 * id, and the third can never be selected. The store has a word of its own as
 * well, the id it keeps while nothing is selected, and a label that spells it
 * takes the place of the first variant.
 *
 * Three parts decide the result. A variant is one entry of `variants`, with a
 * label or without one (a bare handler). Its id is what the store saves when
 * the variant is selected. The saved selection is that id in localStorage,
 * read back on the next page load, when the app registers its variants again,
 * maybe in another order.
 *
 * Every variant can be selected: for every list of variants, the ids are all
 * different, and selecting a variant's id makes that variant answer. `HandlerVariant.id`
 * JSDoc: "Stable identifier for this variant". When this breaks, the panel
 * shows two options that select the same variant and one that nothing selects.
 *
 * Nothing selected means the first variant: for every list of variants, an
 * operation whose variant was never chosen is answered by the first one.
 * `OperationMockConfig.activeVariantId` JSDoc: "An unknown id (including the
 * default) resolves to the first variant."
 *
 * A selection survives a reload: for every list of variants and every variant
 * in it, once that variant is selected, a page load that registers the same
 * list is answered by it. README, Features: "All settings (enabled mocks,
 * variants, overrides, filters) persist across page refreshes".
 *
 * An id follows its variant, not its position: for every list of variants and
 * every reordering of it, a selected variant that nothing else in the list
 * can be confused with still answers after a page load that registers the
 * reordered list. `HandlerVariant.id` JSDoc: "reordering variants does not
 * change which one a persisted selection points at". Two variants can be
 * confused when their labels give the same id (the same name, case, spaces
 * and punctuation aside, or names that differ only in letters the id leaves
 * out), or when both are bare handlers with the same resolver source.
 *
 * The model reads only the plan: which variant sits where, which labels are
 * the same name, which one is selected and how the list is reordered. Each
 * variant's resolver tags its response, so the driver can tell which variant
 * answered a request it hands to the devtools handler. A page load is the
 * saved state written back to localStorage, the store rehydrated from it, and
 * the variants registered again.
 *
 * Limits. Labels come from the vocabulary below, with the names that count as
 * the same grouped by hand: labels that give one id are one name, including
 * those that differ only in letters the id leaves out (`Café` and `Caf`,
 * `Ошибка 1` and `1`). Such twins are told apart by their order alone, and
 * registering them logs a warning, which unit tests hold. Bare handlers come
 * from three resolver sources; whether a build tool changes a resolver's
 * source between two builds is not judged. Removing the selected variant is
 * driven only as an id that no variant has. One REST operation per history.
 */
import type { Observation, Verdict } from "@tanstack/oracles";
import { differs, oracleProperty, pass, violation } from "@tanstack/oracles";
import fc from "fast-check";
import { HttpResponse, http } from "msw";
import { createDynamicHandler } from "#/msw/create-handler";
import { useMockStore } from "#/store/store";
import { mockRegistry, registerRestMocks } from "./registry";

// ---------------------------------------------------------------------------
// Histories: a list of variants, the one selected, and a reordering
// ---------------------------------------------------------------------------

const OPERATION = "Users";
const URL = "http://localhost/api/users";
const TAG = "x-answered-by";

/**
 * Each label with its name (labels with one name are the same to a reader)
 * and the id it has when no other variant shares the name. The ids are written
 * out by hand, as earlier versions spelled them; null where the id is not the
 * label's own: a blank label, and the two that spell the store's unset id.
 */
const LABELS: Record<string, { id: string | null; name: string }> = {
  "": { id: null, name: "blank" },
  "   ": { id: null, name: "blank" },
  " A ": { id: "a", name: "a" },
  "!!!": { id: "variant-373zs4", name: "bangs" },
  "1": { id: "1", name: "one" },
  // Its Cyrillic letters are left out of the id, so it is a twin of "1".
  "Ошибка 1": { id: "1", name: "one" },
  "1.0": { id: "1-0", name: "one-zero" },
  A: { id: "a", name: "a" },
  "A 2": { id: "a-2", name: "a2" },
  "A 3": { id: "a-3", name: "a3" },
  "A!": { id: "a", name: "a" },
  a: { id: "a", name: "a" },
  "a-2": { id: "a-2", name: "a2" },
  // "Café" loses its accented letter in the id, so "Caf" is its twin.
  Caf: { id: "caf", name: "cafe" },
  Café: { id: "caf", name: "cafe" },
  constructor: { id: "constructor", name: "constructor" },
  Default: { id: "default", name: "default" },
  Error: { id: "error", name: "error" },
  error: { id: "error", name: "error" },
  Handler: { id: "handler", name: "handler" },
  "Not found (empty)": { id: "not-found-empty", name: "not-found-empty" },
  "SUCCESS!": { id: "success", name: "success" },
  Success: { id: "success", name: "success" },
  Variant: { id: "variant", name: "variant" },
  "Variant 0": { id: null, name: "variant0" },
  "variant-0": { id: null, name: "variant0" },
  Ошибка: { id: "ошибка", name: "oshibka" },
  エラー: { id: "エラー", name: "era" },
  // A digit of its own script: an ASCII digit would be the whole id ("2").
  エラー２: { id: "エラー２", name: "era2" },
  "✅": { id: "variant-3m3k", name: "check" },
  "🚀": { id: "variant-35rmg", name: "rocket" },
};

// Written as `__proto__: {...}` in the literal it would set the prototype and
// never be a label of the vocabulary.
Object.defineProperty(LABELS, "__proto__", {
  enumerable: true,
  value: { id: "proto", name: "proto" },
});

/** A bare handler whose resolver source is fixed text has this id. */
const PINNED_SOURCE = 3;
const PINNED_ID = "handler-159csn3";

interface Variant {
  /** True for a bare handler: no label, so the id comes from the resolver. */
  bare: boolean;
  label: string;
  /** Which resolver source a bare handler has. The last one is fixed text. */
  source: 0 | 1 | 2 | 3;
}

interface History {
  /** Sort keys: the reordered list is the variants sorted by their key. */
  order: number[];
  /** The selected variant is `selected % variants.length`. */
  selected: number;
  variants: Variant[];
}

const MAX_VARIANTS = 5;

const variantArbitrary: fc.Arbitrary<Variant> = fc.record({
  bare: fc.oneof(
    { arbitrary: fc.constant(false), weight: 4 },
    { arbitrary: fc.constant(true), weight: 1 }
  ),
  label: fc.constantFrom(...Object.keys(LABELS)),
  source: fc.constantFrom(0, 1, 2, 3),
});

const historyArbitrary: fc.Arbitrary<History> = fc.record({
  order: fc.array(fc.nat(9), { maxLength: MAX_VARIANTS, minLength: MAX_VARIANTS }),
  selected: fc.nat(MAX_VARIANTS - 1),
  variants: fc.array(variantArbitrary, { maxLength: MAX_VARIANTS, minLength: 1 }),
});

const selectedIndex = (plan: History): number => plan.selected % plan.variants.length;

/** The positions of the original list, in the order the reordered list has them. */
const reordered = (plan: History): number[] =>
  plan.variants
    .map((_, index) => index)
    .toSorted((a, b) => (plan.order[a] ?? 0) - (plan.order[b] ?? 0) || a - b);

// ---------------------------------------------------------------------------
// The model: who answers, from the plan alone
// ---------------------------------------------------------------------------

/** What a variant's resolver puts on its response. Bare twins answer alike. */
const tagOf = (plan: History, index: number): string => {
  const entry = plan.variants[index];
  return entry?.bare ? `bare:${entry.source}` : `v${index}`;
};

/** What a reader tells variants apart by: the label's name, or the resolver. */
const nameOf = (entry: Variant): string =>
  entry.bare ? `bare:${entry.source}` : `label:${LABELS[entry.label]?.name ?? entry.label}`;

interface Expectation {
  afterReload: string;
  /** Who answers after a page load with the reordered list, or null when the selected variant can be confused with another. */
  afterReorder: string | null;
  count: number;
  /** The id variant `i` owes, or null where the law makes no claim. */
  ids: (string | null)[];
  /** Who answers when variant `i` is selected. */
  selected: string[];
  states: string[];
  unset: string;
}

const TWIN_LABELS = "two variants have the same label name";
const TWIN_HANDLERS = "two bare handlers have the same resolver";
const SPELLS_SUFFIX = "a label spells the id a duplicate would be given";
const SPELLS_UNSET = "a label spells the store's unset id, away from the first place";
const SPELLS_LEGACY = "the selected label is Success";
const MOVED = "the selected variant moves, and nothing can be confused with it";
const NO_LATIN = "two labels have no Latin letter or digit";
const BLANK_LABEL = "a label is blank";
const PINNED = "a labelled variant and a bare handler with fixed source have names of their own";

const reachedBy = (plan: History): string[] => {
  const names = plan.variants.map(nameOf);
  const count = (name: string): number => names.filter((other) => other === name).length;
  const chosen = selectedIndex(plan);
  const order = reordered(plan);
  const outside = plan.variants.filter(
    (entry) =>
      !entry.bare &&
      ["oshibka", "era", "check", "rocket", "bangs"].includes(LABELS[entry.label]?.name ?? "")
  );
  const states: (string | false)[] = [
    names.some((name) => name.startsWith("label:") && count(name) > 1) && TWIN_LABELS,
    names.some((name) => name.startsWith("bare:") && count(name) > 1) && TWIN_HANDLERS,
    count("label:a") > 1 && names.includes("label:a2") && SPELLS_SUFFIX,
    names.indexOf("label:variant0") > 0 && SPELLS_UNSET,
    names[chosen] === "label:success" && chosen > 0 && SPELLS_LEGACY,
    count(names[chosen] ?? "") === 1 && order.indexOf(chosen) !== chosen && MOVED,
    new Set(outside.map((entry) => LABELS[entry.label]?.name)).size > 1 && NO_LATIN,
    names.includes("label:blank") && BLANK_LABEL,
    plan.variants.some(
      (entry, index) =>
        entry.bare && entry.source === PINNED_SOURCE && count(names[index] ?? "") === 1
    ) &&
      plan.variants.some(
        (entry, index) =>
          !entry.bare && LABELS[entry.label]?.id != null && count(names[index] ?? "") === 1
      ) &&
      PINNED,
  ];
  return states.filter((state) => state !== false);
};

/**
 * The id a variant owes when others share its name. `dedupeVariantIds` JSDoc:
 * "The first variant with an id keeps it; a later one with the same id takes
 * the first free `-2`, `-3`, ... suffix." The first of the name keeps the
 * label's id and the second has `-2` appended, as earlier versions gave it,
 * unless a label in the list spells that. No claim for a third, or for bare
 * handlers, whose ids are not written out.
 */
const twinId = (plan: History, names: string[], index: number): string | null => {
  const entry = plan.variants[index];
  const id = entry && !entry.bare ? (LABELS[entry.label]?.id ?? null) : null;
  if (id === null) {
    return null;
  }
  const place = names.slice(0, index).filter((name) => name === names[index]).length;
  if (place === 0) {
    return id;
  }
  const spelled = plan.variants.some(
    (other) => !other.bare && LABELS[other.label]?.id === `${id}-2`
  );
  return place === 1 && !spelled ? `${id}-2` : null;
};

const model = (plan: History): Expectation => {
  const chosen = selectedIndex(plan);
  const names = plan.variants.map(nameOf);
  const alone = names.filter((name) => name === names[chosen]).length === 1;
  return {
    // `HandlerVariant.id` JSDoc: "reordering variants does not change which
    // one a persisted selection points at". Twins have nothing to tell them apart.
    afterReorder: alone ? tagOf(plan, chosen) : null,
    // README, Features: variants "persist across page refreshes".
    afterReload: tagOf(plan, chosen),
    count: plan.variants.length,
    // `HandlerVariant.id` JSDoc: "derived from the label when one was given
    // (e.g. "not-found-empty"), otherwise from the handler's resolver". A
    // saved selection is this text, so it must not change between versions.
    ids: plan.variants.map((entry, index) => {
      if (names.filter((name) => name === names[index]).length > 1) {
        return twinId(plan, names, index);
      }
      if (entry.bare) {
        return entry.source === PINNED_SOURCE ? PINNED_ID : null;
      }
      return LABELS[entry.label]?.id ?? null;
    }),
    selected: plan.variants.map((_, index) => tagOf(plan, index)),
    states: reachedBy(plan),
    // `activeVariantId` JSDoc: the default "resolves to the first variant".
    unset: tagOf(plan, 0),
  };
};

const reached = (_plan: History, _trace: readonly Observation[], expected: Expectation): string[] =>
  expected.states;

// ---------------------------------------------------------------------------
// The driver: register, select, save, load the page again
// ---------------------------------------------------------------------------

const answer = (tag: string): Response =>
  HttpResponse.json({ ok: true }, { headers: { [TAG]: tag } });

/** Three resolvers whose source text differs, as three hand-written handlers would. */
const BARE = [
  http.get(URL, () => answer("bare:0")),
  http.get(URL, () => answer("bare:1")),
  http.get(URL, () => answer("bare:2")),
  http.get(
    URL,
    Object.assign(() => answer("bare:3"), { toString: () => "() => pinned" })
  ),
] as const;

const inputsOf = (plan: History, positions: number[]) =>
  positions.map((index) => {
    const entry = plan.variants[index] as Variant;
    return entry.bare
      ? BARE[entry.source]
      : { handler: http.get(URL, () => answer(`v${index}`)), label: entry.label };
  });

const register = (plan: History, positions: number[]): string[] => {
  registerRestMocks({ operationName: OPERATION, variants: inputsOf(plan, positions) });
  return mockRegistry.get(OPERATION)?.variants.map((entry) => entry.id) ?? [];
};

const unregister = (): void => {
  for (const descriptor of mockRegistry.getAll()) {
    mockRegistry.unregister(descriptor.operationName);
  }
};

/** Hands a request to the devtools handler of the operation and reads who answered. */
const whoAnswers = async (): Promise<string> => {
  const descriptor = mockRegistry.get(OPERATION);
  if (!descriptor) {
    return "unregistered";
  }
  const handler = createDynamicHandler(descriptor) as unknown as {
    run: (args: { request: Request; requestId: string }) => Promise<{ response?: Response } | null>;
  };
  const result = await handler.run({ request: new Request(URL), requestId: "oracle" });
  return result?.response?.headers.get(TAG) ?? "nobody";
};

const storageKey = (): string => String(useMockStore.persist.getOptions().name);

/** A page load: the saved state is all that is left, and the app registers again. */
const loadPage = async (saved: string, plan: History, positions: number[]): Promise<string[]> => {
  unregister();
  window.localStorage.setItem(storageKey(), saved);
  await useMockStore.persist.rehydrate();
  return register(plan, positions);
};

type Observe = (checkpoint: string, value: unknown) => void;

/** Registers the variants; a throw is an observation, and no variant has an id. */
const registering = (plan: History, positions: number[], observe: Observe): string[] => {
  try {
    return register(plan, positions);
  } catch (error) {
    observe("threw", String(error));
    return [];
  }
};

const driver = async (plan: History, observe: Observe): Promise<void> => {
  unregister();
  window.localStorage.clear();
  useMockStore.setState({ operations: {} });
  const original = plan.variants.map((_, index) => index);
  try {
    const ids = registering(plan, original, observe);
    observe("ids", ids);
    useMockStore.getState().setEnabled(OPERATION, true);
    observe("unset", await whoAnswers());
    useMockStore.getState().setActiveVariant(OPERATION, "an-id-no-variant-has");
    observe("unknown", await whoAnswers());
    for (const [index, id] of ids.entries()) {
      useMockStore.getState().setActiveVariant(OPERATION, id);
      // biome-ignore lint/performance/noAwaitInLoops: one selection at a time, as in the panel
      observe(`selected:${index}`, await whoAnswers());
    }
    useMockStore.getState().setActiveVariant(OPERATION, ids[selectedIndex(plan)] ?? "");
    const saved = window.localStorage.getItem(storageKey()) ?? "";
    await loadPage(saved, plan, original);
    observe("reloaded", await whoAnswers());
    await loadPage(saved, plan, reordered(plan));
    observe("reordered", await whoAnswers());
  } finally {
    unregister();
    window.localStorage.clear();
  }
};

// ---------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------

const SELECTABLE = "every variant can be selected";
const UNSET = "nothing selected means the first variant";
const RELOAD = "a selection survives a reload";
const FOLLOWS = "an id follows its variant, not its position";
const SPELLED = "an id is spelled as earlier versions spelled it";

const valueAt = (trace: readonly Observation[], checkpoint: string): unknown =>
  trace.find((observation) => observation.checkpoint === checkpoint)?.value;

const firstVerdict = (verdicts: (Verdict | undefined)[]): Verdict =>
  verdicts.find((verdict) => verdict !== undefined) ?? pass;

const checkSelectable = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation
): Verdict => {
  const ids = valueAt(trace, "ids");
  const different = Array.isArray(ids) ? new Set(ids).size : 0;
  const threw = valueAt(trace, "threw");
  return firstVerdict([
    threw === undefined
      ? undefined
      : violation("threw", `registering the variants threw: ${String(threw)}`, SELECTABLE),
    differs(
      "ids",
      SELECTABLE,
      different,
      expected.count,
      "the variants of one operation do not all have different ids"
    ),
    ...expected.selected.map((tag, index) =>
      differs(
        `selected:${index}`,
        SELECTABLE,
        valueAt(trace, `selected:${index}`),
        tag,
        "a variant's id was selected and another variant answered"
      )
    ),
  ]);
};

const checkUnset = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation
): Verdict =>
  firstVerdict([
    differs(
      "unset",
      UNSET,
      valueAt(trace, "unset"),
      expected.unset,
      "no variant was ever selected and the first variant did not answer"
    ),
    differs(
      "unknown",
      UNSET,
      valueAt(trace, "unknown"),
      expected.unset,
      "the selected id is no variant's and the first variant did not answer"
    ),
  ]);

const checkReload = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation
): Verdict =>
  differs(
    "reloaded",
    RELOAD,
    valueAt(trace, "reloaded"),
    expected.afterReload,
    "after a page load with the same variants, the selected variant did not answer"
  ) ?? pass;

const checkFollows = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation
): Verdict =>
  expected.afterReorder === null
    ? pass
    : (differs(
        "reordered",
        FOLLOWS,
        valueAt(trace, "reordered"),
        expected.afterReorder,
        "after a page load with the variants reordered, the selected variant did not answer"
      ) ?? pass);

const checkSpelled = (
  _plan: History,
  trace: readonly Observation[],
  expected: Expectation
): Verdict => {
  const ids = valueAt(trace, "ids");
  const observed = Array.isArray(ids) ? ids : [];
  return firstVerdict(
    expected.ids.map((id, index) =>
      id === null
        ? undefined
        : differs(
            "ids",
            SPELLED,
            observed[index],
            id,
            "a variant with a name of its own does not have the id its label or resolver gives"
          )
    )
  );
};

// ---------------------------------------------------------------------------
// Constructed and fixed histories
// ---------------------------------------------------------------------------

const labelled = (label: string): Variant => ({ bare: false, label, source: 0 });
const bare = (source: 0 | 1 | 2 | 3): Variant => ({ bare: true, label: "", source });

const REVERSED = [4, 3, 2, 1, 0];

const listOf = (variants: Variant[], selected: number, order = REVERSED): History => ({
  order,
  selected,
  variants,
});

/** The known variants first, then up to the limit from the generated ones. */
const withKnown = (known: Variant[], selected: number, generated: History): History =>
  listOf([...known, ...generated.variants.slice(0, MAX_VARIANTS - known.length)], selected);

const histories = {
  arbitrary: historyArbitrary,
  constructed: [
    {
      build: (generated: History): History =>
        withKnown([labelled("A"), labelled("A"), labelled("A 2")], 2, generated),
      enters: [SPELLS_SUFFIX, TWIN_LABELS],
      name: "two variants named A, then one named A 2",
    },
    {
      build: (generated: History): History =>
        withKnown([labelled("Error"), labelled("Variant 0")], 0, generated),
      enters: [SPELLS_UNSET],
      name: "a second variant named Variant 0",
    },
    {
      build: (generated: History): History =>
        withKnown([labelled("Error"), labelled("Success")], 1, generated),
      enters: [SPELLS_LEGACY],
      name: "a second variant named Success, selected",
    },
    {
      build: (generated: History): History => withKnown([bare(1), bare(1), bare(2)], 2, generated),
      enters: [TWIN_HANDLERS],
      name: "two bare handlers with one resolver, then another",
    },
    {
      // The selected variant is second in the list and first once reordered.
      build: (): History =>
        listOf([labelled("Error"), labelled("Handler"), labelled("Default")], 1, [1, 0, 2, 0, 0]),
      enters: [MOVED],
      name: "a selected variant that changes place",
    },
    {
      build: (generated: History): History =>
        withKnown([labelled("エラー"), labelled("Ошибка"), labelled("🚀")], 1, generated),
      enters: [NO_LATIN],
      name: "labels in other scripts",
    },
    {
      build: (generated: History): History =>
        withKnown([labelled(""), labelled("Variant")], 1, generated),
      enters: [BLANK_LABEL],
      name: "a blank label next to one named Variant",
    },
    {
      build: (): History =>
        listOf([labelled("Not found (empty)"), bare(3), labelled("A"), labelled("A")], 0),
      enters: [PINNED],
      name: "a label, a pinned bare handler and two twins",
    },
  ],
  // Each fixed history is one defect the probes found.
  fixed: [
    {
      history: listOf([labelled("A"), labelled("A"), labelled("A 2")], 2),
      name: "A, A, A 2: the third variant cannot be selected",
    },
    {
      history: listOf([labelled("A 2"), labelled("A"), labelled("A")], 0),
      name: "A 2, A, A: the first and the last share an id",
    },
    {
      history: listOf([labelled("A"), labelled("A"), labelled("A"), labelled("A 3")], 3),
      name: "A, A, A, A 3: the last two share an id",
    },
    {
      history: listOf([labelled("Error"), labelled("Success")], 1),
      name: "a selected Success variant is lost on reload",
    },
    {
      history: listOf([labelled("Error"), labelled("Variant 0")], 0),
      name: "a variant named Variant 0 answers before anything is selected",
    },
    {
      history: listOf([labelled("エラー"), labelled("Ошибка")], 1),
      name: "two labels in other scripts swap when reordered",
    },
    {
      history: listOf(
        [labelled("エラー２"), labelled("エラー"), labelled("Ошибка 1"), labelled("1")],
        0
      ),
      name: "a digit of the label's own script, and a label whose own letters the id leaves out",
    },
    {
      history: listOf([labelled("__proto__"), labelled("Caf"), labelled("Café")], 0),
      name: "a label named __proto__, and two labels that differ only in an accent",
    },
    {
      history: listOf([labelled(""), labelled("Variant")], 1),
      name: "a blank label takes the id of the one named Variant",
    },
  ],
  fixedSeeds: [20_261_212],
  runs: 60,
  states: [
    TWIN_LABELS,
    TWIN_HANDLERS,
    SPELLS_SUFFIX,
    SPELLS_UNSET,
    SPELLS_LEGACY,
    MOVED,
    NO_LATIN,
    BLANK_LABEL,
    PINNED,
  ],
};

/** Rewrites one observation of a trace, or returns undefined when it is absent. */
const rewrite = (
  trace: readonly Observation[],
  checkpoint: string,
  value: unknown
): Observation[] | undefined =>
  trace.some((observation) => observation.checkpoint === checkpoint)
    ? trace.map((observation) =>
        observation.checkpoint === checkpoint ? { checkpoint, value } : observation
      )
    : undefined;

// ---------------------------------------------------------------------------
// The laws
// ---------------------------------------------------------------------------

oracleProperty<History, Expectation>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "ids", ["a", "a-2", "a-2"]),
      history: { constructed: "two variants named A, then one named A 2" },
      law: SELECTABLE,
      name: "two variants with one id",
    },
    {
      corrupt: (trace) => rewrite(trace, "selected:2", "v1"),
      history: { constructed: "two variants named A, then one named A 2" },
      law: SELECTABLE,
      name: "an id that selects another variant",
    },
  ],
  check: checkSelectable,
  driver,
  histories,
  id: "variant-every-variant-can-be-selected",
  law: {
    authority:
      'HandlerVariant.id JSDoc: "Stable identifier for this variant". dedupeVariantIds JSDoc: "so every variant stays selectable". Proposed by the implementer on 2026-12-12 and approved by Yago Gonzalez the same day.',
    limits:
      "Labels come from a fixed vocabulary; bare handlers from three resolver sources. Bare handlers with one resolver answer alike, so which of them answered is not told apart: only that their ids differ.",
    statement:
      "For every list of variants of one operation, the variants' ids are all different, and selecting a variant's id makes that variant answer the next request.",
  },
  model,
  owns: ["src/registry/variant-ids.ts"],
  reached,
});

oracleProperty<History, Expectation>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "unset", "v1"),
      history: { constructed: "a second variant named Variant 0" },
      law: UNSET,
      name: "a later variant that answers before anything is selected",
    },
  ],
  check: checkUnset,
  driver,
  histories,
  id: "variant-nothing-selected-means-first",
  law: {
    authority:
      'OperationMockConfig.activeVariantId JSDoc: "An unknown id (including the default) resolves to the first variant."',
    limits:
      "Only a freshly registered operation is driven. A configuration saved by an earlier version of the package is not. The unknown id is one fixed text that no variant of the vocabulary has.",
    statement:
      "For every list of variants, an operation whose variant was never selected, or whose selected id no variant in the list has, is answered by the first variant in the list.",
  },
  model,
  owns: ["src/registry/variant-ids.ts"],
  reached,
});

oracleProperty<History, Expectation>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "reloaded", "v0"),
      history: { constructed: "a second variant named Success, selected" },
      law: RELOAD,
      name: "a selection that falls back to the first variant on reload",
    },
  ],
  check: checkReload,
  driver,
  histories,
  id: "variant-selection-survives-reload",
  law: {
    authority:
      'README, Features: "All settings (enabled mocks, variants, overrides, filters) persist across page refreshes".',
    limits:
      "A page load is the saved state written back to localStorage, a rehydrate, and a new registration; no browser is reloaded. Another tab's writes are not driven.",
    statement:
      "For every list of variants and every variant in it, after that variant is selected, a page load that registers the same list in the same order is answered by that variant.",
  },
  model,
  owns: ["src/registry/variant-ids.ts"],
  reached,
});

oracleProperty<History, Expectation>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "reordered", "v0"),
      history: { constructed: "a selected variant that changes place" },
      law: FOLLOWS,
      name: "a selection that stays with the position",
    },
  ],
  check: checkFollows,
  driver,
  histories,
  id: "variant-id-follows-the-variant",
  law: {
    authority:
      'HandlerVariant.id JSDoc: the id is "derived from the label when one was given (e.g. "not-found-empty"), otherwise from the handler\'s resolver, so reordering variants does not change which one a persisted selection points at".',
    limits:
      "No claim for a selected variant that shares its label name, or its resolver source, with another: such twins are told apart by their order alone, and registering them logs a warning (decision by Yago Gonzalez, 2026-12-12; the warning is held by unit tests, not here). Labels count as one name when they give one id: the same words, or words that differ only in letters the id leaves out (`Café` and `Caf`, `Ошибка 1` and `1`).",
    statement:
      "For every list of variants and every reordering of it, when the selected variant's label name (or, for a bare handler, its resolver source) is the only one of its kind in the list, a page load that registers the reordered list is answered by that variant.",
  },
  model,
  owns: ["src/registry/variant-ids.ts"],
  reached,
});

oracleProperty<History, Expectation>({
  calibrations: [
    {
      corrupt: (trace) => rewrite(trace, "ids", ["not-found-empty-2", PINNED_ID, "a", "a-2"]),
      history: { constructed: "a label, a pinned bare handler and two twins" },
      law: SPELLED,
      name: "a label's id with a suffix it does not need",
    },
    {
      corrupt: (trace) => rewrite(trace, "ids", ["not-found-empty", "handler-0", "a", "a-2"]),
      history: { constructed: "a label, a pinned bare handler and two twins" },
      law: SPELLED,
      name: "a bare handler's id from another hash",
    },
  ],
  check: checkSpelled,
  driver,
  histories,
  id: "variant-id-is-spelled-as-before",
  law: {
    authority:
      'HandlerVariant.id JSDoc: "derived from the label when one was given (e.g. "not-found-empty"), otherwise from the handler\'s resolver". README, Migration: "Variant ids are derived from the variant label (or the handler) instead of the position, so a saved variant selection may fall back to the first variant once." A saved selection is this text, so a new version must spell it the same way. Proposed by the implementer on 2026-12-12 and approved by Yago Gonzalez the same day.',
    limits:
      "Ids are written out by hand for the labels of the vocabulary and for one bare handler with fixed source text. No claim for a third variant of one name, for twins among bare handlers, for a blank label, or for a label that spells the store's unset id. The ids of labels with no Latin letter or digit are new in this version.",
    statement:
      "For every list of variants, a variant whose label name is the only one of its kind, or the first of its kind, has the id written next to its label in the vocabulary; the second of its kind has that id with `-2` appended, unless a label in the list spells that; and a bare handler whose resolver source is the only one of its kind has `handler-` followed by the hash of that source.",
  },
  model,
  owns: ["src/registry/variant-ids.ts"],
  reached,
});
