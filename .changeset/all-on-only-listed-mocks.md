---
"@mugenlabs/msw-devtools": patch
---

**All on** and **All off** now switch only the mocks the panel lists. They used to switch every saved mock, including ones registered by a route that is not loaded: pressing **All on** on one page silently turned on mocks of another, which then answered as soon as that page was opened. What is saved for a mock that is not registered on the current page now stays as it was.
