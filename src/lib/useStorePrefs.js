import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// Fast butikkvalg per land, lagret på brukeren og brukt i hele appen.
export default function useStorePrefs() {
  const [prefs, setPrefs] = useState({ no: null, se: null });
  const [stores, setStores] = useState({ no: [], se: [] });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await base44.auth.me();
        if (!cancelled) setPrefs({ no: me.preferred_store_no || null, se: me.preferred_store_se || null });
      } catch {
        // ikke innlogget – behold tomme valg
      }
      const all = (await base44.entities.Stores.list({ limit: 500 })).items || [];
      if (!cancelled) {
        setStores({
          no: all.filter((s) => s.country === "NO"),
          se: all.filter((s) => s.country === "SE"),
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setStore = async (country, storeId) => {
    const key = country === "NO" ? "no" : "se";
    const next = { ...prefs, [key]: storeId || null };
    setPrefs(next);
    try {
      await base44.auth.updateMe(
        country === "NO" ? { preferred_store_no: storeId || null } : { preferred_store_se: storeId || null }
      );
    } catch {
      // valget beholdes lokalt selv om lagring feiler
    }
  };

  return { prefs, stores, setStore };
}