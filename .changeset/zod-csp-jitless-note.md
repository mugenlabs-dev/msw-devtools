---
"@mugenlabs/msw-devtools": patch
---

Document that zod 4 needs `z.config({ jitless: true })` under a Content-Security-Policy that blocks `eval` / `new Function`. The package itself still does not call either.
