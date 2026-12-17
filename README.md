<p align="center">
  <img src="apps/demo/public/logo-readme.svg" width="128" height="128" alt="msw-devtools logo" />
</p>

# @mugenlabs/msw-devtools

[![npm](https://img.shields.io/npm/v/@mugenlabs/msw-devtools)](https://www.npmjs.com/package/@mugenlabs/msw-devtools)
[![CI](https://github.com/mugenlabs-dev/msw-devtools/actions/workflows/ci.yml/badge.svg)](https://github.com/mugenlabs-dev/msw-devtools/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/npm/l/@mugenlabs/msw-devtools)](LICENSE)

A [TanStack DevTools](https://tanstack.com/devtools) plugin for managing [MSW](https://mswjs.io/) (Mock Service Worker) mocks in the browser. Register your existing MSW handlers, then toggle, customize, and inspect them from a visual panel -- no changes to your handler code required.

> **Note:** This project is a work in progress -- the API has not been finalised yet, which is why we haven't reached 1.0.0. Expect breaking changes between minor versions.

<p align="center">
  <img src="screenshot.png" alt="msw-devtools panel showing the mock list with LIVE badges, a mock forced to answer 429, and the response editor" />
</p>

## Features

- **Toggle Mocks** -- Enable or disable individual mock handlers on the fly. **All on** and **All off** switch the mocks the panel lists, and leave what is saved for a mock that is not registered on the page, such as one of a route that is not loaded
- **Switch Variants** -- Swap between response variants (success, error, empty, custom)
- **Live Overrides** -- Edit JSON response bodies, status codes, headers, and delays in real time. A delay is at most 60 seconds (60,000 ms); a longer one is stored as 60,000. Until you override it, the status field shows the status the selected variant answered with. A status outside 200 to 599 is not served, and the status field and the list say so. The JSON editor colours keys, strings, numbers and literals. The list marks each mock you have changed (status, delay, body, headers, forced error), and **Reset all** puts a mock back. Header overrides are merged into the handler's own headers, which the panel lists above them. A `content-type` set there is kept next to a JSON override, and a `content-length` is ignored, so a typed length cannot disagree with the body. Only JSON responses are read for the editor; streams and other non-JSON responses pass through untouched. An override changes only what it names, and network errors and `passthrough()` answers are never overridden. A change made while a delayed answer waits applies to that answer
- **LIVE Tracking** -- See which operations have been intercepted by MSW on the current page. The list resets when the page changes, which is its pathname or the route a hash router keeps in the hash (`#/users`), not on query-string or history-state updates or on a hash that names a place on the page. An operation is LIVE whether its mock is on or off, and what was requested since your last click or key press is kept across a page change, so a route loader's requests keep their badge. A request counts from the moment MSW hands it to its mock, not from when the app sends it, so one sent just before a click and answered just after it keeps its badge too
- **Unmocked Requests** -- A second tab lists the requests your app makes that no mock takes, with the real answer each one got. One click turns a request into a mock that starts with that answer, so an endpoint can be mocked and its edge cases tried before anyone has written a handler for it
- **Response Schemas** -- Pass a zod, valibot or arktype schema (anything that implements [Standard Schema](https://standardschema.dev)) when you register a mock, and the JSON editor lists where an edited body no longer matches it
- **Find, Filter & Sort** -- Find a mock by its name or path, filter by type (REST/GraphQL) or state (on, live, edited in the panel), and sort alphabetically. The filter in force shows how many mocks it lets through
- **Light & Dark** -- The panel is styled after TanStack Query Devtools and follows the theme of TanStack Devtools, light or dark
- **Auto Refetch** -- Adapters for TanStack Query, SWR, URQL, Apollo Client, and RTK Query trigger automatic refetches when mock config changes (Axios has no cache to invalidate -- use `useMockRefetch` instead)
- **Persisted State** -- All settings (enabled mocks, variants, overrides, filters) and the mocks created in the panel persist across page refreshes, including for mocks registered later by lazily loaded routes, and stay in sync across open tabs: a mock changed in one tab answers with the change in the others, and their adapters refetch. What a tab saw is its own: its LIVE badges, the answers it captured and its list of unmocked requests are not shared with other tabs. When the browser's storage for the site is full, the panel says that changes are not being saved

## Packages

Everything ships in a single package. Adapters are available via subpath exports and are tree-shakeable.

| Import path                                       | Description                                                                 |
| ------------------------------------------------- | --------------------------------------------------------------------------- |
| `@mugenlabs/msw-devtools`                         | Registry, store, MSW integration, React UI plugin, adapter system           |
| `@mugenlabs/msw-devtools/types`                   | Type-only entry point (no runtime code)                                     |
| `@mugenlabs/msw-devtools/persistence`             | Sets the localStorage key before the store loads                            |
| `@mugenlabs/msw-devtools/adapters/tanstack-query` | Resets every query with `resetQueries`, then refetches active ones          |
| `@mugenlabs/msw-devtools/adapters/urql`           | Re-executes active queries from `mockRefetchExchange`                       |
| `@mugenlabs/msw-devtools/adapters/swr`            | Clears every SWR key, then revalidates                                      |
| `@mugenlabs/msw-devtools/adapters/apollo`         | Clears the store with `resetStore`, then refetches                          |
| `@mugenlabs/msw-devtools/adapters/rtk-query`      | Auto-refetch via resetApiState                                              |
| `@mugenlabs/msw-devtools/adapters/axios`          | Registration marker for Axios users (use `useMockRefetch` for live updates) |

## Installation

Install MSW first and set up its browser integration by following [MSW's browser guide](https://mswjs.io/guides/integrations/browser). That setup puts the worker script in your public directory; the plugin starts it for you. Follow MSW's own instructions for this step, as they can change between MSW releases.

Then install the plugin and TanStack DevTools, which hosts the panel:

```bash
npm install @mugenlabs/msw-devtools @tanstack/react-devtools
```

The package is ESM-only and runs in the browser: MSW needs Service Worker support, so serve the app over HTTPS or from `localhost`. It is safe to import during server rendering (SSR): registering mocks there only records them, and the worker starts in the browser when the plugin mounts.

### Peer dependencies

| Dependency | Version | Required |
| --- | --- | --- |
| `msw` | `^2.0.0 \|\| ^3.0.0` | Yes |
| `react` | `^18.0.0 \|\| ^19.0.0` | Yes |
| `@tanstack/react-devtools` | `^0.9.0 \|\| ^0.10.0` | Optional — only needed to host the panel |
| `@tanstack/react-query` | `^5.0.0` | Only if using TanStack Query adapter |
| `@urql/core` + `wonka` | `^5.0.0 \|\| ^6.0.0` / `^6.3.2` | Only if using URQL adapter |

The Apollo (Client 3 or 4), SWR (2.x) and RTK Query adapters only call the client you pass in, so those libraries are not peer dependencies.

### Compatibility

Minimums follow the MSW major you install. The public API of this package is the same on both.

| Requirement | MSW 2.x | MSW 3.x |
| --- | --- | --- |
| `msw` | `^2.0.0` | `^3.0.0` |
| Node | ≥20 | ≥22.12 |
| TypeScript | ≥5.0 | ≥5.9 |
| Unhandled requests | `WorkerOptions.onUnhandledRequest` | Same option; mapped to `onUnhandledFrame` |

Prefer `graphql.link(...)` for GraphQL handlers. On MSW 3 import `graphql` from `msw/graphql` — that module only exports `link` (no root `graphql.query`), so link-first is required there and still works on MSW 2. GraphQL subscription mocking and `defineNetwork` are out of scope for this package.

## Quick Start

This guide assumes MSW is installed and its worker script is in your public directory (see [Installation](#installation)).

### 1. Register your MSW handlers

Use `registerRestMocks` and `registerGraphqlMocks` to register your existing MSW handlers with the devtools. Operation metadata (method, path, operation name) is automatically derived from handler info. Prefer `graphql.link` so the same handlers work on MSW 2 and 3; only the import path differs.

MSW 3:

```ts
// mocks/setup.ts
import { registerRestMocks, registerGraphqlMocks } from "@mugenlabs/msw-devtools";
import { http, HttpResponse } from "msw";
import { graphql } from "msw/graphql";

const api = graphql.link("/graphql");

registerRestMocks(
  { handler: http.get("/api/users", () => HttpResponse.json({ users: [] })) },
  { handler: http.get("/api/posts", () => HttpResponse.json({ posts: [] })), group: "Blog" },
);

registerGraphqlMocks({
  group: "Users",
  variants: [
    api.query("GetUser", () =>
      HttpResponse.json({ data: { user: { id: 1, name: "John" } } })
    ),
    {
      handler: api.query("GetUser", () =>
        HttpResponse.json({ data: { user: null } })
      ),
      label: "Not Found",
    },
  ],
});
```

MSW 2 (same handlers; import `graphql` from `msw` instead of `msw/graphql`):

```ts
import { http, HttpResponse, graphql } from "msw";
import { registerRestMocks, registerGraphqlMocks } from "@mugenlabs/msw-devtools";

const api = graphql.link("/graphql");
// ...registerRestMocks / registerGraphqlMocks as above
```

### 2. Mount the plugin

```tsx
// App.tsx
import { TanStackDevtools } from "@tanstack/react-devtools";
import { createMswDevToolsPlugin } from "@mugenlabs/msw-devtools";
import "./mocks/setup";

function App() {
  return (
    <>
      <YourApp />
      <TanStackDevtools plugins={[createMswDevToolsPlugin()]} />
    </>
  );
}
```

The MSW service worker starts automatically when the plugin mounts. In the Next.js App Router, put this in a client component, marked `"use client"`, that your root layout renders.

The panel is drawn in the theme of TanStack Devtools, light or dark, and changes when you change the theme in its settings. There is no theme option of its own to set.

> **Custom worker options:** If you need to customise the worker (e.g. a different `serviceWorkerUrl`), call `startWorker()` before the plugin mounts. The plugin detects an already-running worker and skips auto-start. Options passed after the worker has started are ignored, and a console warning says so.
>
> ```ts
> import { startWorker } from "@mugenlabs/msw-devtools";
> void startWorker({ serviceWorkerUrl: "/custom-path/mockServiceWorker.js" });
> ```

### Choose where it runs

The plugin bundles MSW and your mock data, and it starts a service worker that intercepts requests. Load it with a dynamic import behind a check, so builds that don't need it never download it.

During development only:

```tsx
// main.tsx (Vite)
if (import.meta.env.DEV) {
  await import("./mocks/setup");
}
```

On demand in a deployed environment, to test a staging or production build with data you can't get from the real backend: gate the same import on a flag you control, such as a query parameter. The bundle is fetched only when the flag is set, and the mocks apply only in that browser.

```tsx
// main.tsx (Vite)
const params = new URLSearchParams(location.search);
if (import.meta.env.DEV || params.has("mocks")) {
  await import("./mocks/setup");
}
```

Render `<TanStackDevtools>` behind the same check, and deploy `mockServiceWorker.js` only where you want mocking. Anyone who sets the flag can load the panel and read the mock data, so keep secrets out of it.

### 3. (Optional) Register an adapter for auto-refetch

Adapters clear the library cache and then refetch when you change mock configuration in the devtools panel. The previous payload does not stay on screen.

The reset covers the whole client cache, not just the operation you changed. TanStack Query resets every query (infinite queries go back to page one), SWR clears every key including local-state keys, and Apollo's `resetStore` runs `onResetStore` callbacks and rejects queries in flight.

**TanStack Query:**

```ts
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createTanStackQueryAdapter } from "@mugenlabs/msw-devtools/adapters/tanstack-query";
import { QueryClient } from "@tanstack/react-query";

const queryClient = new QueryClient();
registerAdapter(createTanStackQueryAdapter(queryClient));
```

**URQL:**

```ts
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createUrqlAdapter, mockRefetchExchange } from "@mugenlabs/msw-devtools/adapters/urql";
import { createClient, cacheExchange, fetchExchange } from "@urql/core";

registerAdapter(createUrqlAdapter());

const client = createClient({
  url: "/graphql",
  exchanges: [cacheExchange, mockRefetchExchange, fetchExchange],
});
```

**SWR:**

```tsx
import { useEffect } from "react";
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createSwrAdapter } from "@mugenlabs/msw-devtools/adapters/swr";
import { useSWRConfig } from "swr";

function SetupAdapter() {
  const { mutate } = useSWRConfig();
  useEffect(() => {
    const unregister = registerAdapter(createSwrAdapter(mutate));
    return unregister;
  }, [mutate]);
  return null;
}
```

**Apollo Client:**

```ts
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createApolloAdapter } from "@mugenlabs/msw-devtools/adapters/apollo";

const apolloClient = new ApolloClient({ uri: "/graphql", cache: new InMemoryCache() });
registerAdapter(createApolloAdapter(apolloClient));
```

**RTK Query:**

```ts
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createRtkQueryAdapter } from "@mugenlabs/msw-devtools/adapters/rtk-query";
import { store } from "./store";
import { pokemonApi } from "./pokemon-api";

registerAdapter(createRtkQueryAdapter(store, pokemonApi));
```

RTK Query has no "refetch everything" action, so the adapter dispatches `api.util.resetApiState()`. That clears the whole API slice, including cached data and mutation results, and every mounted query refetches.

**Axios / plain fetch:**

Axios has no built-in query cache. Register the adapter as a marker and use `useMockRefetch` in your components:

```ts
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createAxiosAdapter } from "@mugenlabs/msw-devtools/adapters/axios";

registerAdapter(createAxiosAdapter());
```

Registration returns type-safe **operation handles**. Destructure them and pass a handle to `useMockRefetch` instead of hard-coding operation-name strings (typos silently no-op):

```tsx
import { registerRestMocks, useMockRefetch } from "@mugenlabs/msw-devtools";

const [users] = registerRestMocks({ handler: http.get("/api/users", resolver) });

function UserCard() {
  const { data, refetch } = useMyFetch("/api/users/1");
  useMockRefetch(users, refetch); // typo-proof — raw strings like "GET /api/users" also still work
  // With explicit operationNames, handles["GET Users"] is typed and handles["typo"] fails to compile
  return <div>{data?.name}</div>;
}
```

Clear the data on screen at the start of the `useMockRefetch` callback, then request. A callback that only fires the request leaves the mocked payload up while the request runs, and after it fails.

> **Tip:** If you're starting a new project, consider using a server-state library like [TanStack Query](https://tanstack.com/query), [SWR](https://swr.vercel.app/), or [Apollo Client](https://www.apollographql.com/docs/react/) instead of plain `fetch()` or Axios. These libraries provide built-in caching, deduplication, and automatic refetching, and their adapters integrate with `@mugenlabs/msw-devtools` without per-operation `useMockRefetch` calls.

**Your own adapter:**

An adapter is an object of type `MswDevToolAdapter`. Write one when your client has no adapter here:

```ts
import { registerAdapter, type MswDevToolAdapter } from "@mugenlabs/msw-devtools";

const myAdapter: MswDevToolAdapter = {
  id: "my-client",
  onMockUpdate: (operationName, changeType) => {
    myClient.refetchAll();
  },
};

const unregister = registerAdapter(myAdapter);
```

- `id` names the adapter. Registering a second adapter with the same `id` replaces the first.
- `onMockUpdate(operationName, changeType)` runs after each change to a mock, in this tab or in another one. `changeType` is a `MockChangeType`. Bulk changes send `ALL_OPERATIONS` (`"*"`) as the name, so match a name with `affectsOperation({ operationName, changeType }, "GET Users")` and not with `===`.
- `setup()` is optional. It runs once when the adapter is registered and may return a cleanup function, which runs when the adapter is unregistered.

### Separate stored toggles per bundle

The panel stores toggles under `msw-devtools-store`. Two bundles on one origin share that key and overwrite each other. Set a different key before the main package loads. The `/persistence` entry does not load the store.

The store reads the key once, when `@mugenlabs/msw-devtools` is first imported, and imports run before the rest of a file. So call `setPersistenceKey` in its own module, and import that module first:

```ts
// persistence-boot.ts
import { setPersistenceKey } from "@mugenlabs/msw-devtools/persistence";

setPersistenceKey("msw-devtools-store:my-app");
```

```ts
// main.ts
import "./persistence-boot"; // must come before the main package
import { startWorker } from "@mugenlabs/msw-devtools";
```

A call made after the store has loaded logs a warning and has no effect. An empty key throws.

The entry also exports `getPersistenceKey()`, which returns the key the store reads, and `DEFAULT_PERSISTENCE_KEY` (`"msw-devtools-store"`).

## Handler Registration Patterns

### Single handler (auto-derived name)

The operation name is derived from the handler info (e.g. `GET /api/users`):

```ts
registerRestMocks({ handler: http.get("/api/users", resolver) });
```

- The derived REST name uses the path without the origin, so `https://a.com/users` and `https://b.com/users` would both be `GET /users`. A console warning flags names that clash; pass `operationName` to tell them apart.
- `http.all()` handlers are named `ALL /path` and match every method. `graphql.operation()` handlers match queries and mutations; give them an `operationName`.
- GraphQL handlers registered with a RegExp are named after the pattern, e.g. `/^GetUser/`.

### Custom operation name and group

```ts
registerRestMocks({
  handler: http.get("https://api.example.com/users", resolver),
  operationName: "GET Users",
  group: "User Management",
});
```

### Multiple variants with labels

Provide an array of `variants` instead of a single `handler`. Each variant is either a bare handler or `{ handler, label }`:

```ts
const api = graphql.link("/graphql"); // works on MSW 2 and 3

registerGraphqlMocks({
  group: "Users",
  variants: [
    api.query("GetUser", successResolver),                        // label: "Default"
    { handler: api.query("GetUser", emptyResolver), label: "Empty" },
    { handler: api.query("GetUser", errorResolver), label: "Error" },
  ],
});
```

Each variant gets an id of its own, derived from its label (or from the handler when it has none), so a saved selection survives reloads and reordering. Give variants distinct labels: variants with the same label are told apart by their order. The devtools log a console warning when two variants of an operation can only be told apart that way.

An override of the status, the headers or the body belongs to the variant it was written for. Selecting another variant clears them, and when that variant is renamed or removed in code, so that the first variant answers, they are no longer applied.

Two things to know about how variants run:

- `{ once: true }` is read from the first variant and applies to the operation as a whole: the operation answers one request, whichever variant is selected, and later requests go to the next matching handler or the network. A request that arrives while the mock is switched off counts as that one request, and the mock stays used up until it is registered again: stopping and starting the worker, or registering other mocks, does not renew it. `once` on any other variant is ignored.
- In a browser, registering a mock calls the selected variant's resolver once, without a request, to fill the JSON editor before the first real request. A resolver that needs the request throws and is skipped. Keep side effects out of resolvers, or expect them to run at registration.

### Response schema

Pass a `schema` to have the panel's JSON editor check the response body against it. Any object that implements [Standard Schema](https://standardschema.dev) works, which includes zod, valibot and arktype schemas, so the devtools add no schema library of their own:

```ts
import { z } from "zod";

const User = z.object({ id: z.number(), name: z.string() });

registerRestMocks({
  handler: http.get("/api/users/:id", () => HttpResponse.json({ id: 1, name: "Ada" })),
  schema: User,
});
```

When the JSON in the editor does not match, the editor lists each difference with the field it is about (`id: expected number, received string`). It is a warning only: the body is still served exactly as written, because sending a deliberately wrong shape is a fair thing to test. A mock without a schema behaves as before.

- The schema is checked against the whole JSON body. For GraphQL that is the response envelope, `{ data, errors }`, not the contents of `data`.
- A mock's `schema` applies to every variant. A variant can bring its own with `{ handler, label, schema }`, which is the way to describe an error variant whose body has another shape. To check only some variants, leave `schema` off the mock and give it to those variants.
- The body the handler itself returns is checked too, so a mock that has drifted from its schema shows up as soon as you open it.
- This package does not call `eval` or `new Function`. zod 4 may still probe `new Function` unless you set `z.config({ jitless: true })` before validating; apps with a Content-Security-Policy that blocks eval need that (the playground sets it).

## Unmocked Requests

The panel's **Unmocked** tab lists the requests your app makes that no MSW handler takes: the ones that go to the real network. Each entry shows the method and path (or the GraphQL operation name), how many times it was seen, and the status and JSON body of the last real answer.

Select a request and press **Mock this request** to turn it into a mock. The new mock is switched on, answers with the real answer the request last got (an empty JSON object with status 200 when there was none, for example because the endpoint does not exist yet, or when the answer is longer than 500,000 characters, which is too much to save in the browser), and from there works like any other mock: edit its JSON, status, headers and delay, or force an error. It is listed in the group "Created in the panel", is saved in the browser so it survives a reload, and has a **Delete mock** button. A mock made or deleted in one tab is made or deleted in the app's other open tabs straight away, and the page in each of them is told to fetch again. Deleting a mock deletes its settings with it: a mock that takes the same name later starts from the defaults.

This needs no code, which makes it useful for trying edge cases of a feature whose handlers are not written yet.

- Only data requests are listed. Page navigations, scripts, styles, images, fonts and a dev server's own requests are left out.
- A request that a handler takes is never listed, including one whose mock is switched off (it is LIVE) and one a handler passes through on purpose.
- Requests are told apart by method and URL without the query string, and GraphQL requests by operation. The list keeps the 50 most recent, is emptied by its **Clear** button and by `stopWorker()`, and is not saved.
- A panel-made REST mock matches the exact URL it was created from, whatever the query string. For path parameters or several variants, write a handler in code.
- GraphQL requests can be mocked from the panel once your app has registered at least one GraphQL mock with `registerGraphqlMocks`, and only when the operation has a name. Batched requests and subscriptions are listed as plain `POST` requests.
- When your code later registers a mock under the same name, that mock replaces the panel-made one.

## API Reference

The API is the same on MSW 2 and MSW 3. Only your MSW imports differ: on MSW 3, `graphql` comes from `msw/graphql` and only has `link`. `WorkerOptions.onUnhandledRequest` keeps its name on both majors; on MSW 3 it is applied as `onUnhandledFrame`. Always `await stopWorker()`, since MSW 3 stops the worker asynchronously.

### Core Exports (`@mugenlabs/msw-devtools`)

| Export | Description |
| --- | --- |
| `registerRestMocks(...defs)` | Register REST mock handlers. Metadata is auto-derived from `HttpHandler` info. Returns `OperationHandlesFor<typeof defs>`. Throws at registration if a handler or variant is a GraphQL handler. |
| `registerGraphqlMocks(...defs)` | Register GraphQL mock handlers. Metadata is auto-derived from the handler info. Returns `OperationHandlesFor<typeof defs>`. Throws at registration if a handler or variant is not a GraphQL handler, or is a subscription handler (not supported). |
| `registerAdapter(adapter)` | Register a data-fetching adapter for auto-refetch. Returns an unregister function. |
| `createMswDevToolsPlugin(options?)` | Create the TanStack DevTools plugin config object. Options: `name` (the tab's label, default `"MSW Mocks"`) and `defaultOpen` (default `true`). The panel takes its theme, light or dark, from TanStack Devtools. |
| `MswDevToolsPlugin` | The panel as a React component, for rendering it without `createMswDevToolsPlugin`. Takes an optional `theme` prop, `"dark"` (the default) or `"light"`. |
| `useMockRefetch(operation, refetch)` | React hook that auto-refetches when mock config changes for a specific operation. Accepts an `OperationHandle` (recommended) or a raw operation-name string. |
| `startWorker(options?)` | Start the MSW service worker and resolve with it. The panel calls it when it mounts, so call it yourself only to pass options or to start earlier. Options: `serviceWorkerUrl` (default `"/mockServiceWorker.js"`), `onUnhandledRequest` (`"bypass"`, the default, `"warn"` or `"error"`) and `quiet` (default `true`). A later call resolves with the same worker and ignores its options, with a warning. |
| `stopWorker()` | Stop the worker and detach the devtools from it. Registered mocks and persisted config are kept; the LIVE list and the list of unmocked requests are emptied. |
| `getWorker()` | Get the current MSW `SetupWorker` instance (or `null`). |
| `mockRegistry` | Every mock registered on the page. `getAll()` and `get(operationName)` read the descriptors, `size` counts them, `subscribe(listener)` runs the listener when the list changes and returns an unsubscribe function, and `unregister(operationName)` takes a mock out. |
| `useMockStore` | The panel's state as a Zustand hook: the settings of every mock, the unmocked requests and the worker status. Its shape is `MockStoreState`. |
| `mockStore` | The same store outside React: `mockStore.getState()` and `mockStore.subscribe(listener)`. |

### Adapter Exports

| Import path | Export | Description |
| --- | --- | --- |
| `@mugenlabs/msw-devtools/adapters/tanstack-query` | `createTanStackQueryAdapter(queryClient)` | TanStack Query adapter |
| `@mugenlabs/msw-devtools/adapters/urql` | `createUrqlAdapter()` | URQL adapter |
| `@mugenlabs/msw-devtools/adapters/urql` | `mockRefetchExchange` | URQL exchange for mock-triggered re-execution |
| `@mugenlabs/msw-devtools/adapters/swr` | `createSwrAdapter(mutate)` | SWR adapter |
| `@mugenlabs/msw-devtools/adapters/apollo` | `createApolloAdapter(apolloClient)` | Apollo Client adapter |
| `@mugenlabs/msw-devtools/adapters/apollo` | `ApolloClientLike` | Structural type for the subset of `ApolloClient` the adapter needs |
| `@mugenlabs/msw-devtools/adapters/rtk-query` | `createRtkQueryAdapter(store, api)` | RTK Query adapter (resets the API state) |
| `@mugenlabs/msw-devtools/adapters/axios` | `createAxiosAdapter()` | Axios adapter (use with `useMockRefetch`) |

### Key Types

| Type | Description |
| --- | --- |
| `RestMockDef` | Input for `registerRestMocks` -- `{ handler?, variants?, operationName?, group?, schema? }` |
| `GraphqlMockDef` | Input for `registerGraphqlMocks` -- `{ handler?, variants?, operationName?, operationType?, group?, schema? }` |
| `ResponseSchema` | A schema for a mock's JSON body: any object that implements Standard Schema (zod, valibot, arktype, ...) |
| `OperationHandle` | Type-safe reference to a registered operation -- `{ operationName }`. Pass to `useMockRefetch`. |
| `OperationHandlesFor<Defs>` | Return type of the register functions: a tuple of `OperationHandle`s also indexable by `operationName`. Keys are literal when every def has an explicit `operationName`, so `handles["typo"]` is a type error. |
| `OperationHandles` | The untyped form: `OperationHandle[]` indexable by any string. |
| `HandlerVariant` | A resolved variant stored in the registry -- `{ handler, id, label, options?, schema? }` |
| `HandlerVariantInput<H>` | What you pass as a variant: a bare handler or `{ handler, label?, schema? }` |
| `RestHandlerLike` / `GraphqlHandlerLike` | The handler shapes the register functions accept. MSW 2 and 3 handlers both satisfy them; an `http.*` handler is not a `GraphqlHandlerLike`. |
| `HandlerOptions` | The handler options the devtools keep when wrapping a variant -- `{ once? }` |
| `RestMockDescriptor` | Internal descriptor for a registered REST operation -- `{ type: "rest", method, path: string \| RegExp, operationName, group?, variants }` |
| `GraphQLMockDescriptor` | Internal descriptor for a registered GraphQL operation -- `{ type: "graphql", operationName, graphqlOperationName, operationType, endpoint, group?, variants }`. `graphqlOperationName` is what the handler matches on; `operationName` is the display name |
| `MockOperationDescriptor` | Union of `RestMockDescriptor` and `GraphQLMockDescriptor` |
| `OperationMockConfig` | Per-operation runtime state (enabled, active variant, overrides). `customJsonOverrideVariantId`, `statusCodeVariantId` and `customHeadersVariantId` are the variant each override was written for. `delay` is in milliseconds, and the store keeps at most 60,000 (60 seconds) |
| `ErrorOverride` | The error a mock answers with in place of its variant -- `401 \| 404 \| 429 \| 500 \| "networkError" \| null`. `null` is no error |
| `MockStoreState` | The state and actions of `useMockStore` and `mockStore`: `operations` (an `OperationMockConfig` per operation name), `workerStatus`, `unmockedRequests`, `panelMocks`, the filter, sort and grouping of the list, and setters such as `setEnabled`, `setActiveVariant` and `setDelay` |
| `WorkerStatus` | `"idle" \| "starting" \| "active" \| "error"` |
| `RestMethod` | `"get" \| "post" \| "put" \| "delete" \| "patch" \| "head" \| "options" \| "all"`. `"all"` is an `http.all()` handler, which matches every method |
| `GraphQLOperationType` | `"query" \| "mutation" \| "operation"`. `"operation"` is a `graphql.operation()` handler, which matches queries and mutations |
| `UnmockedRequest` | An entry of the unmocked list in the store -- `{ key, method, url, graphql, count, status, responseJson }` |
| `GraphQLRequestOperation` | The GraphQL operation of an unmocked request or a panel-made mock -- `{ operationName, operationType }` |
| `PanelMock` | A mock created in the panel, as saved in the store -- `{ method, url, graphql, status, body }` |
| `CapturedResponse` | What the store keeps of a variant's last answer, before the panel's overrides -- `{ status?, headers?, json? }` |
| `MswDevToolAdapter` | What `registerAdapter` takes -- `{ id, onMockUpdate(operationName, changeType), setup? }`. See [Your own adapter](#3-optional-register-an-adapter-for-auto-refetch) |
| `MockUpdateEvent` | One change to a mock, as `affectsOperation` takes it -- `{ operationName, changeType }` |
| `MockChangeType` | `"toggle" \| "variant" \| "json-override" \| "status-override" \| "headers-override" \| "delay-override" \| "error-override" \| "reset" \| "enable-all" \| "disable-all"` |
| `ALL_OPERATIONS` | Sentinel `operationName` (`"*"`) carried by bulk `enable-all` / `disable-all` events, and by the one event sent when another tab changed several mocks. Use `affectsOperation(event, name)` in custom adapters to match it. |
| `WorkerOptions` | Options of `startWorker()` -- `{ serviceWorkerUrl?, onUnhandledRequest?, quiet? }` |
| `MswDevToolsPluginOptions` | Options of `createMswDevToolsPlugin()` -- `{ name?, defaultOpen? }` |

## Documentation

Full documentation and live playground (MSW 3 at `/playground`, MSW 2 at `/msw2/`): [https://msw-devtools.mugenlabs.dev/](https://msw-devtools.mugenlabs.dev/)

## Upgrading

The [changelog](https://github.com/mugenlabs-dev/msw-devtools/blob/main/packages/core/CHANGELOG.md) lists every change. The ones that can need action:

### 0.11

- A resolver that returns nothing leaves the request to the next matching MSW handler, as in plain MSW, instead of sending it to the network.
- `stopWorker()` empties the LIVE list, and a JSON override on a response that is not JSON sets `content-type: application/json`.
- Variants whose label has no ASCII letter or digit get ids of their own, so a saved selection of one falls back to the first variant once.
- A handler registered with `{ once: true }` stays used up across `stopWorker()` and `startWorker()` and when other mocks register later, as in plain MSW. Before, each of those gave it one more answer.
- A `content-length` in a header override is ignored.
- `MockChangeType` gains `"reset"`, sent when **Reset all** is pressed, so a custom adapter that switches over every change type needs a case for it. `MockStoreState` has new members, so a store object built by hand needs them.
- Requests no handler takes are listed in the panel's **Unmocked** tab from the moment the worker starts. The devtools read a copy of each JSON answer (up to 5 MB); the request and its answer are untouched.

### 0.9

- `zustand`, `react-dom`, `swr`, `graphql` and `@apollo/client` are no longer peer dependencies. `zustand` is now a regular dependency, so you can remove it from your app if nothing else uses it. Node 20 or later is required for tooling that loads the package.

### 0.8

- `http.all()` handlers are named `ALL /path` and `graphql.operation()` handlers get the `"operation"` type. `RestMethod` gains `"head" | "options" | "all"` and `GraphQLOperationType` gains `"operation"`, so exhaustive `switch` statements over them need the new cases.
- GraphQL handlers registered with a RegExp are named after their pattern instead of `UnknownOperation`, so their saved settings reset once.

### 0.7

- Adapter events: **All on** and **All off** (then called "Enable all" and "Disable all") send one event with `operationName` set to `ALL_OPERATIONS` (`"*"`). Custom adapters that filter by name should use `affectsOperation(event, name)`.
- Variant ids are derived from the variant label (or the handler) instead of the position, so a saved variant selection may fall back to the first variant once.
- `registerRestMocks` / `registerGraphqlMocks` return `OperationHandlesFor<Defs>`. With explicit `operationName`s, `handles["typo"]` is now a type error.
- Peer ranges are bounded (for example `@apollo/client` `^3.0.0 || ^4.0.0`), and `@tanstack/react-devtools` is an optional peer at `^0.9.0`.
- From 0.7.3, header overrides are merged into the handler's headers. Leaving a header out of the override no longer removes it.

## Development

Requires Node 24 LTS (see `.nvmrc`) and pnpm >=10.

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run the demo app
pnpm dev:demo

# Type checking (builds first, then checks packages/core and apps/demo)
pnpm typecheck

# Unit tests
pnpm test:ci

# Storybook interaction tests
pnpm test-storybook

# Lint and format
pnpm lint:fix

# E2E tests (Playwright)
pnpm test:e2e
```

This README is also the npm README: `pnpm readme:sync` copies it to `packages/core/README.md`, without this section. See [CONTRIBUTING.md](CONTRIBUTING.md) for the full workflow, including the Changesets release process.

### Project Structure

```
msw-devtools/
  api/                 # Edge function for the demo site's API error responses
  apps/
    demo/              # Demo application & documentation site (MSW 3)
    msw2-e2e/          # MSW 2 host for the shared demo playground at /msw2/
  packages/
    core/              # Core library (registry, store, MSW integration, UI plugin, adapters)
  e2e/                 # Playwright E2E tests (demo / MSW 3)
  e2e-msw2/            # Playwright E2E tests for the MSW 2 playground
  scripts/             # Utility scripts (e.g. OG image generation)
```

### Tech Stack

- **pnpm workspaces** for monorepo management
- **MSW** 2.x or 3.x for request interception
- **TanStack DevTools** plugin system for the UI panel
- **Zustand v5** for state management (with persist middleware)
- **tsup** for building (ESM-only output)
- **Biome** for linting and formatting

## License

MIT
