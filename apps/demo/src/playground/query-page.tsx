import { useQuery as useTanStackQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { CodeBlock } from "../docs/components/code-block";
import { playgroundCardsGrid } from "../lib/utils";
import { type PlaygroundMajor, usePlaygroundConfig } from "../playground-config";
import { playgroundFetch } from "../playground-fetch";
import type { GraphQLPokemon } from "../pokemon-card";
import {
  GRAPHQL_BADGE,
  mapGraphQLPokemon,
  mapRestPokemon,
  PokemonCard,
  REST_BADGE,
} from "../pokemon-card";
import type { RestPokemonResponse } from "../use-rest-pokemon";
import { fetchPokemonJson } from "../use-rest-pokemon";

// ---------------------------------------------------------------------------
// GraphQL Queries
// ---------------------------------------------------------------------------

const PANCHAM_QUERY =
  "query GetPancham { pokemon(where: { id: { _eq: 674 } }) { id name height weight pokemontypes { type { name } } pokemonsprites { sprites } } }";

const SALAMENCE_QUERY =
  "query GetSalamence { pokemon(where: { id: { _eq: 373 } }) { id name height weight pokemontypes { type { name } } pokemonsprites { sprites } } }";

const SNORLAX_QUERY =
  "query GetSnorlax { pokemon(where: { id: { _eq: 143 } }) { id name height weight pokemontypes { type { name } } pokemonsprites { sprites } } }";

// ---------------------------------------------------------------------------
// GraphQL Response Type
// ---------------------------------------------------------------------------

interface GraphQLResponse {
  data: { pokemon: GraphQLPokemon[] };
}

// ---------------------------------------------------------------------------
// REST Cards
// ---------------------------------------------------------------------------

const CharizardCard = () => {
  const { data, error, isLoading, refetch } = useTanStackQuery<RestPokemonResponse>({
    queryFn: () => fetchPokemonJson("https://pokeapi.co/api/v2/pokemon/6"),
    queryKey: ["pokemon", "charizard"],
  });

  const handleRefetch = useCallback(() => {
    void refetch();
  }, [refetch]);

  return (
    <PokemonCard
      badge={REST_BADGE}
      data={data ? mapRestPokemon(data) : null}
      error={error?.message ?? null}
      library="@tanstack/query"
      loading={isLoading}
      method="GET"
      onRefetch={handleRefetch}
    />
  );
};

const GengarCard = () => {
  const { data, error, isLoading, refetch } = useTanStackQuery<RestPokemonResponse>({
    queryFn: () => fetchPokemonJson("https://pokeapi.co/api/v2/pokemon/94"),
    queryKey: ["pokemon", "gengar"],
  });

  const handleRefetch = useCallback(() => {
    void refetch();
  }, [refetch]);

  return (
    <PokemonCard
      badge={REST_BADGE}
      data={data ? mapRestPokemon(data) : null}
      error={error?.message ?? null}
      library="@tanstack/query"
      loading={isLoading}
      method="GET"
      onRefetch={handleRefetch}
    />
  );
};

const TyranitarCard = () => {
  const { data, error, isLoading, refetch } = useTanStackQuery<RestPokemonResponse>({
    queryFn: () => fetchPokemonJson("https://pokeapi.co/api/v2/pokemon/248"),
    queryKey: ["pokemon", "tyranitar"],
  });

  const handleRefetch = useCallback(() => {
    void refetch();
  }, [refetch]);

  return (
    <PokemonCard
      badge={REST_BADGE}
      data={data ? mapRestPokemon(data) : null}
      error={error?.message ?? null}
      library="@tanstack/query"
      loading={isLoading}
      method="GET"
      onRefetch={handleRefetch}
    />
  );
};

// ---------------------------------------------------------------------------
// GraphQL Cards
// ---------------------------------------------------------------------------

const PanchamCard = () => {
  const { data, error, isLoading, refetch } = useTanStackQuery<GraphQLResponse>({
    queryFn: async () => {
      const res = await playgroundFetch("https://graphql.pokeapi.co/v1beta2", {
        body: JSON.stringify({
          operationName: "GetPancham",
          query: PANCHAM_QUERY,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      return res.json() as Promise<GraphQLResponse>;
    },
    queryKey: ["pokemon", "pancham"],
  });

  const handleRefetch = useCallback(() => {
    void refetch();
  }, [refetch]);

  return (
    <PokemonCard
      badge={GRAPHQL_BADGE}
      data={mapGraphQLPokemon(data?.data?.pokemon?.[0])}
      error={error?.message ?? null}
      library="@tanstack/query"
      loading={isLoading}
      method="QUERY"
      onRefetch={handleRefetch}
    />
  );
};

const SalamenceCard = () => {
  const { data, error, isLoading, refetch } = useTanStackQuery<GraphQLResponse>({
    queryFn: async () => {
      const res = await playgroundFetch("https://graphql.pokeapi.co/v1beta2", {
        body: JSON.stringify({
          operationName: "GetSalamence",
          query: SALAMENCE_QUERY,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      return res.json() as Promise<GraphQLResponse>;
    },
    queryKey: ["pokemon", "salamence"],
  });

  const handleRefetch = useCallback(() => {
    void refetch();
  }, [refetch]);

  return (
    <PokemonCard
      badge={GRAPHQL_BADGE}
      data={mapGraphQLPokemon(data?.data?.pokemon?.[0])}
      error={error?.message ?? null}
      library="@tanstack/query"
      loading={isLoading}
      method="QUERY"
      onRefetch={handleRefetch}
    />
  );
};

const SnorlaxCard = () => {
  const { data, error, isLoading, refetch } = useTanStackQuery<GraphQLResponse>({
    queryFn: async () => {
      const res = await playgroundFetch("https://graphql.pokeapi.co/v1beta2", {
        body: JSON.stringify({
          operationName: "GetSnorlax",
          query: SNORLAX_QUERY,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      return res.json() as Promise<GraphQLResponse>;
    },
    queryKey: ["pokemon", "snorlax"],
  });

  const handleRefetch = useCallback(() => {
    void refetch();
  }, [refetch]);

  return (
    <PokemonCard
      badge={GRAPHQL_BADGE}
      data={mapGraphQLPokemon(data?.data?.pokemon?.[0])}
      error={error?.message ?? null}
      library="@tanstack/query"
      loading={isLoading}
      method="QUERY"
      onRefetch={handleRefetch}
    />
  );
};

// ---------------------------------------------------------------------------
// Code Snippet
// ---------------------------------------------------------------------------

/** MSW 3 moved `graphql` to `msw/graphql`. MSW 2 exports it from the package root. */
const queryCode = (
  major: PlaygroundMajor
) => `// 1. Register REST handlers — method + path auto-derived from handler
import { registerRestMocks } from "@mugenlabs/msw-devtools";
import { http, HttpResponse } from "msw";

registerRestMocks(
  { handler: http.get("https://pokeapi.co/api/v2/pokemon/6", () => HttpResponse.json({ ... })) },
  { handler: http.get("https://pokeapi.co/api/v2/pokemon/94", () => HttpResponse.json({ ... })) },
);

// 2. Register GraphQL handlers — operationName auto-derived from handler
import { registerGraphqlMocks } from "@mugenlabs/msw-devtools";
import { graphql } from "${major === "2" ? "msw" : "msw/graphql"}";

const api = graphql.link("https://graphql.pokeapi.co/v1beta2");

registerGraphqlMocks(
  { handler: api.query("GetPancham", () => HttpResponse.json({ data: { ... } })) },
  { handler: api.query("GetSnorlax", () => HttpResponse.json({ data: { ... } })) },
);

// 3. Fetch with useQuery — works for both REST and GraphQL
import { useQuery } from "@tanstack/react-query";

// REST
const { data } = useQuery({
  queryKey: ["pokemon", "charizard"],
  queryFn: () => fetch("https://pokeapi.co/api/v2/pokemon/6").then(r => r.json()),
});

// GraphQL
const { data } = useQuery({
  queryKey: ["pokemon", "pancham"],
  queryFn: () => fetch("https://graphql.pokeapi.co/v1beta2", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "query GetPancham { ... }" }),
  }).then(r => r.json()),
});

// 4. Adapter — auto-invalidates queries when mocks change
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createTanStackQueryAdapter } from "@mugenlabs/msw-devtools/adapters/tanstack-query";
registerAdapter(createTanStackQueryAdapter(queryClient));`;

const QueryCode = () => {
  const { major } = usePlaygroundConfig();
  return <CodeBlock lang="typescript">{queryCode(major)}</CodeBlock>;
};

// ---------------------------------------------------------------------------
// Page Component
// ---------------------------------------------------------------------------

export const QueryPage = () => (
  <div className="flex flex-col gap-8">
    <div className="group border-border-primary bg-card-bg/30 rounded-2xl border p-6">
      <div className="flex items-center gap-4">
        <img
          alt="Master Ball"
          className="pokeball-img shrink-0"
          height={64}
          src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/master-ball.png"
          style={{ imageRendering: "pixelated" }}
          width={64}
        />
        <div>
          <h2 className="text-text-primary m-0 text-xl font-bold">
            <a
              className="text-text-primary hover:text-accent-blue no-underline transition-colors duration-150"
              href="https://tanstack.com/query"
              rel="noopener noreferrer"
              target="_blank"
            >
              TanStack Query
            </a>
          </h2>
          <p className="text-text-dimmed m-0 mt-1 text-sm">
            The adapter listens for mock changes and automatically invalidates matching TanStack
            Query cache entries, triggering re-fetches without a full page reload.
          </p>
        </div>
      </div>

      <div className={playgroundCardsGrid}>
        <CharizardCard />
        <GengarCard />
        <TyranitarCard />
        <PanchamCard />
        <SalamenceCard />
        <SnorlaxCard />
      </div>
    </div>

    <QueryCode />
  </div>
);
