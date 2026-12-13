---
"@mugenlabs/msw-devtools": minor
---

Mocks can carry a schema for their JSON body.

- `registerRestMocks` and `registerGraphqlMocks` accept `schema`, on the mock or on a single variant (`{ handler, label, schema }`). Any Standard Schema works, such as a zod, valibot or arktype schema; no schema library is added as a dependency.
- The panel's JSON editor lists where the body differs from the schema, with the field each difference is about. It is a warning: the body is still served as written.
- The `ResponseSchema` type is exported, and `HandlerVariant` gains an optional `schema`.
