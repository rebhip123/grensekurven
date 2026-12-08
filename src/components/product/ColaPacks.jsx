import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { colaDifference, colaFilter, colaOptions, colaPack } from "@/lib/colaPacks";
import { formatKr, rateStatus } from "@/lib/pricing";

const litres = ml => (ml / 1000).toLocaleString("nb-NO") + " l";

function Choices({ label, values, selected, choose }) {
  return <fieldset className="mt-3">
    <legend className="mb-1 text-xs font-semibold text-slate-600">{label}</legend>
    <div className="-m-1 flex flex-wrap">
      {values.map(([value, text]) => <button type="button" key={value}
        aria-pressed={value === selected} onClick={() => choose(value)}
        className={`m-1 min-h-11 rounded-full px-3 py-2 text-sm font-medium ${value === selected
          ? "bg-emerald-800 text-white" : "bg-slate-100 text-slate-800"}`}>
        {text}
      </button>)}
    </div>
  </fieldset>;
}

function Options({ title, rows }) {
  if (!rows.length) return null;
  const lowest = Math.min(...rows.map(row => row.perLitre));
  return <section className="mt-4">
    <h4 className="font-semibold">{title}</h4>
    {rows.map(({ key, kind, count, ml, volume, qty, nok, perLitre, obs, group, shared, country }, i) =>
      <div key={key} className="border-t border-slate-200 py-3">
        <div className="flex flex-wrap justify-between gap-1 font-semibold">
          <span>{qty > 1 && count > 1 ? qty + " pakker à " : ""}
            {count > 1 ? count : qty} × {ml >= 1000 ? litres(ml) : ml + " ml"} · {kind === "Boks" ? (qty * count > 1 ? "bokser" : "boks") : (qty * count > 1 ? "flasker" : "flaske")}</span>
          <span>{formatKr(nok)}</span>
        </div>
        <p>{litres(volume * 1000)} totalt · {formatKr(perLitre)}/l</p>
        {country === "SE" && <p>{obs.store_name || "Svensk butikk"}</p>}
        {group > 1 && <p>Flerkjøp i grupper på {group} pakker</p>}
        {obs.valid_until && <p>Til og med {obs.valid_until.slice(0, 10)}</p>}
        {obs.max_packages > 0 && <p>Maks {obs.max_packages} pakker</p>}
        {obs.conditions && <p className="text-xs">{obs.conditions}</p>}
        {!shared && rows.length > 1 && <p className="font-semibold text-emerald-800">
          {[i === 0 && "Lavest total", perLitre === lowest && "Lavest literpris"].filter(Boolean).join(" · ")}
        </p>}
      </div>)}
  </section>;
}

async function loadPacks() {
  const page = await base44.entities.Products.filter(colaFilter, { limit: 100 });
  if (!page.items || page.items.length >= 100 || page.has_more || page.next_cursor) throw Error();
  const products = page.items.filter(colaPack);
  const prices = [];
  for (let i = 0; i < products.length; i += 8) {
    const ids = products.slice(i, i + 8).map(p => p.id);
    const result = await base44.entities.PriceObservations.filter(
      { product_id: { $in: ids }, is_current: true }, { limit: 250 },
    );
    if (!result.items || result.items.length >= 250 || result.has_more || result.next_cursor) throw Error();
    prices.push(...result.items);
  }
  return { products, prices };
}

export default function ColaPacks({ product, rate }) {
  const pack = colaPack(product);
  const [open, setOpen] = useState(false);
  const [variant, setVariant] = useState(pack?.variant === "Zero" ? "Zero" : "Original");
  const [kind, setKind] = useState("Alle");
  const [target, setTarget] = useState(7920);
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!open) return;
    let active = true;
    loadPacks().then(result => { if (active) setData(result); })
      .catch(() => { if (active) setData({ error: true }); });
    return () => { active = false; };
  }, [open]);
  if (!pack) return null;
  const rows = data?.products ? colaOptions(data.products, data.prices, rate, variant, kind, target) : [];
  const se = rows.filter(r => !r.shared && r.country === "SE");
  const no = rows.filter(r => !r.shared && r.country === "NO");
  const shared = rows.filter(r => r.shared);
  const comparison = colaDifference(rows, target);
  const difference = comparison?.basket;
  return <div className="my-4 rounded-2xl border border-emerald-200 bg-white p-4 text-sm text-slate-900">
    <button type="button" aria-expanded={open} className="min-h-11 w-full text-left font-bold text-emerald-800"
      onClick={() => { setData(null); setOpen(!open); }}>
      {open ? "Lukk pakningsoversikten" : "Sammenlign Coca-Cola · bokser og flasker"}
    </button>
    {open && <>
      <Choices label="Variant" values={[["Original", "Original"], ["Zero", "Zero"]]}
        selected={variant} choose={setVariant} />
      <Choices label="Emballasje" values={[["Alle", "Alle"], ["Boks", "Boks"], ["Flaske", "Flaske"]]}
        selected={kind} choose={setKind} />
      <Choices label="Hvor mye trenger du minst?" selected={target} choose={setTarget}
        values={[500, 1500, 1980, 3300, 3960, 6000, 7920, 15840, 23760, 39600]
          .map(ml => [ml, ml % 330 === 0 ? ml / 330 + " × 33 cl" : litres(ml)])} />
      <p className="mt-3 text-xs">Minst {litres(target)}. Hele pakker av én størrelse per butikk.
        Alle beløp i NOK uten pant. Laveste registrerte total per pakning og kjøpsvilkår. Butikker kan ligge ulike steder.</p>
      <div aria-live="polite">
        {!data ? <p>Henter pakninger …</p> : data.error ?
          <p>Kunne ikke hente alle prisene. Lukk og åpne for å prøve igjen.</p> : <>
          {rateStatus(rate).key !== "valid" && <p>Svenske priser krever en oppdatert valutakurs.</p>}
          {!rows.length && <p>Ingen ferske priser for dette valget.</p>}
          {comparison && <div className="mt-3 rounded-xl bg-emerald-50 p-3">
            <p className="font-semibold">Beregnet for samme mengde · {litres(target)}</p>
            <p>{Math.abs(comparison.sameVolume) < 0.005 ? "Lik literpris" :
              formatKr(Math.abs(comparison.sameVolume)) + " billigere i " +
              (comparison.sameVolume > 0 ? "Sverige" : "Norge")} med laveste literpris i hvert land.</p>
            <p className="mt-2 font-semibold">Hele pakker uten fellestilbud</p>
            <strong>{Math.abs(difference) < 0.005 ? "Lik totalsum" :
              formatKr(Math.abs(difference)) + " lavere total i " + (difference > 0 ? "Sverige" : "Norge")}</strong>
            {[se[0], no[0]].map(row =>
              <p key={row.key} className="flex flex-wrap justify-between gap-x-2">
                <span>{row.country === "SE" ? "Sverige" : "Norge"} · {litres(row.volume * 1000)}</span>
                <span>{formatKr(row.nok)}</span>
              </p>)}
            {se[0].volume !== no[0].volume && <p>Ulik mengde i handlekurvene. Se også literprisen.</p>}
          </div>}
          <Options title="Felles tilbud · Original / Zero" rows={shared} />
          {shared.length > 0 && <p>Felles tilbud vises separat og inngår ikke i rangeringen.</p>}
          <Options title="Sverige" rows={se} />
          <Options title="Norge" rows={no} />
        </>}
      </div>
    </>}
  </div>;
}
