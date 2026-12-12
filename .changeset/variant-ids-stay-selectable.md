---
"@mugenlabs/msw-devtools": patch
---

Variant ids: every variant can be selected, and a selection survives a reload.

- Variants labelled `A`, `A`, `A 2` (in any order) no longer end up with two variants sharing the id `a-2`. A duplicate takes the first suffix that no other variant's label spells.
- A selected variant labelled "Success" is no longer reset to the first variant on every reload or cross-tab sync. The store used to rewrite the saved id `success`, a leftover from before variants existed.
- A variant labelled "Variant 0" no longer answers before anything is selected. Its id collided with the store's "nothing selected" default.
- Labels with no ASCII letter or digit (another script, emoji, symbols) get ids of their own instead of all sharing `variant`, so reordering them no longer changes which one a saved selection points at. A blank label counts as no label.

Ids of labels that already worked are unchanged.

Registering now logs a console warning when two variants of an operation can only be told apart by their order: the same label, labels that differ only in characters the id leaves out (`Café` and `Caf`), the same bare handler twice, or a label that an unlabelled variant is shown under.
