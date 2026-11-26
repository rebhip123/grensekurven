import MmeSourceTarget from "./MmeSourceTarget";

export default function MmeSourceResult({ result }) {
  return (
    <div className="mt-4 space-y-4">
      <div role="status" className="space-y-2 rounded-xl bg-muted p-3 text-sm leading-relaxed">
        <p className="font-semibold">{result.foundCount} av 4 mål har navnetreff i kildesvaret.</p>
        <p>Kontroll kjørt {result.checkedLabel} (Oslo). Kildens egne prisdatoer vises nedenfor.</p>
        {result.errorCount > 0 && <p>{result.errorCount} mål kunne ikke kontrolleres fordi kildesøket feilet.</p>}
        <p>Begrenset demoutvalg. Manglende treff sier ikke at varen mangler i Sverige.</p>
        <p>Norske referanser og forskjeller mellom norske og svenske varianter må vurderes separat.
          Ingen varepar er godkjent, og ingen besparelse er beregnet.</p>
        <p>Butikksted er ikke kontrollert. Kildesporene er ikke dokumenterte lokale grensebutikkpriser.</p>
      </div>
      {result.targets.map((target) => <MmeSourceTarget key={target.key} target={target} />)}
    </div>
  );
}
