---
"@mugenlabs/msw-devtools": patch
---

Fixes for work that overlaps and for apps open in two tabs:

- A mock registered while the worker is starting, as by a lazily loaded route, answers once the worker runs. It was listed in the panel but its requests went to the network until another mock was registered.
- `startWorker()` called while `stopWorker()` is finishing starts a new worker once the old one has stopped. It used to resolve with the worker that was being stopped.
- Two tabs that save before they read each other keep the changes of both. The later save used to replace the other one whole, which could bring back a mock deleted in the other tab. When both change the same mock, the later save is kept.
- A change that could not be saved because the browser's storage is full stays when another tab saves, and is saved once there is room. It used to be dropped while the panel still said it was kept.
- Adapters no longer refetch when another tab registers a mock that is off.
- An answer of a deleted panel-made mock that is read late is no longer shown for the next mock with its name.
- The list of unmocked requests keeps the answer that came last when an earlier one takes longer to read.
