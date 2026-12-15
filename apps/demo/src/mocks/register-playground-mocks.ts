import { registerGraphqlMocks, registerRestMocks } from "@mugenlabs/msw-devtools";

import {
  // Apollo page, all GraphQL
  getAbsolEmptyHandler,
  getAbsolHandler,
  getAggronEmptyHandler,
  getAggronHandler,
  // URQL page, all GraphQL
  getAlakazamEmptyHandler,
  getAlakazamHandler,
  getArcanineEmptyHandler,
  getArcanineHandler,
  // SWR page, 3 REST + 3 GraphQL
  getBlazikenHandler,
  // RTK Query page, 3 REST + 3 GraphQL
  getChandelureEmptyHandler,
  getChandelureHandler,
  // TanStack Query page, 3 REST + 3 GraphQL
  getCharizardHandler,
  // Fetch + Axios page, all REST
  getDragoniteHandler,
  getEeveeEmptyHandler,
  getEeveeHandler,
  getEspeonHandler,
  getFlygonEmptyHandler,
  getFlygonHandler,
  getGarchompHandler,
  getGardevoirEmptyHandler,
  getGardevoirHandler,
  getGengarHandler,
  getHeracrossEmptyHandler,
  getHeracrossHandler,
  getHydreigonEmptyHandler,
  getHydreigonHandler,
  getInfernapeHandler,
  getLaprasEmptyHandler,
  getLaprasHandler,
  getLucarioHandler,
  getMetagrossEmptyHandler,
  getMetagrossHandler,
  getMewtwoHandler,
  getMiloticEmptyHandler,
  getMiloticHandler,
  getMimikyuHandler,
  getPanchamEmptyHandler,
  getPanchamHandler,
  getRayquazaEmptyHandler,
  getRayquazaHandler,
  getSalamenceEmptyHandler,
  getSalamenceHandler,
  getScizorEmptyHandler,
  getScizorHandler,
  getSnorlaxEmptyHandler,
  getSnorlaxHandler,
  getSteelixEmptyHandler,
  getSteelixHandler,
  getSylveonHandler,
  getTogekissEmptyHandler,
  getTogekissHandler,
  getTyranitarHandler,
  getUmbreonHandler,
  getVolcaronaEmptyHandler,
  getVolcaronaHandler,
  getWeavileHandler,
  getZoroarkHandler,
} from "./handlers";
import { graphqlPokemonSchema, restPokemonSchema } from "./schemas";

const registerFetchOps = () =>
  registerRestMocks(
    {
      group: "Fetch + Axios",
      handler: getMimikyuHandler,
      operationName: "GET Mimikyu",
      schema: restPokemonSchema,
    },
    {
      group: "Fetch + Axios",
      handler: getUmbreonHandler,
      operationName: "GET Umbreon",
      schema: restPokemonSchema,
    },
    {
      group: "Fetch + Axios",
      handler: getEspeonHandler,
      operationName: "GET Espeon",
      schema: restPokemonSchema,
    },
    {
      group: "Fetch + Axios",
      handler: getSylveonHandler,
      operationName: "GET Sylveon",
      schema: restPokemonSchema,
    },
    {
      group: "Fetch + Axios",
      handler: getMewtwoHandler,
      operationName: "GET Mewtwo",
      schema: restPokemonSchema,
    },
    {
      group: "Fetch + Axios",
      handler: getDragoniteHandler,
      operationName: "GET Dragonite",
      schema: restPokemonSchema,
    }
  );

let fetchOps: ReturnType<typeof registerFetchOps> | undefined;

