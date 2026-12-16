---
"@mugenlabs/msw-devtools": patch
---

Reset on the response editor now drops what was typed and not yet saved. Text that was not JSON used to stay in the field under "Invalid JSON" after a reset, and JSON typed just before a reset was saved a moment later, which brought the override back.
