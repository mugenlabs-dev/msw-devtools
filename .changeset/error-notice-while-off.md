---
"@mugenlabs/msw-devtools": patch
---

The notice of a forced error no longer says the error answers while the mock is off. A mock that is off answers nothing, so the notice now reads "The mock is off, so the real network answers. Once on, it answers with error 500.", in a neutral colour, and its button is **Remove error**. What is served is unchanged.
