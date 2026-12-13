import {
  defaultShouldDehydrateQuery,
  environmentManager,
  QueryClient,
} from "@tanstack/react-query";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Data is considered fresh for 1 minute
        staleTime: 60 * 1000,
        // Inactive cache is retained for 5 minutes on the client.
        // Keep Infinity on the server to prevent Node.js AsyncLocalStorage memory leaks.
        gcTime: environmentManager.isServer() ? Infinity : 5 * 60 * 1000,
        // Critical for video player websites: prevents sudden refetches during playback
        refetchOnWindowFocus: false,
        retry: 1,
      },
      dehydrate: {
        // Include pending queries in dehydration for seamless streaming with Suspense
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) ||
          query.state.status === "pending",
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;

export function getQueryClient() {
  if (environmentManager.isServer()) {
    // Server: always make a new query client per request to avoid data bleeding between users
    return makeQueryClient();
  } else {
    // Browser: make a new query client if we don't already have one
    // This is crucial to ensure we don't recreate the client if React suspends during initial render
    if (!browserQueryClient) {
      browserQueryClient = makeQueryClient();
    }
    return browserQueryClient;
  }
}

