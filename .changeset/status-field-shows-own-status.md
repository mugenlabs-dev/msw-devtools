---
"@mugenlabs/msw-devtools": patch
---

The status field of a mock shows the status its selected variant answered with, where it showed 200 whenever no status override was set. A variant that answers 404 now reads 404, and the field shows a dash until the variant has answered. Typing a status still overrides it, and Reset puts the variant's own status back.
