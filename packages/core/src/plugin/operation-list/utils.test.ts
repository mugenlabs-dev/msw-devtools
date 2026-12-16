import fc from "fast-check";
import { HttpResponse, http } from "msw";
import type { HandlerVariant, MockOperationDescriptor } from "#/registry/types";
import { defaultConfig } from "#/store/store";
import type { OperationMockConfig } from "#/store/types";
import {
  countByFilter,
  filterAndSortDescriptors,
  getOverrideMarks,
  hasOverrides,
  matchesSearch,
} from "./utils";

const variant = (id: string): HandlerVariant => ({
  handler: http.get("/api/users", () => HttpResponse.json([])),
  id,
  label: id,
});

const first = variant("first");
const second = variant("second");

const rest = (operationName: string, path: RegExp | string): MockOperationDescriptor => ({
  method: "get",
  operationName,
  path,
  type: "rest",
  variants: [first, second],
});

const graphql = (operationName: string): MockOperationDescriptor => ({
  endpoint: "*",
  graphqlOperationName: operationName,
  operationName,
  operationType: "query",
  type: "graphql",
  variants: [first],
});

const config = (changes: Partial<OperationMockConfig> = {}): OperationMockConfig => ({
  ...defaultConfig,
  ...changes,
});

const labels = (changes: Partial<OperationMockConfig>, answering = first) =>
  getOverrideMarks(config(changes), answering).map((mark) => mark.label);

describe("getOverrideMarks", () => {
  it("lists nothing for a mock the panel has not changed", () => {
    expect(getOverrideMarks(config(), first)).toStrictEqual([]);
    expect(
      getOverrideMarks(config({ enabled: true, activeVariantId: "second" }), second)
    ).toStrictEqual([]);
  });

  it("names each thing that was changed", () => {
    expect(labels({ statusCode: 503 })).toStrictEqual(["503"]);
    expect(labels({ delay: 1500 })).toStrictEqual(["1500 ms"]);
    expect(labels({ customJsonOverride: "{}" })).toStrictEqual(["body"]);
    expect(labels({ customHeaders: "{}" })).toStrictEqual(["headers"]);
    expect(labels({ errorOverride: 404 })).toStrictEqual(["404"]);
    expect(labels({ errorOverride: "networkError" })).toStrictEqual(["network error"]);
  });

  it("lists them in one order: status or error, delay, body, headers", () => {
    expect(
      labels({ customHeaders: "{}", customJsonOverride: "{}", delay: 200, statusCode: 201 })
    ).toStrictEqual(["201", "200 ms", "body", "headers"]);
  });

  it("marks a status that is not served, so the row does not read as answering with it", () => {
    expect(getOverrideMarks(config({ statusCode: 4 }), first)).toStrictEqual([
      { label: "4?", title: "Status 4 is not served: use 200 to 599", tone: "error" },
    ]);
    expect(labels({ statusCode: 600 })).toStrictEqual(["600?"]);
    expect(labels({ statusCode: 199 })).toStrictEqual(["199?"]);
    expect(labels({ statusCode: 200.5 })).toStrictEqual(["200.5?"]);
    expect(labels({ statusCode: 200 })).toStrictEqual(["200"]);
    expect(labels({ statusCode: 599 })).toStrictEqual(["599"]);
  });

  it("does not list a status that is not served while an error is forced", () => {
    expect(labels({ errorOverride: 500, statusCode: 4 })).toStrictEqual(["500"]);
  });

  it("marks a forced error as an error and says it in full", () => {
    expect(getOverrideMarks(config({ errorOverride: 500 }), first)).toStrictEqual([
      { label: "500", title: "Answers with error 500", tone: "error" },
    ]);
    expect(getOverrideMarks(config({ statusCode: 500 }), first)).toStrictEqual([
      { label: "500", title: "Status set to 500", tone: "changed" },
    ]);
  });

  it("leaves the status out while a forced error answers in its place", () => {
    expect(labels({ errorOverride: 404, statusCode: 201 })).toStrictEqual(["404"]);
  });

  it("leaves out a body written for a variant that is not answering", () => {
    const written = { customJsonOverride: "{}", customJsonOverrideVariantId: "second" };
    expect(labels(written, first)).toStrictEqual([]);
    expect(labels(written, second)).toStrictEqual(["body"]);
  });

  it("leaves out a status and headers written for a variant that is not answering", () => {
    const written = {
      customHeaders: "{}",
      customHeadersVariantId: "second",
      statusCode: 404,
      statusCodeVariantId: "second",
    };
    expect(labels(written, first)).toStrictEqual([]);
    expect(labels(written, second)).toStrictEqual(["404", "headers"]);
    expect(hasOverrides(config(written), first)).toBe(false);
  });

  it("does not count an empty body", () => {
    expect(labels({ customJsonOverride: "" })).toStrictEqual([]);
  });
});

