import { useEffect, useRef, useState } from "react";

// Loads async data once per dependency signature. The signature guard keeps a
// loader from firing again for the same inputs, even if the effect re-runs.
export function useAsync(loader, deps = [], options = {}) {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState({
    data: options.initial ?? null,
    loading: true,
    error: null,
  });
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const signatureRef = useRef(null);
  const requestRef = useRef(0);

  const signature = `${JSON.stringify(deps)}|${tick}`;

  useEffect(() => {
    if (signatureRef.current === signature) return;
    signatureRef.current = signature;
    const request = requestRef.current + 1;
    requestRef.current = request;

    // Reset data on signature change: callers reuse this component across param
    // changes (surah -> next surah), and stale data would render the previous
    // page under the new URL, with actions bound to the wrong record.
    setState({ data: options.initial ?? null, loading: true, error: null });

    Promise.resolve()
      .then(() => loaderRef.current())
      .then((data) => {
        if (requestRef.current === request) setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (requestRef.current === request) setState({ data: null, loading: false, error });
      });
  }, [signature]);

  return { ...state, reload: () => setTick((value) => value + 1) };
}