export const registerPlaygroundMocks = () => {
  if (fetchOps) {
    return fetchOps;
  }

  registerRestMocks(
    {
      group: "TanStack Query",
      handler: getCharizardHandler,
      operationName: "GET Charizard",
      schema: restPokemonSchema,
    },
    {
      group: "TanStack Query",
      handler: getGengarHandler,
      operationName: "GET Gengar",
      schema: restPokemonSchema,
    },
    {
      group: "TanStack Query",
      handler: getTyranitarHandler,
      operationName: "GET Tyranitar",
      schema: restPokemonSchema,
    }
  );

  registerGraphqlMocks(
    {
      group: "TanStack Query",
      schema: graphqlPokemonSchema,
      variants: [
        getPanchamHandler,
        { handler: getPanchamEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "TanStack Query",
      schema: graphqlPokemonSchema,
      variants: [
        getSalamenceHandler,
        { handler: getSalamenceEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "TanStack Query",
      schema: graphqlPokemonSchema,
      variants: [
        getSnorlaxHandler,
        { handler: getSnorlaxEmptyHandler, label: "Not Found (empty)" },
      ],
    }
  );

  registerRestMocks(
    {
      group: "SWR",
      handler: getGarchompHandler,
      operationName: "GET Garchomp",
      schema: restPokemonSchema,
    },
    {
      group: "SWR",
      handler: getLucarioHandler,
      operationName: "GET Lucario",
      schema: restPokemonSchema,
    },
    {
      group: "SWR",
      handler: getBlazikenHandler,
      operationName: "GET Blaziken",
      schema: restPokemonSchema,
    }
  );

  registerGraphqlMocks(
    {
      group: "SWR",
      schema: graphqlPokemonSchema,
      variants: [
        getGardevoirHandler,
        { handler: getGardevoirEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "SWR",
      schema: graphqlPokemonSchema,
      variants: [getScizorHandler, { handler: getScizorEmptyHandler, label: "Not Found (empty)" }],
    },
    {
      group: "SWR",
      schema: graphqlPokemonSchema,
      variants: [
        getTogekissHandler,
        { handler: getTogekissEmptyHandler, label: "Not Found (empty)" },
      ],
    }
  );

  registerGraphqlMocks(
    {
      group: "URQL",
      schema: graphqlPokemonSchema,
      variants: [getEeveeHandler, { handler: getEeveeEmptyHandler, label: "Not Found (empty)" }],
    },
    {
      group: "URQL",
      schema: graphqlPokemonSchema,
      variants: [getLaprasHandler, { handler: getLaprasEmptyHandler, label: "Not Found (empty)" }],
    },
    {
      group: "URQL",
      schema: graphqlPokemonSchema,
      variants: [
        getAlakazamHandler,
        { handler: getAlakazamEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "URQL",
      schema: graphqlPokemonSchema,
      variants: [
        getArcanineHandler,
        { handler: getArcanineEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "URQL",
      schema: graphqlPokemonSchema,
      variants: [
        getSteelixHandler,
        { handler: getSteelixEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "URQL",
      schema: graphqlPokemonSchema,
      variants: [
        getHeracrossHandler,
        { handler: getHeracrossEmptyHandler, label: "Not Found (empty)" },
      ],
    }
  );

  registerGraphqlMocks(
    {
      group: "Apollo",
      schema: graphqlPokemonSchema,
      variants: [
        getRayquazaHandler,
        { handler: getRayquazaEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "Apollo",
      schema: graphqlPokemonSchema,
      variants: [
        getMetagrossHandler,
        { handler: getMetagrossEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "Apollo",
      schema: graphqlPokemonSchema,
      variants: [
        getMiloticHandler,
        { handler: getMiloticEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "Apollo",
      schema: graphqlPokemonSchema,
      variants: [getAbsolHandler, { handler: getAbsolEmptyHandler, label: "Not Found (empty)" }],
    },
    {
      group: "Apollo",
      schema: graphqlPokemonSchema,
      variants: [getFlygonHandler, { handler: getFlygonEmptyHandler, label: "Not Found (empty)" }],
    },
    {
      group: "Apollo",
      schema: graphqlPokemonSchema,
      variants: [getAggronHandler, { handler: getAggronEmptyHandler, label: "Not Found (empty)" }],
    }
  );

  registerRestMocks(
    {
      group: "RTK Query",
      handler: getInfernapeHandler,
      operationName: "GET Infernape",
      schema: restPokemonSchema,
    },
    {
      group: "RTK Query",
      handler: getWeavileHandler,
      operationName: "GET Weavile",
      schema: restPokemonSchema,
    },
    {
      group: "RTK Query",
      handler: getZoroarkHandler,
      operationName: "GET Zoroark",
      schema: restPokemonSchema,
    }
  );

  registerGraphqlMocks(
    {
      group: "RTK Query",
      schema: graphqlPokemonSchema,
      variants: [
        getVolcaronaHandler,
        { handler: getVolcaronaEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "RTK Query",
      schema: graphqlPokemonSchema,
      variants: [
        getHydreigonHandler,
        { handler: getHydreigonEmptyHandler, label: "Not Found (empty)" },
      ],
    },
    {
      group: "RTK Query",
      schema: graphqlPokemonSchema,
      variants: [
        getChandelureHandler,
        { handler: getChandelureEmptyHandler, label: "Not Found (empty)" },
      ],
    }
  );

  fetchOps = registerFetchOps();
  return fetchOps;
};
