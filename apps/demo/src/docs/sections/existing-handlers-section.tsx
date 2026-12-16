import { FileCode } from "lucide-react";
import { CodeBlock } from "../components/code-block";
import { SectionTitle } from "../components/section-title";
import { TipBox } from "../components/tip-box";
import { inlineCode, prose } from "../styles";

export const ExistingHandlersSection = () => (
  <section className="mb-12">
    <SectionTitle id="existing-handlers">
      <FileCode size={20} />
      Using Existing Handlers
    </SectionTitle>
    <p className={prose}>
      Most projects already have MSW handlers for unit tests, E2E, or Storybook. You can pass them
      directly to <code className={inlineCode}>registerRestMocks</code> or{" "}
      <code className={inlineCode}>registerGraphqlMocks</code> &mdash; no conversion needed.
    </p>

    {/* Basic registration */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">
      Register handlers directly
    </h3>
    <p className={prose}>
      Pass your existing MSW handlers directly. The devtools auto-derives the operation name,
      method, and path from each handler:
    </p>
    <div className="mb-6">
      <CodeBlock lang="typescript">
        {`import { registerRestMocks, registerGraphqlMocks } from "@mugenlabs/msw-devtools";

// Your existing handlers — the same ones you use in tests
import { getUserHandler, getProductsHandler } from "./mocks/handlers";
import { getUserProfileQuery, updateSettingsMutation } from "./mocks/graphql-handlers";

// Register REST handlers
registerRestMocks(
  { handler: getUserHandler, group: "Users" },
  { handler: getProductsHandler, group: "Products" },
);

// Register GraphQL handlers
registerGraphqlMocks(
  { handler: getUserProfileQuery, group: "Users" },
  { handler: updateSettingsMutation, group: "Settings" },
);`}
      </CodeBlock>
    </div>

    {/* Multiple variants */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">
      Multiple variants for the same endpoint
    </h3>
    <p className={prose}>
      If you have multiple success scenarios (e.g. full list vs empty list), use the{" "}
      <code className={inlineCode}>variants</code> array:
    </p>
    <div className="mb-6">
      <CodeBlock lang="typescript">
        {`import { registerRestMocks } from "@mugenlabs/msw-devtools";
import { http, HttpResponse } from "msw";

registerRestMocks({
  variants: [
    http.get("/api/users", () => HttpResponse.json([{ id: 1, name: "Alice" }])),
    { handler: http.get("/api/users", () => HttpResponse.json([])), label: "Empty list" },
  ],
  group: "Users",
});`}
      </CodeBlock>
    </div>

    <ul className={`${prose} mt-0 list-disc pl-5`}>
      <li>
        Give variants distinct labels. Each variant gets an id from its label, so a saved selection
        survives reloads and reordering; variants with the same label are told apart by their order,
        and the devtools log a console warning when that is the case.
      </li>
      <li>
        An override of the status, the headers or the body belongs to the variant it was written
        for. Selecting another variant clears them, and they are no longer applied when that variant
        is renamed or removed in code.
      </li>
      <li>
        <code className={inlineCode}>{"{ once: true }"}</code> is read from the first variant and
        applies to the operation as a whole. The mock stays used up until it is registered again:
        stopping and starting the worker does not renew it.
      </li>
    </ul>

    {/* Response schema */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold" id="response-schema">
      Check edited bodies against a schema
    </h3>
    <p className={prose}>
      Pass a <code className={inlineCode}>schema</code> and the panel&apos;s JSON editor lists every
      place an edited body no longer matches it. Any{" "}
      <a
        className="text-accent-purple"
        href="https://standardschema.dev"
        rel="noreferrer"
        target="_blank"
      >
        Standard Schema
      </a>{" "}
      library works (zod, valibot, arktype), and the package adds no dependency for it. It is a
      warning: the body is still served as written. The schema is checked against the whole JSON
      body, so a GraphQL schema describes the whole{" "}
      <code className={inlineCode}>{"{ data, errors }"}</code> response, not only what is inside{" "}
      <code className={inlineCode}>data</code>. This package does not call{" "}
      <code className={inlineCode}>eval</code>. zod 4 may still probe{" "}
      <code className={inlineCode}>new Function</code> unless you set{" "}
      <code className={inlineCode}>{"z.config({ jitless: true })"}</code> first; a strict
      Content-Security-Policy needs that (the playground sets it).
    </p>
    <div className="mb-6">
      <CodeBlock lang="typescript">
        {`import { registerRestMocks } from "@mugenlabs/msw-devtools";
import { z } from "zod";

const User = z.object({ id: z.number(), name: z.string() });

registerRestMocks({
  handler: getUserHandler,
  schema: User,
});

// A variant with another shape carries its own schema
registerRestMocks({
  schema: z.array(User),
  variants: [
    listUsersHandler,
    {
      handler: listUsersPagedHandler,
      label: "Paged",
      schema: z.object({ items: z.array(User) }),
    },
  ],
});`}
      </CodeBlock>
    </div>

    {/* Unmocked requests */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold" id="unmocked-requests">
      Mock a request you have no handler for
    </h3>
    <p className={prose}>
      Requests that no MSW handler answers are listed in the panel&apos;s{" "}
      <strong className="text-text-primary">Unmocked</strong> tab with the real answer they got.
      Select one and press <strong className="text-text-primary">Mock this request</strong>: it
      becomes a normal mock in the group <code className={inlineCode}>Created in the panel</code>,
      switched on and filled with that answer. It is saved in the browser with the rest of the panel
      state and can be deleted from its detail view. Nothing to register.
    </p>
    <ul className={`${prose} mt-0 list-disc pl-5`}>
      <li>It matches the exact URL of the request (the query string is ignored) and its method.</li>
      <li>
        A GraphQL request needs a named operation, and at least one GraphQL mock registered in code.
      </li>
      <li>
        Images, scripts, styles, fonts and page navigations are left out. The list keeps the last 50
        requests.
      </li>
      <li>A mock registered in code under the same name replaces the one made in the panel.</li>
      <li>
        A mock made or deleted in one tab is made or deleted in the app&apos;s other open tabs
        straight away, and the page in each of them is told to fetch again.
      </li>
      <li>
        Deleting a mock deletes its settings with it: a mock that takes the same name later starts
        from the defaults.
      </li>
      <li>
        What a tab saw is its own: its LIVE badges, the answers it captured and its list of unmocked
        requests are not shared with other tabs.
      </li>
      <li>
        When the browser&apos;s storage for the site is full, the panel says that changes are not
        being saved.
      </li>
    </ul>

    <TipBox>
      <strong className="text-text-primary">Tip:</strong> Error scenarios (401, 404, 429, 500,
      network error) are handled by the error buttons next to the status in the devtools panel
      &mdash; no need to create separate error variants.
    </TipBox>
  </section>
);