describe("hasOverrides", () => {
  it("is false for the defaults and true for any one change", () => {
    expect(hasOverrides(config(), first)).toBe(false);
    expect(hasOverrides(config({ enabled: true }), first)).toBe(false);
    for (const change of [
      { statusCode: 404 },
      { delay: 1 },
      { customJsonOverride: "[]" },
      { customHeaders: "{}" },
      { errorOverride: 401 as const },
    ]) {
      expect(hasOverrides(config(change), first)).toBe(true);
    }
  });

  it("is true while a forced error hides a status override", () => {
    expect(hasOverrides(config({ errorOverride: 404, statusCode: 201 }), first)).toBe(true);
  });
});

describe("matchesSearch", () => {
  const users = rest("List users", "/api/users");

  it("matches everything when nothing is typed", () => {
    expect(matchesSearch(users, "")).toBe(true);
    expect(matchesSearch(users, "   ")).toBe(true);
  });

  it("looks in the name and in a REST path, ignoring case and outer spaces", () => {
    expect(matchesSearch(users, "list")).toBe(true);
    expect(matchesSearch(users, " USERS ")).toBe(true);
    expect(matchesSearch(users, "/api/")).toBe(true);
    expect(matchesSearch(users, "orders")).toBe(false);
  });

  it("looks in a path given as a regular expression", () => {
    expect(matchesSearch(rest("By id", /\/api\/users\/\d+/u), "users")).toBe(true);
  });

  it("looks only in the name of a GraphQL mock", () => {
    expect(matchesSearch(graphql("GetUsers"), "getusers")).toBe(true);
    expect(matchesSearch(graphql("GetUsers"), "query")).toBe(false);
  });

  it("every piece of a mock's name finds that mock", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1 }), fc.nat(), fc.nat(), (name, from, length) => {
        const start = from % name.length;
        const piece = name.slice(start, start + 1 + (length % name.length));
        expect(matchesSearch(graphql(name), piece)).toBe(true);
      })
    );
  });
});

describe("filterAndSortDescriptors", () => {
  const users = rest("GET users", "/api/users");
  const orders = rest("GET orders", "/api/orders");
  const viewer = graphql("Viewer");
  const all = [users, orders, viewer];
  const operations = {
    "GET orders": config({ delay: 300, enabled: true }),
    "GET users": config({ enabled: true }),
    Viewer: config(),
  };
  const names = (list: MockOperationDescriptor[]) => list.map((d) => d.operationName);

  it("keeps the mocks changed in the panel for the edited filter", () => {
    expect(
      names(filterAndSortDescriptors(all, operations, new Set(), "edited", "default"))
    ).toStrictEqual(["GET orders"]);
  });

  it("applies the typed text on top of the filter, and sorts what is left", () => {
    expect(
      names(filterAndSortDescriptors(all, operations, new Set(), "enabled", "a-z", "get"))
    ).toStrictEqual(["GET orders", "GET users"]);
    expect(
      names(filterAndSortDescriptors(all, operations, new Set(), "enabled", "default", "ORDERS"))
    ).toStrictEqual(["GET orders"]);
    expect(
      filterAndSortDescriptors(all, operations, new Set(), "all", "default", "zzz")
    ).toHaveLength(0);
  });

  it("gives the whole list back when nothing is typed", () => {
    expect(
      names(filterAndSortDescriptors(all, operations, new Set(), "all", "default"))
    ).toStrictEqual(names(all));
  });

  it("counts the edited mocks among the registered ones only", () => {
    const edited = (...args: Parameters<typeof countByFilter>) => countByFilter(...args).edited;

    expect(edited(all, operations, new Set())).toBe(1);
    expect(edited([users, viewer], operations, new Set())).toBe(0);
    expect(edited(all, { ...operations, Unregistered: config({ delay: 9 }) }, new Set())).toBe(1);
    expect(edited(all, {}, new Set())).toBe(0);
  });

  it("counts what each filter lets through, as the filter itself does", () => {
    const seen = new Set([users.operationName]);
    const counts = countByFilter(all, operations, seen);

    for (const filter of ["all", "live", "enabled", "edited", "rest", "graphql"] as const) {
      expect(counts[filter]).toBe(
        filterAndSortDescriptors(all, operations, seen, filter, "default").length
      );
    }
    expect(counts.all).toBe(all.length);
    expect(counts.live).toBe(1);
  });
});
