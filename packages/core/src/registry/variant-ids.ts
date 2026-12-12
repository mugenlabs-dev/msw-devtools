import type { GraphqlHandlerLike, RestHandlerLike } from "#/msw/msw-internals";
import { getHandlerResolver } from "#/msw/msw-internals";
import { defaultConfig } from "#/store/store";
import type { HandlerVariant } from "./types";

/** Small, dependency-free string hash (djb2 xor), rendered in base 36. */
const hashString = (value: string): string => {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    // biome-ignore lint/suspicious/noBitwiseOperators: intentional 32-bit hash arithmetic
    hash = ((hash * 33) ^ value.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
};

const joinWords = (value: string, separators: RegExp): string =>
  value
    .toLowerCase()
    .replaceAll(separators, "-")
    .replaceAll(/^-+|-+$/gu, "");

/**
 * The id a label gives: its ASCII letters and digits, lowercased and joined by
 * dashes ("Not found (empty)" gives "not-found-empty"). A label with none of
 * those keeps the letters and digits of its own script, and a label of symbols
 * only gets a hash of its text, so two such labels do not share one id.
 */
const slugify = (label: string): string =>
  joinWords(label, /[^a-z0-9]+/gu) ||
  joinWords(label, /[^\p{L}\p{N}]+/gu) ||
  `variant-${hashString(label)}`;

/**
 * A variant id that survives reordering: the label when one was given,
 * otherwise a hash of the handler's resolver source.
 */
export const variantIdFor = (
  handler: GraphqlHandlerLike | RestHandlerLike,
  label: string | undefined
): string =>
  label === undefined
    ? `handler-${hashString(getHandlerResolver(handler).toString())}`
    : slugify(label);

/**
 * Gives every variant of one operation an id of its own. The first variant
 * with an id keeps it; a later one with the same id takes the first free
 * `-2`, `-3`, ... suffix. An id that another variant's label spells out
 * (`A 2` next to two `A`s) is never handed to a duplicate, and no variant
 * takes the id the store keeps while nothing is selected.
 */
export const dedupeVariantIds = (variants: HandlerVariant[]): HandlerVariant[] => {
  const spoken = new Set(variants.map((variant) => variant.id));
  const given = new Set([defaultConfig.activeVariantId]);
  return variants.map((variant) => {
    if (!given.has(variant.id)) {
      given.add(variant.id);
      return variant;
    }
    let suffix = 2;
    while (spoken.has(`${variant.id}-${suffix}`)) {
      suffix += 1;
    }
    const id = `${variant.id}-${suffix}`;
    spoken.add(id);
    return { ...variant, id };
  });
};
