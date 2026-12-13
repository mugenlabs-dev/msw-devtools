import type { ResponseSchema } from "./response-schema";
import { findSchemaIssues } from "./response-schema";

type Validate = ResponseSchema["~standard"]["validate"];

const schemaWith = (validate: Validate): ResponseSchema => ({
  "~standard": { validate, vendor: "test", version: 1 },
});

describe("findSchemaIssues", () => {
  it("finds nothing when the schema reports no issues", async () => {
    await expect(
      findSchemaIssues(
        schemaWith(() => ({})),
        { id: 1 }
      )
    ).resolves.toStrictEqual([]);
  });

  it("hands the value to the schema", async () => {
    const validate = vi.fn<Validate>(() => ({}));
    await findSchemaIssues(schemaWith(validate), { id: 1 });
    expect(validate).toHaveBeenCalledWith({ id: 1 });
  });

  it("writes a path with keys, indexes and wrapped keys", async () => {
    const schema = schemaWith(() => ({
      issues: [
        { message: "Expected number", path: ["types", 0, { key: "slot" }] },
        { message: "Required", path: ["sprites"] },
        { message: "Expected string", path: [2, "name"] },
      ],
    }));

    await expect(findSchemaIssues(schema, {})).resolves.toStrictEqual([
      { message: "Expected number", path: "types[0].slot" },
      { message: "Required", path: "sprites" },
      { message: "Expected string", path: "[2].name" },
    ]);
  });

  it("leaves the path empty for an issue with the body as a whole", async () => {
    const schema = schemaWith(() => ({ issues: [{ message: "Expected object" }] }));

    await expect(findSchemaIssues(schema, 1)).resolves.toStrictEqual([
      { message: "Expected object", path: "" },
    ]);
  });

  it("waits for a schema that validates asynchronously", async () => {
    const schema = schemaWith(() =>
      Promise.resolve({ issues: [{ message: "Too short", path: ["name"] }] })
    );

    await expect(findSchemaIssues(schema, {})).resolves.toStrictEqual([
      { message: "Too short", path: "name" },
    ]);
  });

  it.each([
    [
      "throws",
      () => {
        throw new Error("boom");
      },
    ],
    ["rejects", () => Promise.reject(new Error("boom"))],
  ] satisfies [string, Validate][])(
    "reports a schema that %s as an issue",
    async (_how, validate) => {
      await expect(findSchemaIssues(schemaWith(validate), {})).resolves.toStrictEqual([
        { message: "The schema could not be run: boom", path: "" },
      ]);
    }
  );
});
