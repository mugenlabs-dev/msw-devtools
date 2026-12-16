---
"@mugenlabs/msw-devtools": patch
---

The response editor no longer shows one variant's JSON after another variant is selected. A captured body is kept with the variant that answered, so selecting another variant shows that variant's body once it answers.

A variant that answers without JSON (plain text, no body, or a body too long for the editor) now says so in the editor, where it used to keep the last JSON seen or wait for a first request forever.

`MockStoreState.capturedResponseData` now holds `{ json, variantId }` for each operation, where it held the JSON text, and `setCapturedResponse` takes the variant's id. A store object built by hand needs the new shape.
