---
"@mugenlabs/msw-devtools": patch
---

Fixes around saving the panel's settings.

- The panel says when its settings cannot be saved because the browser's storage for the site is full, and stops saying so once a save goes through. Before, saving stopped without a word.
- A body or headers edit typed just before a variant switch no longer lands on the new variant.
- Two tabs that registered their mocks in a different order no longer save the same settings again after each other.
