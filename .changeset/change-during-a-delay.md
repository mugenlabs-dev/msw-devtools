---
"@mugenlabs/msw-devtools": patch
---

A change made in the panel while a delayed answer waits now applies to that answer. Before, a request that was waiting out its delay answered with what the panel held when the request was sent: switching the mock off, forcing an error, picking another variant or editing the status, headers or body had no effect until the next request. The wait itself is still the delay that was set when the request came.
