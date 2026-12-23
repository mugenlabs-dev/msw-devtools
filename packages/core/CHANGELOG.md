# @mugenlabs/msw-devtools

## 0.12.2

### Patch Changes

- dd79a67: Fixes for work that overlaps and for apps open in two tabs:
  
  - A mock registered while the worker is starting, as by a lazily loaded route, answers once the worker runs. It was listed in the panel but its requests went to the network until another mock was registered.
  - `startWorker()` called while `stopWorker()` is finishing starts a new worker once the old one has stopped. It used to resolve with the worker that was being stopped.
  - Two tabs that save before they read each other keep the changes of both. The later save used to replace the other one whole, which could bring back a mock deleted in the other tab. When both change the same mock, the later save is kept.
  - A change that could not be saved because the browser's storage is full stays when another tab saves, and is saved once there is room. It used to be dropped while the panel still said it was kept.
  - Adapters no longer refetch when another tab registers a mock that is off.
  - An answer of a deleted panel-made mock that is read late is no longer shown for the next mock with its name.
  - The list of unmocked requests keeps the answer that came last when an earlier one takes longer to read.
- f0fc9c6: Adapters are told when another tab deletes a mock that is off. The tab that deleted it already sent that event, and the other tab's adapters need the same one.

## 0.12.1

### Patch Changes

- 0c41c62: `HandlerVariantInput` is exported from the package and from `/types`. The docs named it as the type of a variant, but it could not be imported. `/types` also exports `RestMockDef`, `GraphqlMockDef`, `CapturedResponse` and `ErrorOverride`, which the main entry already had. `mockRegistry` is documented as public: the README listed it while its comment called it internal. `mockStore` and `useMockStore` stay internal and are no longer listed in the README, so the store behind the panel can change without notice. The README and the docs site now give the options of `startWorker` and `createMswDevToolsPlugin`, the shape of a custom adapter, the 60-second cap on a delay, and `getPersistenceKey` and `DEFAULT_PERSISTENCE_KEY` from `/persistence`.

## 0.12.0

### Minor Changes

- 89f3a76: The panel has a new look, styled after TanStack Query Devtools, and a light theme next to the dark one. It is drawn in the theme of TanStack Devtools and changes when you change the theme there. The filters sit on one line, each in the colour of what it filters on, and the one in force shows how many mocks it lets through. `MswDevToolsPlugin` takes an optional `theme` prop, `"dark"` or `"light"`, for when you render it yourself.

## 0.11.2

### Patch Changes

- c6baa8c: **All on** and **All off** now switch only the mocks the panel lists. They used to switch every saved mock, including ones registered by a route that is not loaded: pressing **All on** on one page silently turned on mocks of another, which then answered as soon as that page was opened. What is saved for a mock that is not registered on the current page now stays as it was.
- 075e955: A change made in the panel while a delayed answer waits now applies to that answer. Before, a request that was waiting out its delay answered with what the panel held when the request was sent: switching the mock off, forcing an error, picking another variant or editing the status, headers or body had no effect until the next request. The wait itself is still the delay that was set when the request came.
- f2d0258: Deleting a mock made in the panel now removes everything kept under its name. Its settings used to stay saved, so a mock registered under the same name later came up switched on with the deleted mock's overrides. In another open tab the deleted mock also kept its captured response and its LIVE mark, and the page there was not told to fetch again, so it went on showing the mocked answer after the mock had stopped answering.
- 0df64a8: The response editor no longer shows one variant's JSON after another variant is selected. A captured body is kept with the variant that answered: selecting another variant shows that variant's own last body, or waits for its first answer, and a slow answer from the variant selected before no longer takes its place.
  
  A variant that answers without JSON (plain text, no body, or a body too long for the editor) now says so in the editor, where it used to keep the last JSON seen or wait for a first request forever.
  
  `MockStoreState.capturedResponseData` now holds, for each operation, a map from variant id to what that variant last answered with (`{ json, status, headers }`), where it held the JSON text, and `setCapturedResponse` takes the variant's id and that object. A store object built by hand needs the new shape.
