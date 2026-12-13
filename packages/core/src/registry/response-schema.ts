/**
 * A schema for a mock's JSON response body: any object that implements the
 * Standard Schema interface (https://standardschema.dev), which zod, valibot,
 * arktype and others do. Only the part the devtools call is typed here, so
 * no schema library is a dependency.
 */
export interface ResponseSchema {
  readonly "~standard": {
    readonly validate: (value: unknown) => ResponseSchemaResult | Promise<ResponseSchemaResult>;
    readonly vendor: string;
    readonly version: 1;
  };
}

interface ResponseSchemaResult {
  /** Absent or empty when the value matches. */
  readonly issues?: readonly ResponseSchemaIssue[] | undefined;
}

interface ResponseSchemaIssue {
  readonly message: string;
  /** A segment is a key, or an object that holds one. */
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined;
}

/** One way a response body differs from its schema, ready to show. */
export interface SchemaIssue {
  message: string;
  /** Where in the body, e.g. `types[0].slot`. Empty for the body as a whole. */
  path: string;
}

const formatPath = (path: ResponseSchemaIssue["path"]): string => {
  let text = "";
  for (const segment of path ?? []) {
    const key = typeof segment === "object" ? segment.key : segment;
    if (typeof key === "number") {
      text += `[${key}]`;
    } else {
      text += text === "" ? String(key) : `.${String(key)}`;
    }
  }
  return text;
};

/**
 * The ways `value` differs from `schema`; empty when it matches. A schema
 * that throws is reported as an issue, so a broken schema is visible and
 * never breaks the panel.
 */
export const findSchemaIssues = async (
  schema: ResponseSchema,
  value: unknown
): Promise<SchemaIssue[]> => {
  try {
    const result = await schema["~standard"].validate(value);
    return (result.issues ?? []).map((issue) => ({
      message: issue.message,
      path: formatPath(issue.path),
    }));
  } catch (error) {
    return [
      {
        message: `The schema could not be run: ${error instanceof Error ? error.message : String(error)}`,
        path: "",
      },
    ];
  }
};
