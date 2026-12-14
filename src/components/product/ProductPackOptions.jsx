import { Link } from "react-router-dom";
import PriceSide from "./PriceSide";

// Collapsed by default: the main card stays short and no second image loads.
export default function ProductPackOptions({ options }) {
  if (!options.length) return null;
  return (
    <details className="mt-3 rounded-2xl border border-[#E5E0D5] bg-white px-3">
      <summary className="min-h-[44px] cursor-pointer py-3 text-sm font-bold text-[#165D39]">
        Andre godkjente sammenligninger ({options.length})
      </summary>
      <ul className="divide-y divide-[#E5E0D5]">
        {options.map((option) => (
          <li key={option.id} className="min-w-0 py-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <div className="min-w-0 break-words">
                <p className="text-sm font-bold text-slate-900">{option.title}</p>
                <p className="text-xs text-slate-600">{option.pack}{option.view.storageLabel ? ` · ${option.view.storageLabel}` : ""}</p>
                <p className="break-words text-xs text-slate-600">{option.view.sourceLine}</p>
              </div>
              <div className="max-w-[9rem] break-words text-right text-sm">
                {option.comparable && option.view.unitText && (
                  <p className="font-bold">{option.view.unitText}</p>
                )}
                {option.total && <p className="text-xs text-slate-600">{option.total}</p>}
              </div>
            </div>
            <p className="mt-1 break-words text-xs text-slate-600">{option.status} · {option.relation}</p>
            {option.view.priceTypeLine && <p className="text-xs font-semibold text-amber-800">{option.view.priceTypeLine}</p>}
            {option.view.conditions?.length > 0 && <p className="break-words text-xs text-amber-800">{option.view.conditions.join(" · ")}</p>}
            <details className="mt-1">
              <summary className="min-h-[44px] cursor-pointer py-3 text-xs font-semibold text-slate-700">Prisdetaljer og forskjeller</summary>
              {option.differences.length > 0 && (
                <p className="mb-2 break-words text-xs text-slate-600">{option.differences.join(" · ")}</p>
              )}
              <PriceSide view={option.view} />
            </details>
            <Link
              to={`/produkt/${encodeURIComponent(option.id)}`}
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#165D39]"
            >
              Åpne denne varen
            </Link>
          </li>
        ))}
      </ul>
      <p className="pb-3 text-xs text-slate-600">Velg en vare for å åpne dens egen pakning. Handlelisten endres ikke før du legger den til.</p>
    </details>
  );
}
