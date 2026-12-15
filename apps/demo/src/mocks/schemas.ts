import { z } from "zod";

/**
 * Schemas for the playground's mock bodies. Each mock is registered with one,
 * so the devtools' JSON editor lists where an edited body no longer matches.
 * zod is only an example: any Standard Schema library works.
 */

/** The REST body of `https://pokeapi.co/api/v2/pokemon/:id`, as far as the mocks fill it. */
export const restPokemonSchema = z.object({
  height: z.number(),
  id: z.number(),
  name: z.string(),
  sprites: z.object({ front_default: z.string() }),
  types: z.array(z.object({ type: z.object({ name: z.string() }) })),
  weight: z.number(),
});

/** The whole GraphQL response: the schema is checked against the envelope, `data` included. */
export const graphqlPokemonSchema = z.object({
  data: z.object({
    pokemon: z.array(
      z.object({
        height: z.number(),
        id: z.number(),
        name: z.string(),
        pokemonsprites: z.array(z.object({ sprites: z.object({ front_default: z.string() }) })),
        pokemontypes: z.array(z.object({ type: z.object({ name: z.string() }) })),
        weight: z.number(),
      })
    ),
  }),
});
