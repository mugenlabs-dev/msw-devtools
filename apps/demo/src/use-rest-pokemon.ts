import type { OperationHandle } from "@mugenlabs/msw-devtools";
import { useMockRefetch } from "@mugenlabs/msw-devtools";
import { useCallback, useEffect, useRef, useState } from "react";
import { playgroundFetch } from "./playground-fetch";
import type { PokemonData } from "./pokemon-card";
import { mapRestPokemon } from "./pokemon-card";

// --- REST Pokemon Response Type ---

export interface RestPokemonResponse {
  name: string;
  sprites?: { front_default?: string; front_shiny?: string };
  types?: { type: { name: string } }[];
}

// --- REST Fetcher ---

export const fetchPokemonJson = async (url: string): Promise<RestPokemonResponse> => {
  const res = await playgroundFetch(url);
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<RestPokemonResponse>;
};

// --- Hook ---

/** `fetchJson` must be the same function on every render: a new one sends the request again. */
export const useRestPokemon = (
  url: string,
  operation: OperationHandle | string,
  fetchJson: (url: string) => Promise<RestPokemonResponse> = fetchPokemonJson
) => {
  const [data, setData] = useState<PokemonData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  /** The number of the last request sent: an answer to an earlier one comes too late to show. */
  const lastRequest = useRef(0);

  const fetchData = useCallback(async () => {
    lastRequest.current += 1;
    const request = lastRequest.current;
    setData(null);
    setLoading(true);
    setError(null);
    try {
      const json = await fetchJson(url);
      if (request === lastRequest.current) {
        setData(mapRestPokemon(json));
        setLoading(false);
      }
    } catch (caughtError: unknown) {
      if (request === lastRequest.current) {
        setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
        setData(null);
        setLoading(false);
      }
    }
  }, [fetchJson, url]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useMockRefetch(operation, () => {
    void fetchData();
  });

  return {
    data,
    error,
    loading,
    refetch: () => {
      void fetchData();
    },
  };
};
