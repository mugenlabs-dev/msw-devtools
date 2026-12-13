import { useMockRefetch } from "@mugenlabs/msw-devtools";
import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { CodeBlock } from "../docs/components/code-block";
import { playgroundCardsGrid } from "../lib/utils";
import { registerPlaygroundMocks } from "../mocks/register-playground-mocks";
import type { PokemonData } from "../pokemon-card";
import { mapRestPokemon, PokemonCard, REST_BADGE } from "../pokemon-card";
import { useRestPokemon } from "../use-rest-pokemon";

const [mimikyuOp, umbreonOp, espeonOp, sylveonOp, mewtwoOp, dragoniteOp] =
  registerPlaygroundMocks();

const axiosNoStore = axios.create({
  adapter: "fetch",
  fetchOptions: { cache: "no-store" },
});

// ---------------------------------------------------------------------------
// Pokeball
// ---------------------------------------------------------------------------

const POKEBALL_URL =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/premier-ball.png";

// ---------------------------------------------------------------------------
// Fetch Cards (using useRestPokemon hook)
// ---------------------------------------------------------------------------

const MimikyuCard = () => {
  // Handle-based (recommended): pass the typed handle returned from registration.
  const { data, error, loading, refetch } = useRestPokemon(
    "https://pokeapi.co/api/v2/pokemon/778",
    mimikyuOp
  );

  return (
    <PokemonCard
      badge={REST_BADGE}
      data={data}
      error={error}
      library="fetch"
      loading={loading}
      method="GET"
      onRefetch={refetch}
    />
  );
};

const UmbreonCard = () => {
  const { data, error, loading, refetch } = useRestPokemon(
    "https://pokeapi.co/api/v2/pokemon/197",
    umbreonOp
  );

  return (
    <PokemonCard
      badge={REST_BADGE}
      data={data}
      error={error}
      library="fetch"
      loading={loading}
      method="GET"
      onRefetch={refetch}
    />
  );
};

const EspeonCard = () => {
  // String-based (still supported): the raw operation name also works.
  const { data, error, loading, refetch } = useRestPokemon(
    "https://pokeapi.co/api/v2/pokemon/196",
    espeonOp.operationName
  );

  return (
    <PokemonCard
      badge={REST_BADGE}
      data={data}
      error={error}
      library="fetch"
      loading={loading}
      method="GET"
      onRefetch={refetch}
    />
  );
};

// ---------------------------------------------------------------------------
// Axios Cards
// ---------------------------------------------------------------------------

