import { useEffect, useState } from "react";

// Gir et nytt tall når fanen blir aktiv igjen. Prisvaktene leser klokken ved
// rendring, så et tilbud som er utløpt mens fanen lå i bakgrunnen revurderes
// lokalt – uten nye importkall eller nettverkskall.
export function useTabActiveTick() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const bump = () => {
      if (document.visibilityState === "visible") setTick((value) => value + 1);
    };
    document.addEventListener("visibilitychange", bump);
    window.addEventListener("focus", bump);
    return () => {
      document.removeEventListener("visibilitychange", bump);
      window.removeEventListener("focus", bump);
    };
  }, []);

  return tick;
}