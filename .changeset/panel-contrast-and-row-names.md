---
"@mugenlabs/msw-devtools": patch
---

The panel's text is easier to read, and a screen reader says all of a row.

- **Contrast**: every text colour in the panel now has at least 4.5:1 against the surface under it, at rest and under the pointer. The grey secondary text, the active filter and **Group** buttons, error text, the LIVE and POST badges and **Mock this request** were below that.
- **Forced errors**: the status, headers and body are no longer dimmed while a forced error answers. The dimming took their text under 4.5:1, and the notice above them already says they are not served.
- **Fields and switches**: the outline of a text field or select, and the track of a switch that is off, now have 3:1 against the panel, so they can be seen where they were close to its colour.
- **Row names**: a row in the Mocks and Unmocked lists is named by everything it shows (name, type, method, variant and what was edited), where it was named by the mock's name alone. Its accessible name now holds its visible text, so voice control finds it by any of it.
