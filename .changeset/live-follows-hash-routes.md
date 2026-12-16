---
"@mugenlabs/msw-devtools": patch
---

LIVE badges now reset when the route of a hash router changes. An app that keeps its pages in the hash (`#/users`, `#!/users`) has one pathname for all of them, so the LIVE list was never reset and every page showed the badges of the pages visited before it. A change of the route in the hash now counts as a page change, with the same rules as a change of pathname. A hash that names a place on the page (`#pricing`) and a change of the query inside the route (`#/users?page=2`) still leave the list as it is.
