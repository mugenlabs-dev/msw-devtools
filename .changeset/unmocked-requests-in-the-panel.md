---
"@mugenlabs/msw-devtools": minor
---

The panel lists unmocked requests and can mock them.

- A new **Unmocked** tab lists the data requests your app makes that no MSW handler takes, with how often each was seen and the status and JSON body of its last real answer. Page navigations, static files and a dev server's own requests are left out.
- **Mock this request** turns a listed request into a mock that is switched on and answers with that real answer, or with an empty JSON object when there was none or it was longer than 500,000 characters. It then works like any other mock, is saved in the browser, is listed under "Created in the panel" and can be deleted from the panel.
- GraphQL requests can be mocked from the panel once the app has registered a GraphQL mock, and when the operation has a name.
- `stopWorker()` also empties the unmocked list.
- The store gains `unmockedRequests` and `panelMocks` with their actions, and the types `UnmockedRequest`, `PanelMock` and `GraphQLRequestOperation` are exported.
