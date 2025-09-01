import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // optional sensible defaults
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  },
});
