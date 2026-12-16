---
"@mugenlabs/msw-devtools": patch
---

Deleting a mock made in the panel now removes everything kept under its name. Its settings used to stay saved, so a mock registered under the same name later came up switched on with the deleted mock's overrides. In another open tab the deleted mock also kept its captured response and its LIVE mark, and the page there was not told to fetch again, so it went on showing the mocked answer after the mock had stopped answering.
