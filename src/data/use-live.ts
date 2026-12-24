import { liveQuery } from "dexie";
import { useEffect, useState, type DependencyList } from "react";

export interface LiveState<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
}

/**
 * Subscribes to a Dexie query and re-renders when the underlying data changes.
 * The query only runs inside an effect, so it never executes during server rendering.
 */
export function useLive<T>(query: () => Promise<T>, deps: DependencyList = []): LiveState<T> {
  const [state, setState] = useState<LiveState<T>>({ data: undefined, error: null, loading: true });
  useEffect(() => {
    const subscription = liveQuery(query).subscribe({
      next: (data) => setState({ data, error: null, loading: false }),
      error: (err: unknown) =>
        setState({
          data: undefined,
          error: err instanceof Error ? err : new Error(String(err)),
          loading: false,
        }),
    });
    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}