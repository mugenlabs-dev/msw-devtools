---
"@mugenlabs/msw-devtools": patch
---

The response editor no longer shows one variant's JSON after another variant is selected. A captured body is kept with the variant that answered: selecting another variant shows that variant's own last body, or waits for its first answer, and a slow answer from the variant selected before no longer takes its place.

A variant that answers without JSON (plain text, no body, or a body too long for the editor) now says so in the editor, where it used to keep the last JSON seen or wait for a first request forever.

`MockStoreState.capturedResponseData` now holds, for each operation, a map from variant id to what that variant last answered with (`{ json, status, headers }`), where it held the JSON text, and `setCapturedResponse` takes the variant's id and that object. A store object built by hand needs the new shape.
