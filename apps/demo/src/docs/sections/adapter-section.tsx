import { Info, Plug } from "lucide-react";
import { Accordion } from "../components/accordion";
import { CodeBlock } from "../components/code-block";
import { SectionTitle } from "../components/section-title";
import { inlineCode, prose } from "../styles";

export const AdapterSection = () => (
  <section className="mb-12">
    <SectionTitle id="adapters">
      <Plug size={20} />
      Adapter Setup
    </SectionTitle>
    <p className={prose}>
      Each adapter hooks into a specific library&apos;s cache invalidation mechanism. You only need
      to register the adapters for the libraries you actually use. Panel edits dispatch a{" "}
      <code className={inlineCode}>CustomEvent</code> with a{" "}
      <code className={inlineCode}>MockChangeType</code> — including{" "}
      <code className={inlineCode}>status-override</code> and{" "}
      <code className={inlineCode}>headers-override</code> so clients refetch the overridden
      response. All on / All off send one event whose{" "}
      <code className={inlineCode}>operationName</code> is{" "}
      <code className={inlineCode}>ALL_OPERATIONS</code> (<code className={inlineCode}>*</code>). A
      change made in another tab dispatches the same event in this one: with the name of the mock
      when one changed, and once with <code className={inlineCode}>ALL_OPERATIONS</code> when
      several did. Built-in cache adapters ignore the name and refetch everything; custom adapters
      that compare <code className={inlineCode}>operationName</code> with{" "}
      <code className={inlineCode}>===</code> miss those bulk events — use{" "}
      <code className={inlineCode}>affectsOperation(event, name)</code> instead.
    </p>

    {/* TanStack Query */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">TanStack Query</h3>
    <p className={prose}>
      Resets all queries via <code className={inlineCode}>queryClient.resetQueries()</code> when
      mock config changes. Reset drops the cached payload, then refetches queries with active
      subscriptions (components currently mounted and observing them).
    </p>
    <div className="!mb-0">
      <CodeBlock lang="typescript">
        {`import { QueryClient } from "@tanstack/react-query";
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createTanStackQueryAdapter } from "@mugenlabs/msw-devtools/adapters/tanstack-query";

const queryClient = new QueryClient();
registerAdapter(createTanStackQueryAdapter(queryClient));`}
      </CodeBlock>
    </div>
    <Accordion title="How it works">
      <p className={`${prose} !m-0`}>
        When you toggle a mock, switch variants, or edit status/headers/JSON in the devtools, a{" "}
        <code className={inlineCode}>CustomEvent</code> is dispatched on the window. All on / All
        off also fire once with <code className={inlineCode}>operationName</code>{" "}
        <code className={inlineCode}>*</code>. The TanStack Query adapter ignores the operation name
        and calls <code className={inlineCode}>queryClient.resetQueries()</code>, which removes
        cached data and refetches queries that have active subscriptions. Inactive queries are
        cleared too, and they fetch again when a component subscribes. Infinite queries go back to
        their first page. The previous payload is not left on screen while that request runs.
      </p>
    </Accordion>
    <div className="mb-6" />

    {/* URQL */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">URQL</h3>
    <p className={prose}>
      Uses a custom exchange that re-executes active queries. Add{" "}
      <code className={inlineCode}>mockRefetchExchange</code> to your URQL client&apos;s exchange
      pipeline:
    </p>
    <div className="!mb-0">
      <CodeBlock lang="typescript">
        {`import { createClient, cacheExchange, fetchExchange } from "@urql/core";
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createUrqlAdapter, mockRefetchExchange } from "@mugenlabs/msw-devtools/adapters/urql";

registerAdapter(createUrqlAdapter());

const client = createClient({
  url: "/graphql",
  exchanges: [cacheExchange, mockRefetchExchange, fetchExchange],
});`}
      </CodeBlock>
    </div>
    <Accordion title="How it works">
      <p className={`${prose} !m-0`}>
        URQL works differently from other adapters. The adapter itself is a no-op registration
        marker &mdash; the actual refetch logic lives in the{" "}
        <code className={inlineCode}>mockRefetchExchange</code>, a custom URQL exchange that you add
        to your client&apos;s exchange pipeline. The exchange tracks all active operations and
        listens for mock update events on the window. When a mock changes, it uses{" "}
        <code className={inlineCode}>affectsOperation</code> so both per-operation events and bulk{" "}
        <code className={inlineCode}>*</code> (All on / All off) match, then re-executes those
        queries with a <code className={inlineCode}>&quot;network-only&quot;</code> request policy,
        bypassing the cache and fetching fresh data from MSW.
      </p>
    </Accordion>
    <div className="mb-6" />

    {/* Apollo */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">Apollo Client</h3>
    <p className={prose}>
      Calls <code className={inlineCode}>apolloClient.resetStore()</code> to clear the normalized
      cache and re-run active queries.
    </p>
    <div className="!mb-0">
      <CodeBlock lang="typescript">
        {`import { ApolloClient, InMemoryCache } from "@apollo/client";
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createApolloAdapter } from "@mugenlabs/msw-devtools/adapters/apollo";

const apolloClient = new ApolloClient({ uri: "/graphql", cache: new InMemoryCache() });
registerAdapter(createApolloAdapter(apolloClient));`}
      </CodeBlock>
    </div>
    <Accordion title="How it works">
      <p className={`${prose} !m-0`}>
        The Apollo adapter listens for mock update events and calls{" "}
        <code className={inlineCode}>apolloClient.resetStore()</code>. That clears the normalized
        cache, then refetches every query with an active observer. A refetch that leaves the cache
        in place would keep painting the previous payload.{" "}
        <code className={inlineCode}>resetStore</code> also clears local-only fields, runs{" "}
        <code className={inlineCode}>onResetStore</code> callbacks and rejects queries that are
        still in flight.
      </p>
    </Accordion>
    <div className="mb-6" />

    {/* RTK Query */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">RTK Query</h3>
    <p className={prose}>
      Resets the API state via <code className={inlineCode}>api.util.resetApiState()</code> when
      mock config changes. Only endpoints with active subscriptions (i.e., components currently
      mounted and using the generated hooks) are refetched.
    </p>
    <div className="!mb-0">
      <CodeBlock lang="typescript">
        {`import { configureStore } from "@reduxjs/toolkit";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createRtkQueryAdapter } from "@mugenlabs/msw-devtools/adapters/rtk-query";

const pokemonApi = createApi({
  baseQuery: fetchBaseQuery(),
  endpoints: (builder) => ({
    getPokemon: builder.query({ query: (id) => \`/api/pokemon/\${id}\` }),
  }),
});

const store = configureStore({
  reducer: { [pokemonApi.reducerPath]: pokemonApi.reducer },
  middleware: (gDM) => gDM().concat(pokemonApi.middleware),
});

// Pass the store and the RTK Query API instance
registerAdapter(createRtkQueryAdapter(store, pokemonApi));`}
      </CodeBlock>
    </div>
    <Accordion title="How it works">
      <p className={`${prose} !m-0`}>
        The RTK Query adapter listens for mock update events and dispatches{" "}
        <code className={inlineCode}>api.util.resetApiState()</code>, which clears all cached data
        and resets every endpoint to its uninitialized state. RTK Query then automatically refetches
        only endpoints that have active subscriptions &mdash; that is, endpoints being used by at
        least one mounted component via the generated hooks (e.g.,{" "}
        <code className={inlineCode}>useGetPokemonQuery</code>). Endpoints without active
        subscriptions are simply cleared and will fetch fresh data when a component subscribes to
        them again. This ensures every visible piece of data reflects the latest mock configuration
        without triggering unnecessary network requests.
      </p>
    </Accordion>
    <div className="mb-6" />

    {/* SWR */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">SWR</h3>
    <p className={prose}>
      Calls the global <code className={inlineCode}>mutate()</code> to clear every SWR key, then
      revalidate.
    </p>
    <div className="!mb-0">
      <CodeBlock lang="tsx">
        {`import { useEffect } from "react";
import { useSWRConfig } from "swr";
import { registerAdapter } from "@mugenlabs/msw-devtools";
import { createSwrAdapter } from "@mugenlabs/msw-devtools/adapters/swr";

function SetupAdapter() {
  const { mutate } = useSWRConfig();

  useEffect(() => {
    const unregister = registerAdapter(createSwrAdapter(mutate));
    return unregister;
  }, [mutate]);

  return null;
}`}
      </CodeBlock>
    </div>
    <Accordion title="How it works">
      <p className={`${prose} !m-0`}>
        The SWR adapter calls <code className={inlineCode}>mutate()</code> with a matcher for every
        key, <code className={inlineCode}>undefined</code> as the next value, and{" "}
        <code className={inlineCode}>revalidate: true</code>. The undefined value clears each entry
        before SWR requests again, so the previous payload is not kept on screen. Keys you use for
        local state are cleared too. Because <code className={inlineCode}>mutate</code> is scoped to
        the provider, register the adapter inside a component that can call{" "}
        <code className={inlineCode}>useSWRConfig()</code>.
      </p>
    </Accordion>
    <div className="mb-6" />

    {/* Axios / fetch */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">
      Axios &amp; plain fetch
    </h3>
    <div className="border-accent-blue/20 bg-accent-blue/5 mt-4 mb-4 flex gap-3 rounded-lg border px-4 py-3">
      <Info className="text-accent-blue mt-0.5 shrink-0" size={16} />
      <p className="text-text-secondary m-0 text-[13px] leading-relaxed">
        <strong>Consider using a server-state library instead.</strong> Libraries like TanStack
        Query, RTK Query, SWR, or Apollo provide built-in caching, deduplication, and automatic
        refetching — making the integration with MSW DevTools seamless and zero-config. The
        Axios/fetch adapter requires manual <code className={inlineCode}>useMockRefetch</code>{" "}
        wiring in every component, which adds boilerplate and is harder to maintain.
      </p>
    </div>
    <p className={prose}>
      Axios and <code className={inlineCode}>fetch()</code> have no query cache. Register the Axios
      adapter as a marker, then use the <code className={inlineCode}>useMockRefetch</code> hook in
      your components to re-run requests when mock config changes:
    </p>
    <div className="!mb-0">
      <CodeBlock lang="tsx">
        {`import { registerAdapter, registerRestMocks, useMockRefetch } from "@mugenlabs/msw-devtools";
import { createAxiosAdapter } from "@mugenlabs/msw-devtools/adapters/axios";

registerAdapter(createAxiosAdapter());

// Registration returns type-safe operation handles
const [users] = registerRestMocks({ handler: usersHandler });

// In your component:
function UserCard() {
  const { data, refetch } = useMyFetch("/api/users/1");
  useMockRefetch(users, refetch); // typo-proof; raw strings still work too

  return <div>{data?.name}</div>;
}`}
      </CodeBlock>
    </div>
    <Accordion title="How it works">
      <p className={`${prose} !m-0`}>
        Unlike the other libraries, Axios and <code className={inlineCode}>fetch()</code> don&apos;t
        have a built-in query cache or automatic refetch mechanism. The adapter itself is a no-op
        marker that registers the library with the devtools. To get live updates, you use the{" "}
        <code className={inlineCode}>useMockRefetch</code> hook in your components. This hook
        listens for mock update events matching a specific operation name (including bulk{" "}
        <code className={inlineCode}>*</code> All on / All off via{" "}
        <code className={inlineCode}>affectsOperation</code>) and calls your refetch callback when
        the mock changes. Clear the data you render at the start of that callback, then request.
        Otherwise the mocked payload stays up while the request runs, and after it fails.
      </p>
    </Accordion>
    <div className="mb-6" />

    {/* Custom adapter */}
    <h3 className="text-text-primary mx-0 mt-6 mb-3 text-base font-semibold">Your own adapter</h3>
    <p className={prose}>
      An adapter is an object of type <code className={inlineCode}>MswDevToolAdapter</code>. Write
      one when your client has no adapter here. <code className={inlineCode}>id</code> names it, and
      registering a second adapter with the same <code className={inlineCode}>id</code> replaces the
      first. <code className={inlineCode}>onMockUpdate</code> runs after each change to a mock.{" "}
      <code className={inlineCode}>setup</code> is optional: it runs once when the adapter is
      registered, and a function it returns runs when the adapter is unregistered.
    </p>
    <div className="!mb-0">
      <CodeBlock lang="typescript">
        {`import { registerAdapter, type MswDevToolAdapter } from "@mugenlabs/msw-devtools";

const myAdapter: MswDevToolAdapter = {
  id: "my-client",
  onMockUpdate: (operationName, changeType) => {
    myClient.refetchAll();
  },
};

const unregister = registerAdapter(myAdapter);`}
      </CodeBlock>
    </div>
  </section>
);
