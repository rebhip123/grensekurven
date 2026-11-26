import MmeSourceRow from "./MmeSourceRow";

export default function MmeSourceTarget({ target }) {
  return (
    <div className="min-w-0 rounded-xl border border-border p-3">
      <h3 className="text-base font-bold">{target.name}</h3>
      {target.state === "error" ? <p className="mt-2 text-sm text-destructive">Kildesøket feilet. Treffene kunne ikke kontrolleres.</p> :
        target.state === "empty" ? <p className="mt-2 text-sm text-muted-foreground">Ingen navnetreff i det returnerte demoutvalget.</p> :
          <p className="mt-1 text-sm text-muted-foreground">{target.rows.length} kildespor – ikke godkjente sammenligninger.</p>}
      {target.truncated && <p className="mt-2 text-sm text-muted-foreground">Kildesvaret var avkortet. Ikke alle returnerte rader er vurdert.</p>}
      {target.rows.map((row, index) => <MmeSourceRow key={index} row={row} />)}
    </div>
  );
}
