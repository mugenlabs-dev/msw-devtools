---
"@mugenlabs/msw-devtools": patch
---

A mock changed in another tab is now refetched in this one. The other tabs already picked up the change, and their mocks answered with it, but their adapters were not told, so the page kept showing what it had fetched before until something else made it fetch again. A change to one mock sends its usual event (`toggle`, `variant`, `status-override` and so on); a change to several sends one event with `operationName` set to `ALL_OPERATIONS`.