- 6319805: The notice of a forced error no longer says the error answers while the mock is off. A mock that is off answers nothing, so the notice now reads "The mock is off, so the real network answers. Once on, it answers with error 500.", in a neutral colour, and its button is **Remove error**. What is served is unchanged.
- b3f78b0: The headers of a mock list what its selected variant itself sends, above the editor, which is now labelled **Headers to add or replace**. Before, a mock with no header override showed only `{}`, which read as "no headers" when it meant "no changes". The list is known once the variant has answered, and is not changed by what is typed under it.
- ec0bc60: Reset on the response editor now drops what was typed and not yet saved. Text that was not JSON used to stay in the field under "Invalid JSON" after a reset, and JSON typed just before a reset was saved a moment later, which brought the override back.
- 34ac504: LIVE badges now reset when the route of a hash router changes. An app that keeps its pages in the hash (`#/users`, `#!/users`) has one pathname for all of them, so the LIVE list was never reset and every page showed the badges of the pages visited before it. A change of the route in the hash now counts as a page change, with the same rules as a change of pathname. A hash that names a place on the page (`#pricing`) and a change of the query inside the route (`#/users?page=2`) still leave the list as it is.
- 7b846ad: A mock changed in another tab is now refetched in this one. The other tabs already picked up the change, and their mocks answered with it, but their adapters were not told, so the page kept showing what it had fetched before until something else made it fetch again. A change to one mock sends its usual event (`toggle`, `variant`, `status-override` and so on); a change to several sends one event with `operationName` set to `ALL_OPERATIONS`.
- 397cd52: A status or headers override now belongs to the variant it was written for, as a body override already did. When the selected variant is renamed or removed in code, the first variant answers: its body was already left alone, but a status and headers set for the old variant were still applied to it. They are now left out, and the panel does not show them as set.
  
  `OperationMockConfig` gains two optional fields, `statusCodeVariantId` and `customHeadersVariantId`. An override saved by an earlier version records no variant and applies as before.
- 5629c38: The status field of a mock shows the status its selected variant answered with, where it showed 200 whenever no status override was set. A variant that answers 404 now reads 404, and the field shows a dash until the variant has answered. Typing a status still overrides it, and Reset puts the variant's own status back.
- ad32187: A status override outside 200 to 599 is now shown as not served. The handler has always ignored such a status, for example the "4" on the way to "404", but the panel showed it like any other: the field now has a red outline and reads "Not served: use 200 to 599", and the list marks the mock with **4?** in place of **4**. What is served is unchanged.

## 0.11.1

### Patch Changes

- 2a175bd: The panel's text is easier to read, and a screen reader says all of a row.
  
  - **Contrast**: every text colour in the panel now has at least 4.5:1 against the surface under it, at rest and under the pointer. The grey secondary text, the active filter and **Group** buttons, error text, the LIVE and POST badges and **Mock this request** were below that.
  - **Forced errors**: the status, headers and body are no longer dimmed while a forced error answers. The dimming took their text under 4.5:1, and the notice above them already says they are not served.
  - **Fields and switches**: the outline of a text field or select, and the track of a switch that is off, now have 3:1 against the panel, so they can be seen where they were close to its colour.
  - **Row names**: a row in the Mocks and Unmocked lists is named by everything it shows (name, type, method, variant and what was edited), where it was named by the mock's name alone. Its accessible name now holds its visible text, so voice control finds it by any of it.

## 0.11.0

### Minor Changes

