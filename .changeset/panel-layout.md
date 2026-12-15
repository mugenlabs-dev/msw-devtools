---
"@mugenlabs/msw-devtools": minor
---

The panel's layout gives the list and the response body more room.

- **Status bar**: how many mocks are on, with **All on** and **All off**, and why the worker did not start when it fails. The separate row under the tabs is gone, and so is the **Clear seen** button: LIVE badges reset on their own when the page changes, and `clearSeenOperations()` on the store is unchanged.
- **Find a mock**: a field over the list keeps the mocks whose name or path has the typed text. An empty list says why it is empty.
- **Edited**: a mock changed in the panel is marked in the list with what was changed (status, delay, body, headers, forced error). A new **Edited** filter lists those mocks, and **Reset all** in the detail header puts one back.
- **Body first**: status, error codes and delay share one line, the JSON editor comes right under it, and the headers open from a button. A mock with one variant shows no variant choice.
- **Forced errors**: the error buttons sit next to the status. While one is on, a notice says the status, headers and body are not served, with **Turn off**, and the editors stay in view. What is served is unchanged.
- **Wording and sizes**: the panel says "on" and "off" where it said "active", "enabled", "Mocked" and "Passthrough". The row and the header use the same switch, every reset is called "Reset", and no text is under 11px except the LIVE and type badges.
- **Narrow panels**: a long name or address is cut short so the switch stays in view, and under 560px the list and the detail take turns.

`MockChangeType` has a new member, `"reset"`, sent when **Reset all** is pressed. A custom adapter that switches over every change type needs a case for it.
