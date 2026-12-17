import { Zap } from "lucide-react";
import { CodeBlock } from "../components/code-block";
import { SectionTitle } from "../components/section-title";
import { StepNumber } from "../components/step-number";
import { VersionTabs } from "../components/version-tabs";
import { inlineCode, prose } from "../styles";

const QUICK_START_MSW2 = `import { http, HttpResponse, graphql } from "msw";
import { registerRestMocks, registerGraphqlMocks } from "@mugenlabs/msw-devtools";

const api = graphql.link("/graphql");

// REST — pass your HttpHandler directly; capture the returned handle
const [getUsers] = registerRestMocks(
  {
    handler: http.get("/api/users", () =>
      HttpResponse.json([{ id: 1, name: "Alice" }])
    ),
    group: "Users",
  },
);

// GraphQL — prefer graphql.link so the same code works on MSW 2 and 3
const [getUser] = registerGraphqlMocks(
  {
    handler: api.query("GetUser", () =>
      HttpResponse.json({ data: { user: { id: 1, name: "Alice" } } })
    ),
    group: "Users",
  },
);

// getUsers.operationName === "GET /api/users", getUser.operationName === "GetUser"`;

const QUICK_START_MSW3 = `import { http, HttpResponse } from "msw";
import { graphql } from "msw/graphql";
import { registerRestMocks, registerGraphqlMocks } from "@mugenlabs/msw-devtools";

const api = graphql.link("/graphql");

// REST — pass your HttpHandler directly; capture the returned handle
const [getUsers] = registerRestMocks(
  {
    handler: http.get("/api/users", () =>
      HttpResponse.json([{ id: 1, name: "Alice" }])
    ),
    group: "Users",
  },
);

// GraphQL — prefer graphql.link so the same code works on MSW 2 and 3
const [getUser] = registerGraphqlMocks(
  {
    handler: api.query("GetUser", () =>
      HttpResponse.json({ data: { user: { id: 1, name: "Alice" } } })
    ),
    group: "Users",
  },
);

// getUsers.operationName === "GET /api/users", getUser.operationName === "GetUser"`;

export const QuickStartSection = () => (
  <section className="mb-12">
    <SectionTitle id="quick-start">
      <Zap size={20} />
      Quick Start
    </SectionTitle>

    {/* Step 1 */}
    <div className="mb-3 flex items-center gap-2.5">
      <StepNumber n={1} />
      <span className="text-text-primary text-[15px] font-semibold">Register your handlers</span>
    </div>
    <p className={prose}>
      Pass your MSW handlers directly to <code className={inlineCode}>registerRestMocks</code> or{" "}
      <code className={inlineCode}>registerGraphqlMocks</code>. The operation name, method, and path
      are auto-derived from the handler. Each call returns type-safe{" "}
      <code className={inlineCode}>OperationHandlesFor</code> you can destructure and pass to{" "}
      <code className={inlineCode}>useMockRefetch</code> instead of hard-coding name strings:
    </p>
    <p className={prose}>
      GraphQL lives under <code className={inlineCode}>msw/graphql</code> in MSW 3. Prefer{" "}
      <code className={inlineCode}>graphql.link</code> so the same handlers work on both majors;
      only the import path differs:
    </p>
    <VersionTabs msw2={QUICK_START_MSW2} msw3={QUICK_START_MSW3} />

    {/* Step 2 */}
    <div className="mb-3 flex items-center gap-2.5">
      <StepNumber n={2} />
      <span className="text-text-primary text-[15px] font-semibold">Mount the DevTools plugin</span>
    </div>
    <p className={prose}>
      Add the TanStack DevTools component to your app with the MSW plugin. The service worker starts
      automatically when the plugin mounts. In the Next.js App Router, put this in a client
      component, marked <code className={inlineCode}>"use client"</code>, that your root layout
      renders:
    </p>
    <div className="mb-7">
      <CodeBlock lang="tsx">
        {`// App.tsx
import { TanStackDevtools } from "@tanstack/react-devtools";
import { createMswDevToolsPlugin } from "@mugenlabs/msw-devtools";
import "./mocks/setup"; // your registration calls

function App() {
  return (
    <>
      <YourApp />
      <TanStackDevtools plugins={[createMswDevToolsPlugin()]} />
    </>
  );
}`}
      </CodeBlock>
    </div>

    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">
      Choose where it runs
    </h3>
    <p className={prose}>
      The plugin bundles MSW and your mock data, and it starts a service worker that intercepts
      requests. Load it with a dynamic import behind a check, so builds that don&apos;t need it
      never download it. To test a staging or production build with data you can&apos;t get from the
      real backend, gate the import on a flag you control, such as a query parameter. The bundle is
      fetched only when the flag is set, and the mocks apply only in that browser:
    </p>
    <div className="mb-4">
      <CodeBlock lang="tsx">
        {`// main.tsx (Vite)
const params = new URLSearchParams(location.search);
if (import.meta.env.DEV || params.has("mocks")) {
  await import("./mocks/setup");
}`}
      </CodeBlock>
    </div>
    <p className={`${prose} mb-7`}>
      Render <code className={inlineCode}>{"<TanStackDevtools>"}</code> behind the same check, and
      deploy <code className={inlineCode}>mockServiceWorker.js</code> only where you want mocking.
      Anyone who sets the flag can load the panel and read the mock data, so keep secrets out of it.
    </p>

    {/* Step 3 */}
    <div className="mb-3 flex items-center gap-2.5">
      <StepNumber n={3} />
      <span className="text-text-primary text-[15px] font-semibold">
        Register adapters <span className="text-text-dimmed text-xs font-normal">(optional)</span>
      </span>
    </div>
    <p className={prose}>
      Adapters connect your data-fetching library to the devtools. When you toggle a mock or switch
      variants, the adapter resets your client's cache and refetches, so your UI updates
      immediately.
    </p>
    <div className="!mb-0">
      <CodeBlock lang="typescript">
        {`import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createTanStackQueryAdapter } from "@mugenlabs/msw-devtools/adapters/tanstack-query";
import { createRtkQueryAdapter } from "@mugenlabs/msw-devtools/adapters/rtk-query";
import { createUrqlAdapter } from "@mugenlabs/msw-devtools/adapters/urql";
import { createApolloAdapter } from "@mugenlabs/msw-devtools/adapters/apollo";
import { createAxiosAdapter } from "@mugenlabs/msw-devtools/adapters/axios";

// Pick the adapters matching your stack:
registerAdapter(createTanStackQueryAdapter(queryClient));
registerAdapter(createRtkQueryAdapter(store, pokemonApi));
registerAdapter(createUrqlAdapter());
registerAdapter(createApolloAdapter(apolloClient));
registerAdapter(createAxiosAdapter());`}
      </CodeBlock>
    </div>
  </section>
);
