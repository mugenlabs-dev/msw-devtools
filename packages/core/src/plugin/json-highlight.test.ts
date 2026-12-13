import fc from "fast-check";

import type { JsonToken } from "./json-highlight";
import { tokenizeJson } from "./json-highlight";

/** The coloured pieces only, as `kind text`. */
const coloured = (text: string): string[] =>
  tokenizeJson(text)
    .filter((token) => token.kind !== "text")
    .map((token) => `${token.kind} ${token.text}`);

const joined = (tokens: JsonToken[]): string => tokens.map((token) => token.text).join("");

describe("tokenizeJson", () => {
  it("tells keys from string values", () => {
    expect(coloured('{"name": "mimikyu"}')).toStrictEqual([
      "punctuation {",
      'key "name"',
      "punctuation :",
      'string "mimikyu"',
      "punctuation }",
    ]);
  });

  it("takes a string for a key when the colon comes after spaces or a line break", () => {
    expect(coloured('"a" : 1')[0]).toBe('key "a"');
    expect(coloured('"a"\n: 1')[0]).toBe('key "a"');
  });

  it("colours numbers, with a sign, a fraction or an exponent", () => {
    expect(
      coloured("[7, -2.5, 1e9, 6.02E+23]").filter((piece) => piece.startsWith("number"))
    ).toStrictEqual(["number 7", "number -2.5", "number 1e9", "number 6.02E+23"]);
  });

  it("colours true, false and null, and not words that contain them", () => {
    expect(coloured("[true, false, null, nullable, untrue]")).toStrictEqual([
      "punctuation [",
      "literal true",
      "punctuation ,",
      "literal false",
      "punctuation ,",
      "literal null",
      "punctuation ,",
      "punctuation ,",
      "punctuation ]",
    ]);
  });

  it("keeps what is inside a string as part of the string", () => {
    expect(coloured('"a: {1, true} \\" b"')).toStrictEqual(['string "a: {1, true} \\" b"']);
  });

  it("colours a string that is still being typed up to the end of its line", () => {
    expect(coloured('{"name": "mimi\n}')).toStrictEqual([
      "punctuation {",
      'key "name"',
      "punctuation :",
      'string "mimi',
      "punctuation }",
    ]);
  });

  it("gives every piece the place it starts at", () => {
    const text = '{ "id": 7 }';

    for (const token of tokenizeJson(text)) {
      expect(text.slice(token.start, token.start + token.text.length)).toBe(token.text);
    }
  });

  it("leaves nothing out and adds nothing, for any text", () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json(), fc.string({ unit: "binary" })), (text) => {
        expect(joined(tokenizeJson(text))).toBe(text);
      })
    );
  });

  it("colours every key, string, number and literal of valid JSON", () => {
    fc.assert(
      fc.property(fc.json(), (text) => {
        // Nothing but whitespace is left uncoloured in valid JSON.
        const plain = tokenizeJson(text).filter((token) => token.kind === "text");
        expect(plain.every((token) => token.text.trim() === "")).toBe(true);
      })
    );
  });
});