const SylveonCard = () => {
  const [data, setData] = useState<PokemonData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setData(null);
    setLoading(true);
    setError(null);
    try {
      const res = await axiosNoStore.get("https://pokeapi.co/api/v2/pokemon/700");
      setData(mapRestPokemon(res.data));
      setLoading(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      setData(null);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useMockRefetch(sylveonOp, () => {
    void fetchData();
  });

  return (
    <PokemonCard
      badge={REST_BADGE}
      data={data}
      error={error}
      library="axios"
      loading={loading}
      method="GET"
      onRefetch={() => {
        void fetchData();
      }}
    />
  );
};

const MewtwoCard = () => {
  const [data, setData] = useState<PokemonData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setData(null);
    setLoading(true);
    setError(null);
    try {
      const res = await axiosNoStore.get("https://pokeapi.co/api/v2/pokemon/150");
      setData(mapRestPokemon(res.data));
      setLoading(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      setData(null);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useMockRefetch(mewtwoOp, () => {
    void fetchData();
  });

  return (
    <PokemonCard
      badge={REST_BADGE}
      data={data}
      error={error}
      library="axios"
      loading={loading}
      method="GET"
      onRefetch={() => {
        void fetchData();
      }}
    />
  );
};

const DragoniteCard = () => {
  const [data, setData] = useState<PokemonData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setData(null);
    setLoading(true);
    setError(null);
    try {
      const res = await axiosNoStore.get("https://pokeapi.co/api/v2/pokemon/149");
      setData(mapRestPokemon(res.data));
      setLoading(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      setData(null);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useMockRefetch(dragoniteOp, () => {
    void fetchData();
  });

  return (
    <PokemonCard
      badge={REST_BADGE}
      data={data}
      error={error}
      library="axios"
      loading={loading}
      method="GET"
      onRefetch={() => {
        void fetchData();
      }}
    />
  );
};

// ---------------------------------------------------------------------------
// A request with no mock
// ---------------------------------------------------------------------------

const UNMOCKED_URL = "https://pokeapi.co/api/v2/pokemon/25";

/**
 * The name a mock made in the panel gets: the method and the path. Listening
 * for it refetches as soon as the request is mocked, edited or deleted there.
 */
const UNMOCKED_OPERATION = "GET /api/v2/pokemon/25";

const answerText = (name: string | undefined, error: string | null, loading: boolean): string => {
  if (loading) {
    return "waiting…";
  }
  return error ?? name ?? "no answer";
};

const UnmockedRequest = () => {
  const { data, error, loading, refetch } = useRestPokemon(UNMOCKED_URL, UNMOCKED_OPERATION);

  return (
    <div
      className="border-border-primary bg-card-bg/30 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-dashed p-6"
      data-testid="unmocked-example"
    >
      <div className="min-w-0 flex-1 basis-80">
        <p className="text-text-primary m-0 text-base font-semibold">A request with no mock</p>
        <p className="text-text-muted m-0 mt-1 text-sm">
          Nothing is registered for{" "}
          <code className="text-text-primary font-mono text-xs">GET /api/v2/pokemon/25</code>, so it
          goes to the real API. Find it in the panel&apos;s <strong>Unmocked</strong> tab and press{" "}
          <strong>Mock this request</strong>: it becomes a mock you can edit, with no code.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-text-muted text-sm">
          Answer:{" "}
          <strong className="text-text-primary font-mono" data-testid="unmocked-example-answer">
            {answerText(data?.name, error, loading)}
          </strong>
        </span>
        <button
          className="border-border-primary text-text-muted hover:text-text-primary cursor-pointer rounded-md border bg-transparent px-3 py-1.5 text-xs transition-colors duration-150"
          onClick={refetch}
          type="button"
        >
          Send again
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Code Snippet
// ---------------------------------------------------------------------------

const FETCH_CODE = `// REST fetching with fetch and axios
import axios from "axios";
import { z } from "zod";
import { registerRestMocks, useMockRefetch } from "@mugenlabs/msw-devtools";

// Optional: a schema for the JSON body (zod, valibot, arktype, ...).
// The panel's JSON editor lists where an edited body no longer matches it.
const Pokemon = z.object({ id: z.number(), name: z.string() });

// Registration returns type-safe operation handles
const [mimikyu] = registerRestMocks({
  handler: getMimikyuHandler,
  operationName: "GET Mimikyu",
  schema: Pokemon,
});

// fetch example
const res = await fetch("https://pokeapi.co/api/v2/pokemon/778");
const data = await res.json();

// axios example
const { data } = await axios.get("https://pokeapi.co/api/v2/pokemon/700");

// Pass the handle — no hard-coded strings, typos are caught at build time.
// Raw strings still work: useMockRefetch("GET Mimikyu", ...)
useMockRefetch(mimikyu, () => { void fetchData(); });`;

// ---------------------------------------------------------------------------
// Page Component
// ---------------------------------------------------------------------------

export const FetchPage = () => (
  <div className="flex flex-col gap-6">
    <div className="group border-border-primary bg-card-bg/30 rounded-2xl border p-6">
      <div className="flex items-center gap-4">
        <img
          alt="Premier Ball"
          className="pokeball-img shrink-0"
          height={64}
          src={POKEBALL_URL}
          style={{ imageRendering: "pixelated" }}
          width={64}
        />
        <div>
          <h2 className="text-text-primary m-0 text-xl font-bold">
            <a
              className="text-text-primary hover:text-accent-blue no-underline transition-colors duration-150"
              href="https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API"
              rel="noopener noreferrer"
              target="_blank"
            >
              Fetch
            </a>
            {" + "}
            <a
              className="text-text-primary hover:text-accent-blue no-underline transition-colors duration-150"
              href="https://axios-http.com"
              rel="noopener noreferrer"
              target="_blank"
            >
              Axios
            </a>
          </h2>
          <p className="text-text-muted m-0 mt-1 text-sm">
            The Axios adapter intercepts instance responses and re-triggers requests when mock state
            changes. Fetch calls use a custom refetch hook that subscribes to the devtool store.
          </p>
        </div>
      </div>

      <div className={playgroundCardsGrid}>
        <MimikyuCard />
        <UmbreonCard />
        <EspeonCard />
        <SylveonCard />
        <MewtwoCard />
        <DragoniteCard />
      </div>
    </div>

    <UnmockedRequest />

    <CodeBlock lang="tsx">{FETCH_CODE}</CodeBlock>
  </div>
);
