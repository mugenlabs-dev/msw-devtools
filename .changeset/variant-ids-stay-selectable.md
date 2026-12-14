---
"@mugenlabs/msw-devtools": patch
---

Variant ids: every variant can be selected, and a selection survives a reload.

- Variants labelled `A`, `A`, `A 2` (in any order) no longer end up with two variants sharing the id `a-2`. A duplicate takes the first `-2`, `-3`, ... suffix that no other variant already uses.
- A selected variant labelled "Success" is no longer reset to the first variant on every reload or cross-tab sync.
- A variant labelled "Variant 0" no longer answers before anything is selected. Its id collided with the store's "nothing selected" default.
- Labels with no ASCII letter or digit (another script, emoji, symbols) get ids of their own instead of all sharing `variant`, so reordering them no longer changes which one a saved selection points at. A selection saved on such a variant by an earlier version returns to the first variant once. A blank label counts as no label.

Ids of all other labels are unchanged.

Registering now logs a console warning when two variants of an operation can only be told apart by their order: the same label, labels that differ only in characters the id leaves out (`Café` and `Caf`), the same bare handler twice, or a label that an unlabelled variant is shown under.
