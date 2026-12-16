---
"@mugenlabs/msw-devtools": patch
---

A status override outside 200 to 599 is now shown as not served. The handler has always ignored such a status, for example the "4" on the way to "404", but the panel showed it like any other: the field now has a red outline and reads "Not served: use 200 to 599", and the list marks the mock with **4?** in place of **4**. What is served is unchanged.
