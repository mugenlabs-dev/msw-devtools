import type { SiteChange } from "../changelog/types";

/**
 * Changes to this website, newest first. Add an entry when a change a visitor
 * can notice reaches production. Plain text, with `backticks` for code.
 */
export const SITE_CHANGES: SiteChange[] = [
  {
    date: "2026-12-23",
    items: [
      {
        tag: "Fix",
        text: "A card on the Fetch + Axios page keeps the mock's answer when a slow live answer arrives after the mock was switched on. The live answer used to replace it, so the card showed live data with the mock on.",
      },
    ],
    prs: [78],
    title: "Late live answers no longer replace the mock's",
  },
  {
    date: "2026-12-17",
    items: [
      {
        tag: "Docs",
        text: "The API reference gains `MswDevToolsPlugin` and its `theme` prop, the shape of an adapter you write yourself, `mockRegistry`, `getPersistenceKey`, and the types `OperationMockConfig`, `HandlerVariantInput` and `MockUpdateEvent`.",
      },
      {
        tag: "Docs",
        text: "The adapter guide ends with a section on writing your own adapter, and Live Overrides says that a delay is at most 60 seconds.",
      },
      {
        tag: "Fix",
        text: "The quick start names the type the register functions return, `OperationHandlesFor`. It said `OperationHandles`.",
      },
    ],
    prs: [75],
    title: "The docs catch up with the API",
  },
  {
    date: "2026-12-17",
    items: [
      {
        tag: "Playground",
        text: "A card stops loading when the live API has not answered in 10 seconds, and says so, with a pointer to switching its mock on. It used to load forever, as the GraphQL cards did while PokeAPI's GraphQL server was down.",
      },
    ],
    prs: [74],
    title: "Cards give up on an API that does not answer",
  },
  {
    date: "2026-12-17",
    items: [
      {
        tag: "Playground",
        text: "The 3.x and 2.x switch opens the library you are on in the other version. It used to go back to TanStack Query.",
      },
      {
        tag: "Fix",
        text: "On the MSW 2 playground, the TanStack Query and SWR code samples import `graphql` from `msw`. They showed `msw/graphql`, which MSW 2 does not have.",
      },
    ],
    prs: [73],
    title: "The version switch keeps your library",
  },
  {
    date: "2026-12-17",
    items: [
      {
        tag: "Design",
        text: "The panel has a new look, styled after TanStack Query Devtools, in light and dark. It follows the theme of TanStack Devtools and changes when you change the theme in its settings.",
      },
      {
        tag: "Playground",
        text: "The panel's filters sit on one line, each in the colour of what it filters on, and the one in force shows how many mocks it lets through.",
      },
      {
        tag: "Docs",
        text: "The API reference says where the panel takes its theme from.",
      },
    ],
    prs: [71],
    title: "A new look for the panel",
  },
  {
    date: "2026-12-16",
    items: [
      {
        tag: "Playground",
        text: "The panel shows what the selected variant serves: its own status and headers, and its own body in the editor, where a variant that answers without JSON now says so.",
      },
      {
        tag: "Fix",
        text: "A mock changed or deleted in one tab is refetched in the playground's other open tabs, and All on and All off switch only the mocks the panel lists.",
      },
      {
        tag: "Docs",
        text: "The docs say when LIVE badges reset, which now includes a route kept in the hash (`#/users`), and what stays with one tab: its LIVE badges, the answers it captured and its list of unmocked requests.",
      },
    ],
    prs: [67],
    title: "A panel that shows what is served",
  },
  {
    date: "2026-12-16",
    items: [
      {
        tag: "Playground",
        text: "The panel's text, the outlines of its fields and its switches that are off have more contrast, and the status, headers and body stay at full strength while a forced error is on.",
      },
    ],
    prs: [63],
    title: "Easier-to-read panel",
  },
  {
    date: "2026-12-15",
    items: [
      {
        tag: "Playground",
        text: "The panel has a new layout: a Find a mock box, an Edited filter, a mark on each mock you have changed and Reset all to put a mock back.",
      },
      {
        tag: "Docs",
        text: "The Live Overrides and Filter & Sort demos on the home page show the new panel, and `MockChangeType` in the API reference lists every change kind, with the new `reset`.",
      },
    ],
    prs: [57],
    title: "New panel layout",
  },
  {
    date: "2026-12-15",
    items: [
      {
        tag: "Playground",
        text: "The Fetch + Axios page sends one request with no mock. Find it in the panel's new Unmocked tab and press Mock this request to turn it into a mock.",
      },
      {
        tag: "Playground",
        text: "Every playground mock is registered with a `zod` schema, so the JSON editor lists where an edited body no longer matches.",
      },
      {
        tag: "Docs",
        text: "Two new features on the home page, a `schema` row in the API reference and a section on both in Using Existing Handlers.",
      },
    ],
    prs: [57],
    title: "Unmocked requests and response schemas",
  },
  {
    date: "2026-12-10",
    items: [
      {
        tag: "Docs",
        text: "This changelog: one log for the package and one for the website, each entry with the date it shipped.",
      },
      {
        tag: "Fix",
        text: "GraphQL cards in the playground load live data again when their mock is off. The old PokeAPI GraphQL host stopped answering, so the playground now uses `graphql.pokeapi.co`.",
      },
      {
        tag: "Fix",
        text: "The MSW 3 playground serves the MSW 3 service worker again. It had been shipping the MSW 2 one.",
      },
    ],
    prs: [],
    title: "Changelog page and playground fixes",
  },
  {
    date: "2026-11-19",
    items: [
      {
        tag: "Docs",
        text: 'Docs now cover both MSW 2.x and 3.x: version tabs on the install and API snippets, an MSW prerequisite step, a "Choose where it runs" section and notes on the differences between the two majors.',
      },
      {
        tag: "Playground",
        text: "The playground runs on MSW 3 at `/playground` and on MSW 2 at `/msw2/`, with the same six pages (TanStack Query, SWR, URQL, Apollo, RTK Query, fetch) and a switch between the two.",
      },
      {
        tag: "Fix",
        text: "The playground's mocks now keep working after you leave the docs home page, and each major keeps its own saved panel state. Turning a mock off shows the live Charizard sprite again.",
      },
      {
        tag: "Design",
        text: 'The site is renamed "MSW DevTools", and the header links now carry labels.',
      },
      {
        tag: "Infrastructure",
        text: "`llms-full.txt` is generated from the README and served at `/docs` for requests that accept Markdown; the MSW 2 playground is marked noindex.",
      },
    ],
    prs: [51],
    title: "MSW 2 and MSW 3 on one site",
  },
  {
    date: "2026-10-23",
    items: [
      {
        tag: "Docs",
        text: "The installation section notes that the package is ESM-only and runs in the browser (service workers need HTTPS or localhost), and that importing it during server rendering is safe because the worker starts in the browser.",
      },
    ],
    prs: [42],
    title: "Docs: SSR and browser notes",
  },
  {
    date: "2026-10-22",
    items: [
      {
        tag: "Docs",
        text: 'The SWR adapter docs now say it revalidates every cached entry while keeping the current data on screen, and the API reference lists `"operation"` as a GraphQL operation type.',
      },
    ],
    prs: [38, 40],
    title: "Docs: SWR revalidation and GraphQL operation type",
  },
  {
    date: "2026-10-20",
    items: [
      {
        tag: "Infrastructure",
        text: "A Content-Security-Policy header is now sent on every route.",
      },
      {
        tag: "Fix",
        text: "The theme toggle no longer causes a hydration mismatch on load.",
      },
      {
        tag: "Fix",
        text: "Direct links to playground sub-pages (for example `/playground/swr`) now serve the playground shell.",
      },
    ],
    prs: [],
    title: "Content-Security-Policy and playground fixes",
  },
  {
    date: "2026-10-19",
    items: [
      {
        tag: "Infrastructure",
        text: "Analytics now loads on demand, only on the production domain and never in automated browsers; autocapture, session recording and feature flags are off, Do Not Track is respected, and the Privacy page describes it.",
      },
      {
        tag: "Infrastructure",
        text: "Permissions-Policy, Referrer-Policy, X-Content-Type-Options and X-Frame-Options headers are sent on every route.",
      },
    ],
    prs: [],
    title: "Lighter analytics and security headers",
  },
  {
    date: "2026-10-09",
    items: [
      {
        tag: "Infrastructure",
        text: "Page-visit analytics and error tracking (PostHog, production only) added; `llms.txt` and the Privacy page gain a privacy section.",
      },
    ],
    prs: [26],
    title: "Privacy-friendly analytics",
  },
  {
    date: "2026-10-08",
    items: [
      {
        tag: "Design",
        text: "Interface polish across the site: visible focus rings, larger touch targets, native expandable accordions, scroll fades on code blocks, fluid type and concentric corner radii.",
      },
      {
        tag: "Design",
        text: "New colour palette with light and dark themes that follow the system preference and remember your choice; layouts respect device safe areas and the wordmark shortens on mobile.",
      },
      {
        tag: "Playground",
        text: "Playground grids resize intrinsically to the available space.",
      },
    ],
    prs: [23],
    title: "Design refresh",
  },
  {
    date: "2026-10-08",
    items: [
      {
        tag: "Docs",
        text: "New About, Contact, Developers and Privacy pages and a `/docs` URL for the documentation.",
      },
      {
        tag: "Infrastructure",
        text: "Site is readable by AI agents: `llms.txt`, a Markdown version of the home page (`index.md`), `/api/v1/site.json`, an API catalog, an OpenAPI description, a Markdown 404 and an expanded sitemap.",
      },
      {
        tag: "Fix",
        text: 'Company name corrected to the one-word spelling "Mugenlabs".',
      },
    ],
    prs: [19, 20, 21, 22],
    title: "Agent-friendly site and trust pages",
  },
  {
    date: "2026-10-04",
    items: [
      {
        tag: "Fix",
        text: "Dependency update patching a TanStack Start XSS advisory.",
      },
      {
        tag: "Docs",
        text: "Adapter and API reference docs describe the 0.7.0 mock update events (bulk, status and header overrides).",
      },
    ],
    prs: [11, 14],
    title: "Security update and docs for 0.7.0 events",
  },
  {
    date: "2026-09-03",
    items: [
      {
        tag: "Fix",
        text: "Added error and not-found pages.",
      },
      {
        tag: "Playground",
        text: "The SWR adapter is registered in the playground, and the playground waits for the MSW worker to be active so first requests are mocked.",
      },
      {
        tag: "Performance",
        text: "Syntax highlighting loads lazily, and the animated feature demos respect reduced-motion settings.",
      },
      {
        tag: "Docs",
        text: "SWR setup snippets corrected, and the API reference covers `stopWorker`, literal-typed operation handles and the `TanStackDevtoolsReactPlugin` return type.",
      },
    ],
    prs: [],
    title: "Error pages, faster code blocks and docs sync",
  },
  {
    date: "2026-08-23",
    items: [
      {
        tag: "Fix",
        text: "The animated feature demos no longer shift the layout while they play: fixed demo height and anchored variable-height content.",
      },
    ],
    prs: [],
    title: "Landing page layout shift fixes",
  },
  {
    date: "2026-08-21",
    items: [
      {
        tag: "Design",
        text: "Each feature on the landing page is now showcased with a compact animated demo.",
      },
    ],
    prs: [],
    title: "Animated feature demos",
  },
  {
    date: "2026-07-26",
    items: [
      {
        tag: "Design",
        text: "Interactive demo controls (copy, check, links, chevrons and more) use animated Lucide icons.",
      },
    ],
    prs: [],
    title: "Animated icons",
  },
  {
    date: "2026-07-24",
    items: [
      {
        tag: "Docs",
        text: "Quick start, adapter and API reference sections and the playground use the new typed operation handles from package 0.6.0.",
      },
    ],
    prs: [],
    title: "Typed handles in docs",
  },
  {
    date: "2026-04-13",
    items: [
      {
        tag: "Infrastructure",
        text: "Canonical URLs, sitemap and robots.txt point at msw-devtools.mugenlabs.dev.",
      },
      {
        tag: "Design",
        text: "Header GitHub link updated to the Mugenlabs repository and the favicon now uses the logo.",
      },
    ],
    prs: [],
    title: "Canonical URLs and favicon",
  },
  {
    date: "2026-04-12",
    items: [
      {
        tag: "Docs",
        text: "Installation snippets and docs use the `@mugenlabs/msw-devtools` package name.",
      },
    ],
    prs: [],
    title: "Docs use the new package name",
  },
  {
    date: "2026-03-21",
    items: [
      {
        tag: "Design",
        text: "The animated aurora background is removed from the hero, a new PNG logo is added and the social preview image is smaller (about 359 KB to 187 KB).",
      },
    ],
    prs: [],
    title: "Calmer hero and new logo",
  },
  {
    date: "2026-03-13",
    items: [
      {
        tag: "Docs",
        text: "Install snippets have a package manager picker (npm, yarn, pnpm, bun) that remembers your choice.",
      },
    ],
    prs: [],
    title: "Package manager picker",
  },
  {
    date: "2026-03-05",
    items: [
      {
        tag: "Fix",
        text: "Critical theme colours are inlined in the page head, so the page no longer loads unstyled before the stylesheet arrives.",
      },
    ],
    prs: [],
    title: "No flash of unstyled theme",
  },
  {
    date: "2026-03-04",
    items: [
      {
        tag: "Docs",
        text: "Adapter docs, hero and quick start mention the new RTK Query adapter.",
      },
      {
        tag: "Playground",
        text: "New RTK Query page in the playground.",
      },
    ],
    prs: [],
    title: "RTK Query adapter docs and playground",
  },
  {
    date: "2026-03-02",
    items: [
      {
        tag: "Performance",
        text: "The hero background animation loop uses less CPU.",
      },
    ],
    prs: [],
    title: "Lower CPU use on the landing page",
  },
  {
    date: "2026-03-01",
    items: [
      {
        tag: "Docs",
        text: "A Features section lists Toggle Mocks, Switch Variants, Live Overrides, LIVE Tracking, Filter & Sort and Auto Refetch.",
      },
      {
        tag: "Design",
        text: "Hero and aurora tweaks, and theme switching fixes.",
      },
    ],
    prs: [],
    title: "Features section and theme polish",
  },
  {
    date: "2026-02-25",
    items: [
      {
        tag: "Docs",
        text: "The documentation gains a sidebar and new Existing Handlers and API Reference sections, alongside Installation, Quick Start and Adapters.",
      },
      {
        tag: "Infrastructure",
        text: "Social preview image, robots.txt and sitemap added (the site was then hosted at yagogc.github.io/msw-devtool).",
      },
    ],
    prs: [],
    title: "Docs sidebar and social preview",
  },
];
