---
"@mugenlabs/msw-devtools": patch
---

Adapters are told when another tab deletes a mock that is off. The tab that deleted it already sent that event, and the other tab's adapters need the same one.
