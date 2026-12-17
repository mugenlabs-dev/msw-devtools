---
"@mugenlabs/msw-devtools": patch
---

`HandlerVariantInput` is exported from the package and from `/types`. The docs named it as the type of a variant, but it could not be imported. `/types` also exports `RestMockDef`, `GraphqlMockDef`, `CapturedResponse` and `ErrorOverride`, which the main entry already had. `mockRegistry`, `mockStore` and `useMockStore` are documented as public: the README listed them while their comments called them internal. The README and the docs site now give the options of `startWorker` and `createMswDevToolsPlugin`, the shape of a custom adapter, the 60-second cap on a delay, and `getPersistenceKey` and `DEFAULT_PERSISTENCE_KEY` from `/persistence`.
