---
"@mugenlabs/msw-devtools": patch
---

The panel's JSON editor colours its text.

- Keys, strings, numbers, `true`/`false`/`null` and punctuation each have a colour, while you type and when the text is not valid JSON yet. Text over 50,000 characters is shown in one colour.
- No dependency is added: the editor is still a plain text field, with a coloured layer under it.
