import { Code2, Puzzle, Settings, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "../components/badge";
import { CodeBlock } from "../components/code-block";
import { SectionTitle } from "../components/section-title";
import { inlineCode, prose } from "../styles";

// ---------------------------------------------------------------------------
// API Entry — card-style block for a single function
// ---------------------------------------------------------------------------
const ApiEntry = ({
  badge,
  badgeVariant,
  children,
  description,
  name,
  signature,
}: {
  badge?: string;
  badgeVariant?: string;
  children?: ReactNode;
  description: string;
  name: string;
  signature: string;
}) => (
  <div
    className="group concentric border-border-primary bg-card-bg/50 hover:border-border-secondary rounded-xl border p-5 transition-[border-color,box-shadow] duration-200 hover:shadow-[0_4px_16px_rgba(0,0,0,0.1)]"
    id={`api-${name.toLowerCase().replace(/[^a-z0-9]+/gu, "-")}`}
    style={{ ["--_radius" as string]: "0.75rem", ["--_pad" as string]: "1.25rem" }}
  >
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <h4 className="text-accent-purple m-0 font-mono text-[15px] font-bold">{name}</h4>
      {badge ? <Badge variant={badgeVariant}>{badge}</Badge> : null}
    </div>
    <div className="concentric-inner bg-bg-tertiary/60 mb-3 px-3 py-2">
      <code className="code-scroll-fade text-text-secondary block overflow-x-auto font-mono text-[12.5px] leading-relaxed whitespace-pre">
        {signature}
      </code>
    </div>
    <p className="text-text-tertiary m-0 text-[13.5px] leading-relaxed">{description}</p>
    {children}
  </div>
);

// ---------------------------------------------------------------------------
// Category heading with icon
// ---------------------------------------------------------------------------
const ApiCategory = ({
  children,
  description,
  icon,
  title,
}: {
  children: ReactNode;
  description?: string;
  icon: ReactNode;
  title: string;
}) => (
  <div className="mt-10 mb-6 first:mt-4">
    <div className="mb-1 flex items-center gap-2.5">
      <span className="bg-accent-purple/10 text-accent-purple flex size-8 items-center justify-center rounded-lg">
        {icon}
      </span>
      <h3 className="text-text-primary m-0 text-[17px] font-bold">{title}</h3>
    </div>
    {description ? (
      <p className="text-text-muted mt-1 mb-4 ml-[42px] text-[13px]">{description}</p>
    ) : (
      <div className="mb-4" />
    )}
    <div className="flex flex-col gap-3">{children}</div>
  </div>
);

// ---------------------------------------------------------------------------
// Param table — cleaner styling
// ---------------------------------------------------------------------------
const ParamTable = ({
  params,
}: {
  params: Array<{ defaultVal?: string; description: string; name: string; type: string }>;
}) => (
  <div className="border-border-primary mt-3 overflow-x-auto rounded-lg border">
    <table className="w-full border-collapse text-[12.5px]">
      <thead>
        <tr className="bg-bg-tertiary/40">
          {["Parameter", "Type", "Default", "Description"].map((h) => (
            <th
              className="border-border-primary text-text-muted border-b px-3 py-2 text-start text-[11px] font-semibold tracking-wider uppercase"
              key={h}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {params.map((p) => (
          <tr className="border-border-primary border-b last:border-b-0" key={p.name}>
            <td className="text-accent-blue px-3 py-2 font-mono font-medium">{p.name}</td>
            <td className="text-text-secondary px-3 py-2 font-mono">{p.type}</td>
            <td className="text-text-dimmed px-3 py-2 font-mono">{p.defaultVal ?? "\u2014"}</td>
            <td className="text-text-tertiary px-3 py-2">{p.description}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

// ---------------------------------------------------------------------------
// API Reference Section
// ---------------------------------------------------------------------------
export const ApiReferenceSection = () => (
  <section className="mb-12">
    <SectionTitle id="api-reference">
      <Code2 size={20} />
      API Reference
    </SectionTitle>
    <p className={prose}>
      The essentials you need to get started, plus advanced exports for custom integrations.
    </p>
    <p className={prose}>
      The API is the same on MSW 2 and MSW 3. Only your MSW imports differ: on MSW 3,{" "}
      <code className={inlineCode}>graphql</code> comes from{" "}
      <code className={inlineCode}>msw/graphql</code> and only has{" "}
      <code className={inlineCode}>link</code>.{" "}
      <code className={inlineCode}>WorkerOptions.onUnhandledRequest</code> keeps its name on both
      majors; on MSW 3 it is applied as <code className={inlineCode}>onUnhandledFrame</code>. Always
      await <code className={inlineCode}>stopWorker()</code>, since MSW 3 stops the worker
      asynchronously.
    </p>

    {/* ── Core ── */}
    <ApiCategory
      description="The functions you'll use in every project."
      icon={<Sparkles size={16} />}
      title="Core"
    >
      <ApiEntry
        badge="OperationHandlesFor<Defs>"
        badgeVariant="green"
        description="Register one or more REST mocks from MSW HttpHandlers. Operation metadata (method, path, operationName) is auto-derived from the handler. Throws at registration if a handler or variant is a GraphQL handler. Returns type-safe operation handles — an array (destructurable in registration order) that is also indexable by operationName — to pass to useMockRefetch instead of raw strings."
        name="registerRestMocks"
        signature="registerRestMocks<const Defs extends readonly RestMockDef[]>(...defs: Defs): OperationHandlesFor<Defs>"
      >
        <ParamTable
          params={[
            {
              description: "MSW HttpHandler (shorthand for single variant)",
              name: "def.handler",
              type: "HttpHandler",
            },
            {
              description:
                "Multiple handler variants for the same endpoint: a bare handler or { handler, label, schema }",
              name: "def.variants",
              type: "HandlerVariantInput<HttpHandler>[]",
            },
            {
              description: "Override the auto-derived operation name",
              name: "def.operationName",
              type: "string",
            },
            {
              description: "Optional grouping label",
              name: "def.group",
              type: "string",
            },
            {
              description:
                "Standard Schema (zod, valibot, arktype) for the JSON body. The editor warns where an edit does not match.",
              name: "def.schema",
              type: "ResponseSchema",
            },
          ]}
        />
      </ApiEntry>
      <ApiEntry
        badge="OperationHandlesFor<Defs>"
        badgeVariant="green"
        description="Register one or more GraphQL mocks from MSW GraphQL handlers (msw root on 2.x, msw/graphql on 3.x). Prefer graphql.link. Operation metadata (operationName, operationType) is auto-derived from the handler. Throws at registration if a handler or variant is not a GraphQL handler, or is a subscription handler (not supported). Returns type-safe operation handles — an array (destructurable in registration order) that is also indexable by operationName — to pass to useMockRefetch instead of raw strings."
        name="registerGraphqlMocks"
        signature="registerGraphqlMocks<const Defs extends readonly GraphqlMockDef[]>(...defs: Defs): OperationHandlesFor<Defs>"
      >
        <ParamTable
          params={[
            {
              description: "MSW GraphQL handler (shorthand for single variant)",
              name: "def.handler",
              type: "GraphqlHandlerLike",
            },
            {
              description: "Multiple handler variants for the same operation",
              name: "def.variants",
              type: "HandlerVariantInput<GraphqlHandlerLike>[]",
            },
            {
              description: "Override the auto-derived operation name",
              name: "def.operationName",
              type: "string",
            },
            {
              description: "Override the auto-derived operation type",
              name: "def.operationType",
              type: '"query" | "mutation" | "operation"',
            },
            {
              description: "Optional grouping label",
              name: "def.group",
              type: "string",
            },
            {
              description:
                "Standard Schema (zod, valibot, arktype) for the JSON body. The editor warns where an edit does not match.",
              name: "def.schema",
              type: "ResponseSchema",
            },
          ]}
        />
      </ApiEntry>
      <ApiEntry
        badge="TanStackDevtoolsReactPlugin"
        badgeVariant="default"
        description="Creates a TanStack DevTools plugin that auto-starts the MSW service worker on mount. No manual worker setup required. The panel is drawn in the theme of TanStack Devtools, light or dark, and changes with it."
        name="createMswDevToolsPlugin"
        signature="createMswDevToolsPlugin(options?: MswDevToolsPluginOptions): TanStackDevtoolsReactPlugin"
      >
        <ParamTable
          params={[
            {
              defaultVal: "true",
              description: "Whether the devtools panel starts open",
              name: "options.defaultOpen",
              type: "boolean",
            },
            {
              defaultVal: "'MSW Mocks'",
              description: "Plugin display name",
              name: "options.name",
              type: "string",
            },
          ]}
        />
      </ApiEntry>
      <ApiEntry
        badge="ReactElement"
        badgeVariant="default"
        description="The panel as a React component, for rendering it without createMswDevToolsPlugin. It starts the worker when it mounts."
        name="MswDevToolsPlugin"
        signature="<MswDevToolsPlugin theme?: 'dark' | 'light' />"
      >
        <ParamTable
          params={[
            {
              defaultVal: "'dark'",
              description:
                "The colours the panel is drawn in. createMswDevToolsPlugin passes the theme of TanStack Devtools.",
              name: "theme",
              type: "'dark' | 'light'",
            },
          ]}
        />
      </ApiEntry>
      <ApiEntry
        badge="() => void"
        badgeVariant="muted"
        description="Register a data-fetching adapter. When mock config changes, the adapter automatically refetches queries. Returns an unregister function for cleanup. Change kinds include toggle, variant, json-override, status-override, headers-override, and bulk enable-all / disable-all. Pass one of the built-in adapters, or your own object of type MswDevToolAdapter."
        name="registerAdapter"
        signature="registerAdapter(adapter: MswDevToolAdapter): () => void"
      >
        <ParamTable
          params={[
            {
              description:
                "Names the adapter. Registering a second adapter with the same id replaces the first.",
              name: "adapter.id",
              type: "string",
            },
            {
              description:
                "Runs after each change to a mock, in this tab or in another one. Bulk changes send ALL_OPERATIONS as the name.",
              name: "adapter.onMockUpdate",
              type: "(operationName: string, changeType: MockChangeType) => void",
            },
            {
              description:
                "Optional. Runs once when the adapter is registered. A function it returns runs when the adapter is unregistered.",
              name: "adapter.setup",
              type: "() => (() => void) | undefined",
            },
          ]}
        />
      </ApiEntry>
    </ApiCategory>

    {/* ── React Hooks ── */}
    <ApiCategory
      description="React hooks for integrating with the mock system."
      icon={<Puzzle size={16} />}
      title="React Hooks"
    >
      <ApiEntry
        badge="void"
        badgeVariant="muted"
        description="Listens for mock update events matching the given operation and calls your refetch callback. Accepts either an OperationHandle (recommended — returned from registration, so typos are caught at build time) or a raw operation name string. Matches per-operation events and bulk All on / All off via affectsOperation. Use with Axios or plain fetch."
        name="useMockRefetch"
        signature="useMockRefetch(operation: OperationHandle | string, refetch: () => void): void"
      >
        <div className="mt-3">
          <CodeBlock lang="tsx">
            {`const [users] = registerRestMocks({ handler: usersHandler });

function UserCard() {
  const { data, refetch } = useMyFetch("/api/users/1");
  useMockRefetch(users, refetch); // or useMockRefetch("GET /api/users/1", refetch)
  return <div>{data?.name}</div>;
}`}
          </CodeBlock>
        </div>
      </ApiEntry>
    </ApiCategory>

    {/* ── Advanced ── */}
    <ApiCategory
      description="For custom integrations. Most apps won't need these."
      icon={<Settings size={16} />}
      title="Advanced"
    >
      <ApiEntry
        badge="void"
        badgeVariant="muted"
        description="Sets the localStorage key for panel state. Call it from @mugenlabs/msw-devtools/persistence in its own module, and import that module before the main package: the store reads the key once when it loads. A later call logs a warning and is ignored. The default key is msw-devtools-store. Two bundles on one origin need different keys or they overwrite each other."
        name="setPersistenceKey"
        signature="setPersistenceKey(key: string): void"
      />
      <ApiEntry
        badge="string"
        badgeVariant="green"
        description='Returns the localStorage key the store reads: the one set with setPersistenceKey, or DEFAULT_PERSISTENCE_KEY ("msw-devtools-store"), which the same entry exports. Import both from @mugenlabs/msw-devtools/persistence.'
        name="getPersistenceKey"
        signature="getPersistenceKey(): string"
      />
      <ApiEntry
        badge="Promise<SetupWorker>"
        badgeVariant="blue"
        description="Manually start the MSW service worker with custom options. The plugin auto-starts the worker on mount — only use this if you need a custom serviceWorkerUrl or other non-default options. If the worker is already running, the plugin skips auto-start."
        name="startWorker"
        signature="startWorker(options?: WorkerOptions): Promise<SetupWorker>"
      >
        <ParamTable
          params={[
            {
              defaultVal: "'bypass'",
              description:
                "How to handle requests with no matching handler. Public name stays onUnhandledRequest; on MSW 3 it is also applied as onUnhandledFrame.",
              name: "options.onUnhandledRequest",
              type: "'bypass' | 'warn' | 'error'",
            },
            {
              defaultVal: "true",
              description: "Suppress MSW console logging",
              name: "options.quiet",
              type: "boolean",
            },
            {
              defaultVal: "'/mockServiceWorker.js'",
              description: "Custom path to the service worker script",
              name: "options.serviceWorkerUrl",
              type: "string",
            },
          ]}
        />
        <div className="mt-3">
          <CodeBlock lang="typescript">
            {`// Example: app deployed under a sub-path (e.g. GitHub Pages)
import { startWorker } from "@mugenlabs/msw-devtools";

void startWorker({
  serviceWorkerUrl: "/my-app/mockServiceWorker.js",
});`}
          </CodeBlock>
        </div>
      </ApiEntry>
      <ApiEntry
        badge="Promise<void>"
        badgeVariant="default"
        description="Stops the MSW service worker started by startWorker() and detaches everything the devtools attached to it (registry subscription, request tracker, SPA navigation patch). Registered mocks and persisted configuration are kept, so a later startWorker() resumes where it left off; the LIVE list and the Unmocked list are emptied, since nothing is intercepted while the worker is stopped. Useful in tests and hot-reload setups."
        name="stopWorker"
        signature="stopWorker(): Promise<void>"
      />
      <ApiEntry
        badge="object"
        badgeVariant="default"
        description="Every mock registered on the page. getAll() and get(operationName) read the descriptors, size counts them, subscribe(listener) runs the listener when the list changes and returns an unsubscribe function, and unregister(operationName) takes a mock out."
        name="mockRegistry"
        signature="mockRegistry.getAll(): MockOperationDescriptor[]"
      />
      <ApiEntry
        badge="hook"
        badgeVariant="default"
        description="The panel's state as a Zustand hook: the settings of every mock (operations), the unmocked requests, the mocks made in the panel and the worker status. mockStore is the same store outside React, with getState() and subscribe(listener)."
        name="useMockStore / mockStore"
        signature="useMockStore<T>(selector: (state: MockStoreState) => T): T"
      >
        <div className="mt-3">
          <CodeBlock lang="typescript">
            {`import { mockStore, useMockStore } from "@mugenlabs/msw-devtools";

// In a component
const status = useMockStore((state) => state.workerStatus);

// Anywhere else
mockStore.getState().setEnabled("GET /api/users", true);
mockStore.getState().setDelay("GET /api/users", 2000);`}
          </CodeBlock>
        </div>
      </ApiEntry>
      <ApiEntry
        badge="type"
        badgeVariant="default"
        description="The state and actions of useMockStore and mockStore: operations (an OperationMockConfig per operation name), workerStatus, unmockedRequests, panelMocks, the filter, sort and grouping of the list, and setters such as setEnabled, setActiveVariant, setDelay and setErrorOverride."
        name="MockStoreState"
        signature='{ operations: Record<string, OperationMockConfig>, workerStatus: "idle" | "starting" | "active" | "error", ... }'
      />
      <ApiEntry
        badge="type"
        badgeVariant="default"
        description='The settings of one mock in the store. delay is in milliseconds, and the store keeps at most 60,000 (60 seconds): a longer one is stored as 60,000. errorOverride is 401, 404, 429, 500, "networkError", or null for no error.'
        name="OperationMockConfig"
        signature="{ enabled, activeVariantId, delay, statusCode, customHeaders, customJsonOverride, errorOverride, ... }"
      />
      <ApiEntry
        badge="type"
        badgeVariant="default"
        description="What you pass as a variant: a bare handler, or an object that also gives the variant a label and a schema."
        name="HandlerVariantInput"
        signature="HandlerVariantInput<H> = H | { handler: H, label?: string, schema?: ResponseSchema }"
      />
      <ApiEntry
        badge="type"
        badgeVariant="default"
        description="One change to a mock, as affectsOperation takes it. An adapter gets the same two values as the arguments of onMockUpdate."
        name="MockUpdateEvent"
        signature="{ operationName: string, changeType: MockChangeType }"
      />
      <ApiEntry
        badge='"*"'
        badgeVariant="muted"
        description='Sentinel operationName ("*") on bulk enable-all / disable-all events, and on the one event sent when another tab changed several mocks. Built-in cache adapters ignore the name and refetch everything; custom adapters that compare operationName with === miss All on / All off. Match with affectsOperation instead.'
        name="ALL_OPERATIONS"
        signature='const ALL_OPERATIONS: "*"'
      />
      <ApiEntry
        badge="boolean"
        badgeVariant="green"
        description='Returns true when a mock update event applies to the given operation — either a per-operation match or a bulk ALL_OPERATIONS ("*") event. useMockRefetch and the URQL mockRefetchExchange already use this.'
        name="affectsOperation"
        signature="affectsOperation(event: MockUpdateEvent, operationName: string): boolean"
      />
      <ApiEntry
        badge="union"
        badgeVariant="default"
        description='Change kind on each adapter event. Every edit in the panel dispatches one, so clients refetch the overridden response: "status-override" and "headers-override" for a status code or header edit, "reset" when Reset all puts a mock back. All on / All off dispatch a single event whose operationName is ALL_OPERATIONS. A change made in another tab dispatches the same events in this one.'
        name="MockChangeType"
        signature={
          '"toggle" | "variant" | "json-override" | "status-override" | "headers-override" | "delay-override" | "error-override" | "reset" | "enable-all" | "disable-all"'
        }
      />
      <ApiEntry
        badge="type"
        badgeVariant="default"
        description="A schema for a mock's JSON body: any object that implements Standard Schema (zod, valibot, arktype). Pass it as schema on a mock or on a variant."
        name="ResponseSchema"
        signature="schema?: ResponseSchema"
      />
      <ApiEntry
        badge="type"
        badgeVariant="default"
        description="An entry of the Unmocked list, read from the store's unmockedRequests. status and responseJson are null until the real answer arrives, or when it was not JSON or too long to keep."
        name="UnmockedRequest"
        signature="{ key, method, url, graphql: GraphQLRequestOperation | null, count, status, responseJson }"
      />
      <ApiEntry
        badge="type"
        badgeVariant="default"
        description="A mock created in the panel, as saved in the store's panelMocks under its operation name."
        name="PanelMock"
        signature="{ method, url, graphql, status, body }"
      />
      <ApiEntry
        badge="type"
        badgeVariant="default"
        description="The GraphQL operation of an unmocked request or a panel-made mock. operationName is null for an operation sent without a name."
        name="GraphQLRequestOperation"
        signature='{ operationName: string | null, operationType: "query" | "mutation" }'
      />
    </ApiCategory>
  </section>
);