- 1787015: **Behaviour change:** response overrides change only what they name, and a mock with no override set behaves as its handler does on its own.
  
  Overrides:
  
  - A status or header override no longer touches the body: a JSON body keeps its bytes as the handler wrote them, a compressed body keeps `content-encoding`, and a `HEAD` answer keeps its `content-length`.
  - Several `Set-Cookie` headers stay separate under an override, and the status text is kept unless the status is overridden.
  - A JSON override on a response that is not JSON sets `content-type: application/json`.
  - A header override with a name or value the platform refuses is skipped instead of turning the response into a 500.
  - A `content-length` in a header override is ignored, so a typed length cannot disagree with the body. A `content-type` set in a header override is kept, also when a JSON override is set.
  - `HttpResponse.error()` and `passthrough()` answers are left as they are by status, header and JSON overrides.
  - A JSON override belongs to the variant it was written for. When that variant is renamed or removed, so that the first variant answers, the override is no longer applied or shown. `OperationMockConfig` gains the optional `customJsonOverrideVariantId`; overrides saved by earlier versions have none and keep applying.
  
  No override set:
  
  - A streamed JSON response is no longer read to the end ahead of your app. The body is copied for the editor as your app reads it (up to 5 MB), and cancelling the read cancels the handler's stream.
  - A resolver that returns nothing leaves the request to the next matching handler, as in plain MSW, instead of sending it to the network.
  - Generator resolvers (`function*`) work: each request gets the next yielded response.
  - A handler registered with `{ once: true }` stays used up across `stopWorker()` and `startWorker()` and when other mocks register later. Before, each of those gave it one more answer, which plain MSW does not.
- c4054a3: The panel's layout gives the list and the response body more room.
  
  - **Status bar**: how many mocks are on, with **All on** and **All off**, and why the worker did not start when it fails. The separate row under the tabs is gone, and so is the **Clear seen** button: LIVE badges reset on their own when the page changes, and `clearSeenOperations()` on the store is unchanged.
  - **Find a mock**: a field over the list keeps the mocks whose name or path has the typed text. An empty list says why it is empty.
  - **Edited**: a mock changed in the panel is marked in the list with what was changed (status, delay, body, headers, forced error). A new **Edited** filter lists those mocks, and **Reset all** in the detail header puts one back.
  - **Body first**: status, error codes and delay share one line, the JSON editor comes right under it, and the headers open from a button. A mock with one variant shows no variant choice.
  - **Forced errors**: the error buttons sit next to the status. While one is on, a notice says the status, headers and body are not served, with **Turn off**, and the editors stay in view. What is served is unchanged.
  - **Wording and sizes**: the panel says "on" and "off" where it said "active", "enabled", "Mocked" and "Passthrough". The row and the header use the same switch, every reset is called "Reset", and no text is under 11px except the LIVE and type badges.
  - **Narrow panels**: a long name or address is cut short so the switch stays in view, and under 560px the list and the detail take turns.
  
  `MockChangeType` has a new member, `"reset"`, sent when **Reset all** is pressed. A custom adapter that switches over every change type needs a case for it.
- f86ea94: Mocks can carry a schema for their JSON body.
  
  - `registerRestMocks` and `registerGraphqlMocks` accept `schema`, on the mock or on a single variant (`{ handler, label, schema }`). Any Standard Schema works, such as a zod, valibot or arktype schema; no schema library is added as a dependency.
  - The panel's JSON editor lists where the body differs from the schema, with the field each difference is about. It is a warning: the body is still served as written.
  - The `ResponseSchema` type is exported, and `HandlerVariant` gains an optional `schema`.
- f86ea94: The panel lists unmocked requests and can mock them.
  
  - A new **Unmocked** tab lists the data requests your app makes that no MSW handler takes, with how often each was seen and the status and JSON body of its last real answer. Page navigations, static files and a dev server's own requests are left out.
  - **Mock this request** turns a listed request into a mock that is switched on and answers with that real answer, or with an empty one (`{}`, or `{ "data": {} }` for GraphQL) when there was none or it was longer than 500,000 characters. It then works like any other mock, is saved in the browser, is listed under "Created in the panel" and can be deleted from the panel.
  - A mock made or deleted in one tab is made or deleted in the app's other open tabs straight away.
  - GraphQL requests can be mocked from the panel once the app has registered a GraphQL mock, and when the operation has a name.
  - The list starts with the worker and has no option to turn it off. The devtools read a copy of each JSON answer (up to 5 MB) and keep the 50 most recent requests; the request and its answer are untouched. `stopWorker()` also empties the list.
  - The store gains `unmockedRequests` and `panelMocks` with their actions, and the types `UnmockedRequest`, `PanelMock` and `GraphQLRequestOperation` are exported. `MockStoreState` has new members, so a store object built by hand (in a test, for example) needs them.

