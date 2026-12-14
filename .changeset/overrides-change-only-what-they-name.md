---
"@mugenlabs/msw-devtools": minor
---

**Behaviour change:** response overrides change only what they name, and a mock with no override set behaves as its handler does on its own.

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
