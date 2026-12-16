import { isSoftDrinkVariant, softDrinkFilter } from "@/lib/softDrinkPacks";
import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import ProductThumb from "@/components/ProductThumb";
import { priceSourceLine } from "@/lib/priceLabels";
import { bestPerLitre, rankedColaRows, colaDifference, colaFilter, pepsiFilter, redBullFilter, monsterUltraFilter, colaOptions, colaPack, drinkTitle } from "@/lib/colaPacks";
import { fmtDate, formatKr, rateStatus } from "@/lib/pricing";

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

function packName({ qty, count, ml, kind, shared }) {
  if (shared) return qty + " brett · " + (qty * count) + " bokser";
  if (kind === "Uspesifisert") return qty + " pakke" + (qty > 1 ? "r" : "") + " à " + count + " × " + litres(ml);
  const size = ml >= 1000 ? litres(ml) : ml + " ml";
  const unit = kind === "Boks" ? (qty * count === 1 ? "boks" : "bokser")
    : (qty * count === 1 ? "flaske" : "flasker");
  const prefix = count > 1 && qty > 1 ? qty + " pakker à " : "";
  return prefix + (count > 1 ? count : qty) + " × " + size + " · " + unit;
}

function PackCard({ row, winner, cheapest }) {
  const { product, country, obs, shared, group, volume, perLitre, nok, count, qty, kind } = row;
  const place = country === "SE" ? "🇸🇪 " + priceSourceLine(obs, country) : "🇳🇴 " + priceSourceLine(obs, country);
  return <article className={winner
    ? "mt-2 rounded-xl bg-emerald-900 p-2.5 text-white"
     : "mt-2 rounded-xl border border-slate-200 p-2.5"}>
    {winner && <p className="mb-2 text-sm font-bold text-emerald-100">Laveste registrerte literpris for valget</p>}
    <div className="flex items-center gap-3">
      {product.image_url && !shared && <ProductThumb product={product} size={36} alt="" />}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{place}</p>
        <p className="font-semibold">{packName(row)}</p>
        {shared && <p>Original eller Zero · 33 cl</p>}
      </div>
    </div>
    <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2">
      <strong className={winner ? "text-2xl" : "text-lg"}>{country === "SE" ? "ca. " : ""}{formatKr(nok)}</strong>
      <strong>{country === "SE" ? "ca. " : ""}{formatKr(perLitre)}/l</strong>
    </div>
    <p className="text-sm">{litres(volume * 1000)} totalt · {country === "SE" ? "ca. " : ""}{formatKr(nok / (qty * count))} per {kind === "Boks" ? "boks" : kind === "Flaske" ? "flaske" : "enhet"}</p>
    {cheapest && <span className="mt-2 inline-block rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-900">Lavest totalpris</span>}
    {group > 1 && <p>Flerkjøp i grupper på {group} pakker</p>}
    {obs.valid_until && <p className="mt-2 text-xs">Til og med {fmtDate(obs.valid_until)}</p>}
    {obs.max_packages > 0 && <p className="text-xs">Maks {obs.max_packages} {shared ? "brett per husstand" : "pakker"}</p>}
    {obs.conditions && <p className="text-xs">{obs.conditions}</p>}
  </article>;
}

function Results({ rows, target }) {
  const ranked = rankedColaRows(rows);
  const winner = bestPerLitre(ranked);
  const cheapest = ranked[0];
  const comparison = colaDifference(ranked, target);
  const se = ranked.find(r => r.country === "SE");
  const no = ranked.find(r => r.country === "NO");
  const featured = [...new Set([winner, cheapest, ...ranked.filter(r => r.shared)])].filter(Boolean);
  const more = ranked.filter(r => !featured.includes(r));
  const unconfirmed = rows.some(r => r.shared && !r.confirmedTray);
  return <>
    {!ranked.length && <p className="mt-3">Ingen sikre priser for dette valget.</p>}
    {featured.map(row => <PackCard key={row.key} row={row}
      winner={row === winner && ranked.length > 1}
      cheapest={row === cheapest && ranked.length > 1} />)}
    {comparison && <section className="mt-3 rounded-xl bg-slate-50 p-3">
      <h4 className="font-bold">Samme mengde · {litres(target)}</h4>
      <p>{Math.abs(comparison.sameVolume) < 0.005 ? "Lik literpris" :
        formatKr(Math.abs(comparison.sameVolume)) + " billigere i " +
        (comparison.sameVolume > 0 ? "Sverige" : "Norge")} ved laveste literpris i hvert land.</p>
      <details className="mt-1">
        <summary className="cursor-pointer py-3 font-semibold text-emerald-800">Hva koster hele pakker?</summary>
        {[se, no].map(row => <div key={row.key} className="mb-2">
          <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
            <span>{row === se ? "🇸🇪 Sverige" : "🇳🇴 Norge"} · {litres(row.volume * 1000)}</span>
            <span>{formatKr(row.nok)}</span>
          </div>
          <p>{packName(row)}</p>
        </div>)}
        {se.volume !== no.volume && <p>Du får ulik mengde i de to landene.</p>}
        <p>{Math.abs(comparison.basket) < 0.005 ? "Lik totalsum" :
          formatKr(Math.abs(comparison.basket)) + " lavere total i " + (comparison.basket > 0 ? "Sverige" : "Norge")}</p>
      </details>
    </section>}
    {more.length > 0 && <details className="mt-2">
      <summary className="cursor-pointer py-3 font-semibold text-emerald-800">Vis flere pakninger ({more.length})</summary>
      {more.map(row => <PackCard key={row.key} row={row} />)}
    </details>}
    {unconfirmed && <p className="text-xs">Et fellestilbud mangler bekreftede vilkår og er utelatt.</p>}
    <p className="mt-2 text-xs text-slate-600">Én pakningsstørrelse per kjøp. Laveste registrerte total for de kontrollerte pakningene. Prisene kan gjelde ulike butikker; pant kommer eventuelt i tillegg.</p>
  </>;
}