### Patch Changes

- d0fdc3e: The panel's JSON editor colours its text.
  
  - Keys, strings, numbers, `true`/`false`/`null` and punctuation each have a colour, while you type and when the text is not valid JSON yet. Text over 50,000 characters is shown in one colour.
  - No dependency is added: the editor is still a plain text field, with a coloured layer under it.
- 1787015: LIVE badges now follow the handler MSW picked, instead of the devtools matching URLs and GraphQL bodies on their own. This fixes:
  
  - Handlers with a global (`g`) or sticky (`y`) regex path stopped being mocked once the devtools was installed, because the tracker read the same regex first.
  - A LIVE badge for a request MSW did not intercept: the same path on another origin or port, a GraphQL operation sent to another endpoint, a query named like a registered mutation, or any JSON POST with an `operationName` field.
  - No LIVE badge for a request MSW did intercept: a trailing slash, an omitted optional param, a GraphQL query that starts with a comment or fragment and sends no `operationName`, or a REST request with an `operationName` URL param.
  
  When two handlers match a request, only the one that answers is LIVE. A switched-off operation is still marked LIVE when its request arrives. Names of GraphQL operations that no registered handler takes are no longer added to `seenOperations`.
  
  Page changes and stopping:
  
  - Requests a navigation makes before it changes the URL (a router's loaders, a page that fetches while it renders) keep their LIVE badge on the new page. When the app calls `pushState` or `replaceState` and the pathname changes, the operations requested since the user's last pointer or key press stay LIVE and the rest are dropped. A back or forward move still empties the list.
  - `stopWorker()` now empties the LIVE list, removes every listener the devtools added to `window`, and puts back the exact `history.pushState` and `history.replaceState` functions it found.
- 2a4b517: Fixes around saving the panel's settings.
  
  - The panel says when its settings cannot be saved because the browser's storage for the site is full, and stops saying so once a save goes through. Before, saving stopped without a word.
  - A body or headers edit typed just before a variant switch no longer lands on the new variant.
  - Two tabs that registered their mocks in a different order no longer save the same settings again after each other.
- 1787015: Variant ids: every variant can be selected, and a selection survives a reload.
  
  - Variants labelled `A`, `A`, `A 2` (in any order) no longer end up with two variants sharing the id `a-2`. A duplicate takes the first `-2`, `-3`, ... suffix that no other variant already uses.
  - A selected variant labelled "Success" is no longer reset to the first variant on every reload or cross-tab sync.
  - A variant labelled "Variant 0" no longer answers before anything is selected. Its id collided with the store's "nothing selected" default.
  - Labels with no ASCII letter or digit (another script, emoji, symbols) get ids of their own instead of all sharing `variant`, so reordering them no longer changes which one a saved selection points at. A selection saved on such a variant by an earlier version returns to the first variant once. A blank label counts as no label.
  
  Ids of all other labels are unchanged.
  
  Registering now logs a console warning when two variants of an operation can only be told apart by their order: the same label, labels that differ only in characters the id leaves out (`Café` and `Caf`), the same bare handler twice, or a label that an unlabelled variant is shown under.
- c08d3f2: Document that zod 4 needs `z.config({ jitless: true })` under a Content-Security-Policy that blocks `eval` / `new Function`. The package itself still does not call either.

## 0.10.0

### Minor Changes

- 6a2486e: **Behaviour change:** toggling a mock now clears each adapter's whole cache before it refetches, instead of refetching over the old payload. `refetchQueries` and `invalidateQueries` left the mocked body on screen.
  
  - TanStack Query calls `queryClient.resetQueries()`. Every query returns to its initial state, including inactive ones and infinite queries (back to the first page). Active queries refetch.
  - SWR calls `mutate(() => true, undefined, { revalidate: true })`. Every key becomes `undefined` first, including keys you use for local state.
  - Apollo calls `client.resetStore()`. This also clears local-only cache fields, runs `onResetStore` callbacks and rejects queries that are in flight. `ApolloClientLike` now needs `resetStore` instead of `refetchQueries`, so update hand-written mocks of it.
  
  `setPersistenceKey`, from `@mugenlabs/msw-devtools/persistence`, chooses the localStorage key, so two bundles on one origin can keep separate panel state. Call it in its own module and import that module before the main package. A call made after the store has loaded logs a warning and is ignored. The default key is still `msw-devtools-store`.
- 11e02d2: Support MSW 2.x and 3.x on the same public API (`msw: ^2.0.0 || ^3.0.0`).
  
  GraphQL wrappers are built from the user's handler constructor instead of importing `graphql` / `GraphQLHandler` from the MSW root (removed in 3.x), which also avoids MSW 3 attaching a hidden subscription sibling from `graphql.link().operation()`. Prefer `graphql.link` in app code; on MSW 3 import `graphql` from `msw/graphql`.
  
  `WorkerOptions.onUnhandledRequest` still works: it is passed as both `onUnhandledRequest` (MSW 2) and `onUnhandledFrame` (MSW 3). `stopWorker()` awaits `worker.stop()`, which is async in MSW 3. `registerGraphqlMocks` now throws at registration when a handler or variant is not a GraphQL handler (for example an `http.*` handler), instead of failing later in `startWorker()`, and rejects GraphQL subscription handlers, which are not supported. `registerRestMocks` throws the same way for a GraphQL handler. The types reject the mixed-up cases too.
  
  New type exports from the root and `/types`: `RestHandlerLike`, `GraphqlHandlerLike` (the handler shapes the register functions accept) and `HandlerOptions`.
  
  Document navigations and form submissions (`request.mode === "navigate"`) are ignored by the LIVE request tracker.

### Patch Changes

- 1bf2df5: Accept `@tanstack/react-devtools` 0.10 as a peer (`^0.9.0 || ^0.10.0`), so installs with the current TanStack DevTools no longer report an unmet peer. Update the `@tanstack/pacer` dependency to 0.23.

## 0.9.3

### Patch Changes

- 5ad0df6: Link the npm page to the documentation site at msw-devtools.mugenlabs.dev.
- 44c9130: Mark the main entry with `"use client"`, so React Server Components frameworks such as Next.js treat the panel as a client module without a wrapper file.

## 0.9.2

### Patch Changes

- 7e2741e: The `wonka` peer range is now `^6.3.2`, the oldest version `@urql/core` 5 works with. Any app using the URQL adapter already has it.

## 0.9.1

### Patch Changes

- 369eadd: Panel fixes:

  - The delay is capped at 60 seconds, so a typo can no longer stall a request indefinitely. Saved delays above the cap are clamped when loaded.
  - Operation rows no longer nest the enable toggle inside a `role="button"` element: each row now has a real select button and a separate toggle button, and the selected row is marked with `aria-current`.
  - Operation rows are memoised effectively: the select and toggle callbacks are stable, so toggling one mock no longer re-renders every row.
  - The Response JSON editor has an accessible label and sets `aria-invalid` while its content is not valid JSON.

## 0.9.0

### Minor Changes

- 2dfa5ca: Tidy up the package's dependencies and metadata:

  - `zustand` is now a regular dependency instead of a required peer, so apps no longer need to install it.
  - `react-dom`, `swr`, `graphql` and `@apollo/client` are no longer peer dependencies. The package never imports them: the SWR and Apollo adapters only call the client you pass in.
  - `engines.node` is now `>=20.0.0`; Node 18 is end-of-life and was never tested.
  - The npm README is now generated from the repository README, so it includes the production, compatibility and upgrade sections it was missing.

## 0.8.0

### Minor Changes

- 2a4dd36: Fix eight bugs, some of which change behaviour:

  - Settings are no longer rewritten to localStorage on every intercepted request, a full or blocked localStorage no longer breaks request handling, and settings stay in sync across open tabs instead of a stale tab overwriting them.
  - `http.all()` handlers keep matching every method (named `ALL /path`), and `graphql.operation()` handlers keep matching mutations. Previously they were narrowed to GET and to queries. `RestMethod` gains `"head" | "options" | "all"` and `GraphQLOperationType` gains `"operation"`.
  - GraphQL handlers registered with a RegExp are named after the pattern (e.g. `/^GetUser/`) instead of all sharing `UnknownOperation`. Saved settings for a single RegExp GraphQL mock are reset once by the rename.
  - A console warning flags two different requests registered under the same name, where the second silently replaced the first.
  - The urql exchange refetches queries whose mock has a custom `operationName` or a RegExp handler.
  - The JSON editor prefill runs only in the browser, uses the selected variant, and never replaces a body captured from a real request.
  - Registering a mock after the worker started no longer removes handlers the app added with `worker.use()`, and `startWorker(options)` warns when its options are ignored because the worker had already started.
  - The LIVE list is only cleared when the page changes, not on every `history.replaceState` call.

## 0.7.4

### Patch Changes

- 21dffb6: Fix five bugs in the devtools:

  - Saved settings for mocks registered after the worker starts (for example by a lazily loaded route) are no longer deleted on reload.
  - Streaming and other non-JSON mocked responses are returned straight away. Previously the devtools waited to read the whole body, so a streaming or server-sent-events handler never responded.
  - The SWR adapter revalidates without clearing SWR's cache first, so components keep their data instead of flashing back to loading.
  - Header overrides are merged into the handler's own headers instead of replacing all of them, and an invalid header name no longer turns the response into a 500.
  - Path and operation-name regexes with the `g` or `y` flag no longer match only every other request in the LIVE tracking.

## 0.7.3

### Patch Changes

- f24f4a1: Improve panel chrome CSS: overflow clip, fine-pointer hover gating, focus-visible rings, hit targets, tabular nums, overscroll containment, OKLCH/color-mix theme tokens, reduced-motion-aware transitions, and operation-name ellipsis that keeps the LIVE badge visible.

## 0.7.2

### Patch Changes

- 2a114fc: Dispatch `"delay-override"` when the delay input changes and `"error-override"` when an error override is set, matching the 0.7.0 override-event pattern so adapters refetch immediately. Sync the npm README with the current event contract and the bounded `@tanstack/react-devtools` `^0.9.0` peer.

## 0.7.1

### Patch Changes

- 8c292c6: Bound the optional peer `@tanstack/react-devtools` to `^0.9.0` so a future breaking 0.x release cannot be pulled into the plugin. Demo Start XSS bump and audit overrides stay monorepo hygiene and are not part of the published package.

## 0.7.0

### Minor Changes

- 0a3a98f: Tighten the dependency contract:

  - Peer ranges for `@apollo/client`, `@tanstack/react-query`, `@urql/core`, `graphql`, `swr` and `wonka` are now bounded caret ranges (for example `^3.0.0 || ^4.0.0` for Apollo) instead of open `>=` ranges.
  - `createApolloAdapter` is typed against a structural `ApolloClientLike` (`{ refetchQueries }`) so it accepts both Apollo Client 3 and 4 clients.
  - `createMswDevToolsPlugin` now returns `TanStackDevtoolsReactPlugin` from `@tanstack/react-devtools`, which is declared as an optional peer dependency. Type drift in the host plugin shape is caught in this package's own typecheck instead of in consumer apps.

- 71ca90b: Refine mock update events:

  - "Enable all" and "Disable all" now dispatch a single event whose `operationName` is the exported `ALL_OPERATIONS` sentinel (`"*"`) instead of one event per operation, so adapters refetch once. `useMockRefetch` and the urql exchange treat it as matching every operation; custom adapters that filter by operation name can use the new `affectsOperation(event, name)` helper.
  - Status code and header override changes now dispatch `"status-override"` and `"headers-override"` events, so clients refetch and show the overridden response immediately. Both values are additions to `MockChangeType`.

- 0bfc6f6: Type operation handles from the defs passed to `registerRestMocks` / `registerGraphqlMocks`. The new return type `OperationHandlesFor<Defs>` is a tuple of `OperationHandle<Name>` that is also keyed by the literal `operationName`s, so `handles["typo"]` is now a compile-time error whenever every def has an explicit name. Defs relying on auto-derived names keep `string` keys. `OperationHandle` gains an optional `Name` type parameter; the untyped `OperationHandles` alias is unchanged.
- 0883ced: Preserve more of the original MSW handler when wrapping it:

  - `{ once: true }` handler options are carried over (from the first variant) so the wrapped handler still only responds once.
  - GraphQL handlers created with `graphql.link(endpoint)` stay scoped to that endpoint instead of matching the operation on every URL. GraphQL descriptors expose the endpoint as `endpoint`.
  - RegExp paths passed to `http.*` are supported for matching, display and live tracking. `RestMockDescriptor.path` is now `string | RegExp`.

  Reads of MSW's private handler fields are centralised behind runtime-checked accessors, so an incompatible MSW release fails with a clear error instead of producing handlers that never match.

- 0656786: Variant ids are now stable instead of positional. A labelled variant gets an id derived from its label (for example `not-found-empty`); an unlabelled one gets an id derived from its handler. Reordering or inserting variants therefore no longer repoints persisted selections. Any unknown `activeVariantId` (including ids persisted by older versions) resolves to the first variant, both in the handler and in the panel, where it previously caused the mock to pass through. The helper is exported as `resolveActiveVariant`.
- 2c41307: Add `stopWorker()`, which stops the MSW service worker and detaches the devtools from it: the registry subscription, the request tracker listener and the SPA navigation patch are all removed. Registered mocks and persisted configuration are kept, so a later `startWorker()` resumes cleanly. The request tracker previously left its `request:start` listener attached on teardown.

### Patch Changes

- 09c3443: Stop the Apollo, TanStack Query and SWR adapters from surfacing failed refetches as unhandled promise rejections (for example when the network-error override is selected).
- d58f840: Make the function returned by `registerAdapter` only unregister the adapter it registered. Previously a stale unregister could tear down a newer adapter re-registered under the same id.
- 9e9deca: Fill in default config fields when an operation is updated before the store has synced with the registry, so a partially initialised operation can no longer silently pass through.
- 5ee2bba: Fix GraphQL mocks registered with a custom `operationName` never matching requests. The display name is now kept separate from the GraphQL operation name the handler matches on (exposed as `graphqlOperationName` on GraphQL descriptors), and the "live" tracker maps request operation names back to the registered display name.
- a87254f: Only commit valid header JSON from the headers editor, debounce writes like the JSON editor does, and clear the "Invalid JSON" state correctly after a reset. Previously every keystroke, including invalid JSON, was written straight to the persisted store.
- d17929d: Install MSW handlers for mocks registered after `startWorker()` has resolved. Previously late registrations (for example from lazily loaded routes) showed up in the panel but never intercepted requests.
- da0e8cc: Give the sort dropdown an accessible name, memoise operation rows so a single toggle no longer re-renders the whole list, and move the toggle hover colour into the theme.
- 6b976d1: Expose `./package.json` in the package `exports` map and relax the `engines.node` requirement from `>=22` to `>=18`, matching the runtimes the plugin actually supports.
- 3717171: Pin `@tanstack/pacer` to a caret range (`^0.22.0`) instead of an open `>=` range, so a future breaking 0.x release cannot be pulled into the plugin.
- 79e1031: Preserve non-JSON handler responses (text, HTML, binary) when only a status code or headers override is set, instead of replacing the body with `null` and forcing a JSON content type.
- 134d97a: Remount the operation detail pane when a different operation is selected. Previously a pending JSON edit could be dropped, and invalid text from the previous operation could stay on screen, when switching operations mid-edit.
- 9f4dc25: Ignore status code overrides outside the 200-599 range a `Response` can represent, and return an empty body for 204, 205 and 304 overrides. Previously a partially typed status (or a null-body status with a JSON body) threw inside the resolver and surfaced as an opaque 500.
- a0ab638: Give each urql client its own `mockRefetchExchange` listener instead of a module-wide one, so multiple clients on a page all refetch and a re-created client no longer detaches the previous one. The exchange now only tracks queries, fixing unbounded growth from mutations, and holds the client weakly so it can be garbage collected.
- 68c6de4: Validate the persisted devtools state loaded from `localStorage`. Corrupt or hand-edited entries are now sanitised instead of throwing while the store is created, which could previously crash the host application on import.
- 2a63141: Treat MSW `*` wildcards in REST paths as wildcards when tracking which operations have been requested, so mocks registered with paths like `/users/*` are correctly marked as seen.

## 0.6.0

### Minor Changes

- 7a41042: Add type-safe operation handles and ship a minified build.
  - `registerRestMocks` and `registerGraphqlMocks` now return `OperationHandles` — an array of branded `OperationHandle` objects (destructurable in registration order) that is also indexable by `operationName`. Previously they returned `void`, so this is purely additive.
  - `useMockRefetch` now accepts an `OperationHandle | string`. Passing a handle keeps the operation name type-safe and avoids the silent no-op you'd get from a mistyped string. Existing string usage keeps working unchanged.
  - Export the new `OperationHandle` and `OperationHandles` types from the package root and the `./types` subpath.
  - Build output is now minified and no longer ships sourcemaps in the published tarball, roughly halving the shipped JavaScript size.

## 0.5.2

### Patch Changes

- 97eed30: Fix a batch of bugs found in code review:
  - Prevent a race in `startWorker` that could create duplicate MSW workers and double-register request listeners when called concurrently
  - Stop live captured traffic from overwriting unsaved edits in the JSON override editor
  - Match REST handlers registered with relative paths (e.g. `/api/users`) against the request pathname so their live status is tracked correctly
  - Restore monkey-patched `history` methods and remove the `popstate` listener via a new operation-tracker teardown
  - Clean up the previous adapter's subscription when re-registering an adapter with the same id
  - Remove the previous mock-update listener when the urql exchange is recreated, avoiding stacked refetches
  - Strip stale `content-length`/`content-encoding`/`transfer-encoding` headers when applying JSON overrides
  - Keyboard-toggling a mock no longer also opens the operation detail pane
  - Add `aria-expanded` to collapsible group headers
  - Show an "Invalid JSON" indicator in the headers editor instead of silently ignoring malformed input
  - Guard against undefined config in the enable/disable toggle
  - Treat empty-string JSON overrides consistently between the editor value and the override indicator

## 0.5.1

### Patch Changes

- 0ae0994: Add Lucide SVG icons across the plugin UI for improved visual clarity
- da68094: Fix typecheck errors in hover state variables caused by narrow literal types from `as const` theme

## 0.5.0

### Minor Changes

- ae12f44: Moved the package under the mugenlabs org

### Patch Changes

- 61e76cc: Fix
- d2732e6: update registry

## 0.4.0

### Minor Changes

- b3f70b1: Added adapter for RTK-Query

## 0.3.0

### Minor Changes

- 67ae427: Improving perf

### Patch Changes

- 5014db6: rerelease
