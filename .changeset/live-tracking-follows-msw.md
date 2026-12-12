---
"@mugenlabs/msw-devtools": patch
---

LIVE tracking now follows MSW's own matching. The devtools handler marks its operation when MSW hands it a request, so the tracker no longer matches URLs and GraphQL bodies itself. This fixes:

- Handlers with a global (`g`) or sticky (`y`) regex path stopped being mocked once the devtools was installed, because the tracker read the same regex first.
- A LIVE badge for a request MSW did not intercept: the same path on another origin or port, a GraphQL operation sent to another endpoint, a query named like a registered mutation, or any JSON POST with an `operationName` field.
- No LIVE badge for a request MSW did intercept: a trailing slash, an omitted optional param, a GraphQL query that starts with a comment or fragment and sends no `operationName`, or a REST request with an `operationName` URL param.

When two handlers match a request, only the one that answers is LIVE. A switched-off operation is still marked LIVE when its request arrives. Names of GraphQL operations that no registered handler takes are no longer added to `seenOperations`.

Page changes and stopping:

- Requests a navigation makes before it changes the URL (a router's loaders, a page that fetches while it renders) keep their LIVE badge on the new page. When the app calls `pushState` or `replaceState` and the pathname changes, the operations requested since the user's last pointer or key press stay LIVE and the rest are dropped. A back or forward move still empties the list.
- `stopWorker()` now empties the LIVE list, removes every listener the devtools added to `window`, and puts back the exact `history.pushState` and `history.replaceState` functions it found.