async function loadPacks(family) {
  const page = await base44.entities.Products.filter(family === "Pepsi Max" ? pepsiFilter : family === "Red Bull Original" ? redBullFilter : family === "Monster Ultra White" ? monsterUltraFilter : isSoftDrinkVariant(family) ? softDrinkFilter(family) : colaFilter, { limit: 100 });
  if (!page.items || page.items.length >= 100 || page.has_more || page.next_cursor) throw Error();
  const products = page.items.filter(p => {
    const pack = colaPack(p);
    return pack && (family === "Coca-Cola" ? ["Original", "Zero", "Original / Zero"].includes(pack.variant) : pack.variant === family);
  });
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
  const pepsi = pack?.variant === "Pepsi Max";
  const redBull = pack?.variant === "Red Bull Original";
  const monster = pack?.variant === "Monster Ultra White";
  const softDrink = isSoftDrinkVariant(pack?.variant);
  const singleVariant = pepsi || redBull || monster || softDrink;
  const family = singleVariant ? pack.variant : "Coca-Cola";
  const [variant, setVariant] = useState(singleVariant ? pack.variant : pack?.variant === "Zero" ? "Zero" : "Original");
  const [kind, setKind] = useState("Alle");
  const [target, setTarget] = useState(redBull ? 1000 : monster ? 2000 : softDrink ? 1500 : pepsi ? 6000 : 7920);
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!open) return;
    let active = true;
    loadPacks(family).then(result => { if (active) setData(result); })
      .catch(() => { if (active) setData({ error: true }); });
    return () => { active = false; };
  }, [open, family]);
  if (!pack) return null;
  const rows = data?.products ? colaOptions(data.products, data.prices, rate, variant, kind, target) : [];
  return <div className="my-2 rounded-xl border border-emerald-200 bg-white p-2.5 text-sm text-slate-900">
    <button type="button" aria-expanded={open} className="min-h-11 w-full text-left font-bold text-emerald-800"
      onClick={() => { setData(null); setOpen(!open); }}>
      {open ? "Lukk pakningsoversikten" : "Sammenlign " + (singleVariant ? drinkTitle(variant) : "Coca-Cola") + " · pakninger"}
    </button>
    {open && <>
      {!singleVariant && <Choices label="Variant" values={[["Original", "Original"], ["Zero", "Zero"]]}
        selected={variant} choose={setVariant} />}
      {!singleVariant && <Choices label="Emballasje" values={[["Alle", "Alle"], ["Boks", "Boks"], ["Flaske", "Flaske"]]}
        selected={kind} choose={setKind} />}
      {!singleVariant && <Choices label="Hvor mye trenger du minst?" selected={target} choose={setTarget}
        values={[1, 2, 3, 4, 5].map(n => [n * 7920, n + " brett"])} />}
      <label className="mt-3 block text-xs font-semibold text-slate-600">
        Velg mengde i liter
        <select className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900"
          value={target} onChange={e => setTarget(Number(e.target.value))}>
          {(redBull ? [250, 500, 1000, 2000, 3000, 6000, 12000] : monster ? [500, 1000, 2000, 4000, 6000, 12000] : softDrink ? [330, 500, 1500, 1980, 3300, 6000, 6600, 7920, 12000] : pepsi ? [330, 500, 1500, 3300, 6000, 12000, 24000] : [500, 1500, 1980, 3300, 3960, 6000, 7920, 15840, 23760, 31680, 39600]).map(ml =>
            <option key={ml} value={ml}>{litres(ml)}{ml % 330 === 0 ? " · " + ml / 330 + " × 33 cl" : ""}</option>)}
        </select>
      </label>
      <p className="mt-2 text-xs">{!singleVariant && "1 brett = 24 × 33 cl. "}Alle priser i NOK uten pant.</p>
      {softDrink && <p className="text-xs text-slate-600">Samme smak og sukkerkategori; oppskriften kan variere mellom land.</p>}
      <div aria-live="polite">
        {!data ? <p>Henter pakninger …</p> : data.error ?
          <p>Kunne ikke hente alle prisene. Lukk og åpne for å prøve igjen.</p> : <>
          {rateStatus(rate).key !== "valid" && <p>Svenske priser krever en oppdatert valutakurs.</p>}
          <Results key={[variant, kind, target].join("-")} rows={rows} target={target} />
        </>}
      </div>
    </>}
  </div>;
}
