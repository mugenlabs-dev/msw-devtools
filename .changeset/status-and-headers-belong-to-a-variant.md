---
"@mugenlabs/msw-devtools": patch
---

A status or headers override now belongs to the variant it was written for, as a body override already did. When the selected variant is renamed or removed in code, the first variant answers: its body was already left alone, but a status and headers set for the old variant were still applied to it. They are now left out, and the panel does not show them as set.

`OperationMockConfig` gains two optional fields, `statusCodeVariantId` and `customHeadersVariantId`. An override saved by an earlier version records no variant and applies as before.
