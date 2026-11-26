import { useRef, useState } from "react";
import { buildMmeSourceView, mmeSourceError } from "@/lib/mmeSourceView";
import MmeSourceResult from "./MmeSourceResult";

export default function MmeSourcePanel({ loadPreview }) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const check = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setResult(null);
    setError("");
    try {
      const response = await loadPreview();
      setResult(buildMmeSourceView(response.data));
    } catch (e) {
      setError(mmeSourceError(e));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-4 text-card-foreground" aria-labelledby="mme-source-title" aria-busy={busy}>
      <h2 id="mme-source-title" className="text-base font-bold">HiPP og NAN – kildekontroll</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Leser de avgrensede svenske søkene for HiPP Combiotik 1/2 og NAN PRO 1/2 pulver.
        Ingen varer, priser eller koblinger lagres.
      </p>
      <button type="button" onClick={check} disabled={busy}
        className="mt-3 min-h-[44px] rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50">
        {busy ? "Kontrollerer kilden …" : "Kontroller HiPP og NAN"}
      </button>
      {busy && <p role="status" className="mt-2 text-sm text-muted-foreground">Leser kildesvaret …</p>}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {result && <MmeSourceResult result={result} />}
    </section>
  );
}
