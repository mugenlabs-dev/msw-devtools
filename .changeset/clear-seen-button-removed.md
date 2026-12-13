---
"@mugenlabs/msw-devtools": patch
---

The "Clear seen" button is gone from the panel's status bar.

- LIVE badges already reset on their own when the page changes, and a reload clears them too.
- `clearSeenOperations()` on the store is unchanged.
