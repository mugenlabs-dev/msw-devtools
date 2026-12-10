import type { PackageRelease } from "../changelog/types";

/**
 * Releases of `@mugenlabs/msw-devtools`, newest first. Add an entry when a
 * version is published: the text comes from packages/core/CHANGELOG.md, written
 * for someone upgrading, and the date is the npm publish date.
 * Plain text, with `backticks` for code.
 */
export const PACKAGE_RELEASES: PackageRelease[] = [
  {
    added: [
      "Support for MSW 2.x and 3.x on the same public API (`msw: ^2.0.0 || ^3.0.0`).",
      "`setPersistenceKey`, from `@mugenlabs/msw-devtools/persistence`, chooses the localStorage key so two bundles on one origin can keep separate panel state. Call it in its own module and import that module before the main package; a call made after the store has loaded logs a warning and is ignored. The default key is still `msw-devtools-store`.",
      "New type exports from the root and `/types`: `RestHandlerLike`, `GraphqlHandlerLike` (the handler shapes the register functions accept) and `HandlerOptions`.",
    ],
    breaking: [
      "Behaviour change: toggling a mock now clears each adapter's whole cache before it refetches, instead of refetching over the old payload (`refetchQueries` and `invalidateQueries` left the mocked body on screen).",
      "TanStack Query now calls `queryClient.resetQueries()`: every query returns to its initial state, including inactive ones and infinite queries (back to the first page); active queries refetch.",
      "SWR now calls `mutate(() => true, undefined, { revalidate: true })`: every key becomes `undefined` first, including keys you use for local state.",
      "Apollo now calls `client.resetStore()`, which also clears local-only cache fields, runs `onResetStore` callbacks and rejects in-flight queries. `ApolloClientLike` now needs `resetStore` instead of `refetchQueries`, so update hand-written mocks of it.",
    ],
    bump: "minor",
    changed: [
      "GraphQL wrappers are built from your handler constructor instead of importing `graphql` / `GraphQLHandler` from the MSW root (removed in MSW 3), which also avoids MSW 3 attaching a hidden subscription sibling from `graphql.link().operation()`. Prefer `graphql.link` in app code; on MSW 3 import `graphql` from `msw/graphql`.",
      "`WorkerOptions.onUnhandledRequest` still works: it is passed as both `onUnhandledRequest` (MSW 2) and `onUnhandledFrame` (MSW 3).",
      "`stopWorker()` now awaits `worker.stop()`, which is async in MSW 3.",
      "`registerGraphqlMocks` now throws at registration when a handler or variant is not a GraphQL handler (for example an `http.*` handler), instead of failing later in `startWorker()`, and rejects GraphQL subscription handlers, which are not supported. `registerRestMocks` throws the same way for a GraphQL handler. The types reject the mixed-up cases too.",
      'Document navigations and form submissions (`request.mode === "navigate"`) are ignored by the LIVE request tracker.',
      "Accepts `@tanstack/react-devtools` 0.10 as a peer (`^0.9.0 || ^0.10.0`), so installs with the current TanStack DevTools no longer report an unmet peer. The `@tanstack/pacer` dependency is updated to 0.23.",
    ],
    date: "2026-11-19",
    fixed: [],
    headline:
      "Works with MSW 2.x and 3.x on the same API, and toggling a mock now clears each adapter's cache before refetching.",
    prs: [51, 53],
    url: "https://github.com/mugenlabs-dev/msw-devtools/commit/c8031d1",
    version: "0.10.0",
  },
  {
    added: [],
    breaking: [],
    bump: "patch",
    changed: [
      "The npm page now links to the documentation site at msw-devtools.mugenlabs.dev.",
      'The main entry is marked `"use client"`, so React Server Components frameworks such as Next.js treat the panel as a client module without a wrapper file.',
    ],
    date: "2026-10-25",
    fixed: [],
    headline:
      "The npm page links to the docs site, and the package works as a client module in React Server Components frameworks.",
    prs: [49, 50],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.9.3",
    version: "0.9.3",
  },
  {
    added: [],
    breaking: [],
    bump: "patch",
    changed: [
      "The `wonka` peer range is now `^6.3.2`, the oldest version `@urql/core` 5 works with. Any app using the URQL adapter already has it.",
    ],
    date: "2026-10-23",
    fixed: [],
    headline: "The `wonka` peer range now starts at the oldest version `@urql/core` 5 works with.",
    prs: [47, 48],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.9.2",
    version: "0.9.2",
  },
  {
    added: [],
    breaking: [],
    bump: "patch",
    changed: [
      "Operation rows are memoised effectively: the select and toggle callbacks are stable, so toggling one mock no longer re-renders every row.",
    ],
    date: "2026-10-23",
    fixed: [
      "The delay is capped at 60 seconds, so a typo can no longer stall a request indefinitely. Saved delays above the cap are clamped when loaded.",
      'Operation rows no longer nest the enable toggle inside a `role="button"` element: each row now has a real select button and a separate toggle button, and the selected row is marked with `aria-current`.',
      "The Response JSON editor has an accessible label and sets `aria-invalid` while its content is not valid JSON.",
    ],
    headline:
      "Accessibility and performance fixes in the panel, and a 60 second cap on mock delays.",
    prs: [44, 45],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.9.1",
    version: "0.9.1",
  },
  {
    added: [],
    breaking: ["`engines.node` is now `>=20.0.0`; Node 18 is end-of-life and was never tested."],
    bump: "minor",
    changed: [
      "`zustand` is now a regular dependency instead of a required peer, so apps no longer need to install it.",
      "`react-dom`, `swr`, `graphql` and `@apollo/client` are no longer peer dependencies. The package never imports them: the SWR and Apollo adapters only call the client you pass in.",
      "The npm README is now generated from the repository README, so it includes the production, compatibility and upgrade sections it was missing.",
    ],
    date: "2026-10-23",
    fixed: [],
    headline:
      "Lighter install: fewer peer dependencies, `zustand` bundled, Node 20 minimum and a complete npm README.",
    prs: [42, 43],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.9.0",
    version: "0.9.0",
  },
  {
    added: [
      "A console warning flags two different requests registered under the same name, where the second silently replaced the first.",
      '`RestMethod` gains `"head" | "options" | "all"` and `GraphQLOperationType` gains `"operation"`.',
      "`startWorker(options)` warns when its options are ignored because the worker had already started.",
    ],
    breaking: [
      "GraphQL handlers registered with a RegExp are now named after the pattern (for example `/^GetUser/`) instead of all sharing `UnknownOperation`. Saved settings for a single RegExp GraphQL mock are reset once by the rename.",
    ],
    bump: "minor",
    changed: [
      "The JSON editor prefill runs only in the browser, uses the selected variant, and never replaces a body captured from a real request.",
    ],
    date: "2026-10-23",
    fixed: [
      "Settings are no longer rewritten to localStorage on every intercepted request, a full or blocked localStorage no longer breaks request handling, and settings stay in sync across open tabs instead of a stale tab overwriting them.",
      "`http.all()` handlers keep matching every method (named `ALL /path`), and `graphql.operation()` handlers keep matching mutations. Previously they were narrowed to GET and to queries.",
      "The urql exchange refetches queries whose mock has a custom `operationName` or a RegExp handler.",
      "Registering a mock after the worker started no longer removes handlers the app added with `worker.use()`.",
      "The LIVE list is only cleared when the page changes, not on every `history.replaceState` call.",
    ],
    headline:
      "Eight bug fixes covering persistence, `http.all()` / `graphql.operation()` matching, RegExp names, urql refetching and worker handling.",
    prs: [40, 41],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.8.0",
    version: "0.8.0",
  },
  {
    added: [],
    breaking: [],
    bump: "patch",
    changed: [],
    date: "2026-10-22",
    fixed: [
      "Saved settings for mocks registered after the worker starts (for example by a lazily loaded route) are no longer deleted on reload.",
      "Streaming and other non-JSON mocked responses are returned straight away. Previously the devtools waited to read the whole body, so a streaming or server-sent-events handler never responded.",
      "The SWR adapter revalidates without clearing SWR's cache first, so components keep their data instead of flashing back to loading.",
      "Header overrides are merged into the handler's own headers instead of replacing all of them, and an invalid header name no longer turns the response into a 500.",
      "Path and operation-name regexes with the `g` or `y` flag no longer match only every other request in the LIVE tracking.",
    ],
    headline:
      "Five bug fixes: late-registered mock settings, streaming responses, SWR cache flashes, header overrides and global regexes.",
    prs: [38, 39],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.7.4",
    version: "0.7.4",
  },
  {
    added: [],
    breaking: [],
    bump: "patch",
    changed: [
      "Improved panel chrome CSS: overflow clip, fine-pointer hover gating, `:focus-visible` rings, hit targets, tabular numbers, overscroll containment, OKLCH / `color-mix` theme tokens and reduced-motion-aware transitions.",
      "Operation names now truncate with an ellipsis that keeps the LIVE badge visible.",
    ],
    date: "2026-10-08",
    fixed: [],
    headline:
      "Panel CSS polish: focus rings, touch targets, theme tokens and reduced-motion support.",
    prs: [24, 25],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.7.3",
    version: "0.7.3",
  },
  {
    added: [],
    breaking: [],
    bump: "patch",
    changed: [
      "The npm README is synced with the current event contract and the bounded `@tanstack/react-devtools` `^0.9.0` peer.",
    ],
    date: "2026-10-04",
    fixed: [
      '`"delay-override"` is dispatched when the delay input changes and `"error-override"` when an error override is set, matching the 0.7.0 override-event pattern so adapters refetch immediately.',
    ],
    headline: "Changing the delay or an error override now refetches immediately.",
    prs: [15, 17, 18],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.7.2",
    version: "0.7.2",
  },
  {
    added: [],
    breaking: [],
    bump: "patch",
    changed: [
      "The optional peer `@tanstack/react-devtools` is bounded to `^0.9.0` so a future breaking 0.x release cannot be pulled into the plugin.",
    ],
    date: "2026-10-04",
    fixed: [],
    headline: "The optional `@tanstack/react-devtools` peer is bounded to `^0.9.0`.",
    prs: [11, 12, 13],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.7.1",
    version: "0.7.1",
  },
  {
    added: [
      "`stopWorker()` stops the MSW service worker and detaches the devtools from it (registry subscription, request tracker listener and SPA navigation patch). Registered mocks and persisted configuration are kept, so a later `startWorker()` resumes cleanly.",
      '`OperationHandlesFor<Defs>`, the new return type of `registerRestMocks` / `registerGraphqlMocks`: a tuple of `OperationHandle<Name>` also keyed by the literal `operationName`s, so `handles["typo"]` is a compile-time error whenever every def has an explicit name. Defs with auto-derived names keep `string` keys. `OperationHandle` gains an optional `Name` type parameter.',
      '`affectsOperation(event, name)` helper for custom adapters, and the exported `ALL_OPERATIONS` sentinel (`"*"`).',
      '`"status-override"` and `"headers-override"` events (new `MockChangeType` values), so clients refetch and show the overridden response immediately.',
      "`resolveActiveVariant` is exported.",
      "`{ once: true }` handler options are carried over (from the first variant), and RegExp paths passed to `http.*` are supported for matching, display and live tracking.",
      "GraphQL descriptors expose the endpoint as `endpoint` and the matched operation name as `graphqlOperationName`.",
      "`./package.json` is exposed in the package `exports` map.",
    ],
    breaking: [
      "Variant ids are now stable instead of positional: a labelled variant gets an id derived from its label (for example `not-found-empty`) and an unlabelled one from its handler. Any unknown `activeVariantId`, including ids persisted by older versions, resolves to the first variant in the handler and the panel instead of passing through.",
      "`RestMockDescriptor.path` is now `string | RegExp`.",
      "Peer ranges for `@apollo/client`, `@tanstack/react-query`, `@urql/core`, `graphql`, `swr` and `wonka` are now bounded caret ranges (for example `^3.0.0 || ^4.0.0` for Apollo) instead of open `>=` ranges, so a future major of those packages is no longer accepted without an update.",
      '"Enable all" and "Disable all" dispatch a single event whose `operationName` is the `ALL_OPERATIONS` sentinel (`"*"`) instead of one event per operation, so adapters refetch once. `useMockRefetch` and the urql exchange treat it as matching every operation; custom adapters that filter by operation name should handle it, for example with `affectsOperation(event, name)`.',
    ],
    bump: "minor",
    changed: [
      "`@tanstack/pacer` is pinned to `^0.22.0` instead of an open `>=` range.",
      "`createApolloAdapter` is typed against a structural `ApolloClientLike` (`{ refetchQueries }`), so it accepts both Apollo Client 3 and 4 clients.",
      "`createMswDevToolsPlugin` now returns `TanStackDevtoolsReactPlugin` from `@tanstack/react-devtools`, declared as an optional peer dependency.",
      "GraphQL handlers created with `graphql.link(endpoint)` stay scoped to that endpoint instead of matching the operation on every URL.",
      "Reads of MSW's private handler fields are centralised behind runtime-checked accessors, so an incompatible MSW release fails with a clear error instead of producing handlers that never match.",
      "`engines.node` is relaxed from `>=22` to `>=18`.",
      "The sort dropdown has an accessible name, operation rows are memoised so a single toggle no longer re-renders the whole list, and the toggle hover colour moved into the theme.",
      "The urql `mockRefetchExchange` keeps its own listener per client and only tracks queries (fixing unbounded growth from mutations); it holds the client weakly so it can be garbage collected.",
    ],
    date: "2026-09-03",
    fixed: [
      "Mocks registered after `startWorker()` has resolved (for example from lazily loaded routes) now install MSW handlers; previously they showed up in the panel but never intercepted requests.",
      "GraphQL mocks registered with a custom `operationName` now match requests; previously they never did.",
      "Status code overrides outside the 200-599 range are ignored, and 204, 205 and 304 overrides return an empty body, instead of throwing inside the resolver and surfacing as an opaque 500.",
      "Non-JSON handler responses (text, HTML, binary) are preserved when only a status code or headers override is set, instead of replacing the body with `null`.",
      "The Apollo, TanStack Query and SWR adapters no longer surface failed refetches as unhandled promise rejections (for example with the network-error override).",
      "The function returned by `registerAdapter` only unregisters the adapter it registered; a stale unregister can no longer tear down a newer adapter with the same id.",
      "Corrupt or hand-edited persisted state in `localStorage` is sanitised instead of throwing while the store is created, which could crash the host application on import.",
      "An operation updated before the store has synced with the registry gets default config fields, so it can no longer silently pass through.",
      'The headers editor only commits valid JSON, debounces writes like the JSON editor and clears the "Invalid JSON" state after a reset; previously every keystroke was written to the persisted store.',
      "The operation detail pane remounts when another operation is selected, so a pending JSON edit is no longer dropped and invalid text from the previous operation no longer stays on screen.",
      "MSW `*` wildcards in REST paths (for example `/users/*`) are treated as wildcards when tracking which operations have been requested.",
      "The request tracker no longer leaves its `request:start` listener attached on teardown.",
    ],
    headline:
      "Stable variant ids, `stopWorker()`, literal-typed operation handles, bounded peer ranges, and a batch of reliability fixes.",
    prs: [9],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.7.0",
    version: "0.7.0",
  },
  {
    added: [
      "`registerRestMocks` and `registerGraphqlMocks` now return `OperationHandles`: an array of branded `OperationHandle` objects (destructurable in registration order) that is also indexable by `operationName`. Previously they returned `void`, so this is additive.",
      "`useMockRefetch` accepts an `OperationHandle | string`. Passing a handle keeps the operation name type-safe and avoids the silent no-op of a mistyped string; existing string usage keeps working.",
      "New `OperationHandle` and `OperationHandles` types exported from the package root and the `./types` subpath.",
    ],
    breaking: [],
    bump: "minor",
    changed: [
      "Build output is minified and no longer ships sourcemaps in the published tarball, roughly halving the shipped JavaScript size.",
    ],
    date: "2026-07-26",
    fixed: [
      "Includes the fixes from 0.5.2, which was never published: a race in `startWorker` that could create duplicate MSW workers and double-register request listeners when called concurrently; live captured traffic overwriting unsaved edits in the JSON override editor; REST handlers registered with relative paths (for example `/api/users`) now match the request pathname so their live status is tracked; `history` methods and the `popstate` listener are restored via a new operation-tracker teardown.",
      "Re-registering an adapter with the same id cleans up the previous adapter's subscription; the urql exchange removes its previous mock-update listener when recreated, avoiding stacked refetches; stale `content-length`, `content-encoding` and `transfer-encoding` headers are stripped when applying JSON overrides.",
      'Keyboard-toggling a mock no longer also opens the operation detail pane; collapsible group headers have `aria-expanded`; the headers editor shows an "Invalid JSON" indicator instead of silently ignoring malformed input; the enable/disable toggle guards against undefined config; empty-string JSON overrides are treated consistently between the editor value and the override indicator.',
    ],
    headline:
      "Type-safe operation handles from the register functions, and a roughly half-size minified build.",
    prs: [7, 8],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.6.0",
    version: "0.6.0",
  },
  {
    added: ["Lucide SVG icons across the plugin UI for improved visual clarity."],
    breaking: [],
    bump: "patch",
    changed: [],
    date: "2026-04-27",
    fixed: [
      "Typecheck errors in hover state variables caused by narrow literal types from the `as const` theme.",
    ],
    headline: "Lucide icons across the panel UI and a typecheck fix.",
    prs: [6],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.5.1",
    version: "0.5.1",
  },
  {
    added: [],
    breaking: [
      "The package moved under the `@mugenlabs` scope and is published as `@mugenlabs/msw-devtools` from this version, so update your install command and imports.",
    ],
    bump: "minor",
    changed: [],
    date: "2026-04-13",
    fixed: [],
    headline:
      "The package moved under the Mugenlabs org and is now published as `@mugenlabs/msw-devtools`.",
    prs: [4, 5],
    url: "https://github.com/mugenlabs-dev/msw-devtools/releases/tag/%40mugenlabs/msw-devtools%400.5.0",
    version: "0.5.0",
  },
];
