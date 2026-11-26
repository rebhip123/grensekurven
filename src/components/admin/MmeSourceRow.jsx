export default function MmeSourceRow({ row }) {
  return (
    <article className="mt-3 min-w-0 space-y-3 border-t border-border pt-3 text-sm leading-relaxed">
      <div>
        <h4 className="break-words font-semibold">{row.name}</h4>
        <p className="text-muted-foreground">{row.identity}</p>
      </div>
      <dl className="grid min-w-0 gap-3 sm:grid-cols-2">
        {row.facts.map((fact) => <div key={fact.label} className="min-w-0">
          <dt className="text-muted-foreground">{fact.label}</dt>
          <dd className="break-words">{fact.value}</dd>
        </div>)}
      </dl>
      {row.prices.length > 0 && <ul className="space-y-1">
        {row.prices.map((price) => <li key={price.label} className="break-words"><span className="font-medium">{price.label}:</span> {price.value}</li>)}
      </ul>}
      {row.conditions.map((condition, index) => <p key={index} className="break-words text-muted-foreground">{condition}</p>)}
      {row.evidence && <a href={row.evidence.evidence_url} target="_blank" rel="noopener noreferrer"
        className="inline-flex min-h-[44px] items-center rounded-lg text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
        Produktkilde · kontrollert {row.evidence.checked_on}
      </a>}
      {row.issues.length > 0 && <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        {row.issues.map((issue, index) => <li key={index}>{issue}</li>)}
      </ul>}
    </article>
  );
}
