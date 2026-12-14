---
"@mugenlabs/msw-devtools": patch
---

A `content-length` in a header override is now ignored, so the length an answer states always matches its body. A `content-type` set in a header override is still kept when a JSON override is set too; the README now says so.
