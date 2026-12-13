# @mugenlabs/msw-devtools

A TanStack DevTools plugin for managing MSW (Mock Service Worker) mocks in the browser. Toggle, customize, and inspect mock handlers in real time — built by Mugenlabs and published on npm as `@mugenlabs/msw-devtools`.

This project is a work in progress. The public TypeScript API has not been finalised for 1.0.0; expect breaking changes between minor versions.

## When to use this library

Use `@mugenlabs/msw-devtools` when you already mock network traffic with MSW in a React app and want a DevTools panel to enable/disable handlers, switch variants, override JSON bodies/status codes/headers/delays, filter LIVE operations, mock requests that have no handler yet, and refresh client caches through library adapters.

Do not expect a hosted product REST API or CLI that talks to a remote backend. Integration is local: install the package, register handlers, mount the plugin. This site publishes a static OpenAPI catalog and `/api/v1/site` JSON for agent discovery only — not a mock-management API.

## Start here

- [Full documentation](https://msw-devtools.mugenlabs.dev/docs) — installation, quick start, adapters, API reference ([as Markdown](https://msw-devtools.mugenlabs.dev/llms-full.txt))
- [Developer portal](https://msw-devtools.mugenlabs.dev/developers) — links for agents and humans
- [Playground (MSW 3)](https://msw-devtools.mugenlabs.dev/playground) — TanStack Query, SWR, URQL, Apollo, RTK Query, fetch
- [Playground (MSW 2)](https://msw-devtools.mugenlabs.dev/msw2/). Same six library pages as the MSW 3 playground, on MSW 2.
- [npm](https://www.npmjs.com/package/@mugenlabs/msw-devtools)
- [GitHub](https://github.com/mugenlabs-dev/msw-devtools)
- [llms.txt](https://msw-devtools.mugenlabs.dev/llms.txt)
- [OpenAPI (site catalog)](https://msw-devtools.mugenlabs.dev/openapi.json)
- [Site catalog API](https://msw-devtools.mugenlabs.dev/api/v1/site)
- [Sitemap](https://msw-devtools.mugenlabs.dev/sitemap.xml)

## Install

Install MSW and set up its browser integration by following [MSW's browser guide](https://mswjs.io/guides/integrations/browser). Then install the plugin and TanStack DevTools, which hosts the panel:

```bash
npm install @mugenlabs/msw-devtools @tanstack/react-devtools
```

Peer dependencies: `msw` (`^2 || ^3`) and `react` (`^18 || ^19`). `@tanstack/react-devtools` is an optional peer, needed to show the panel. See the [full documentation](https://msw-devtools.mugenlabs.dev/llms-full.txt) for the quick start.

## Features

- Toggle mocks without editing handler source
- Switch response variants (success, empty, error, custom)
- Live overrides for body, status, headers, and delay
- LIVE tracking of intercepted operations on the current page
- Filter and sort the operation list
- Auto-refetch adapters for popular data libraries
- Unmocked requests listed in their own tab, and turned into mocks from the panel
- Optional response schemas (zod, valibot, arktype): the JSON editor lists where an edited body does not match

## Trust and contact

- [About](https://msw-devtools.mugenlabs.dev/about)
- [Contact — GitHub Issues only](https://github.com/mugenlabs-dev/msw-devtools/issues)
- [Privacy](https://msw-devtools.mugenlabs.dev/privacy)
