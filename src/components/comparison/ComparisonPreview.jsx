import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2 } from "lucide-react";
import { PREVIEW_PAIRS, buildCard } from "@/lib/comparisonPreview";
import ComparisonPreviewCard from "@/components/comparison/ComparisonPreviewCard";

export default function ComparisonPreview() {
  const [data, setData] = useState(null);

  useEffect(() => {
    (async () => {
      const ids = PREVIEW_PAIRS.map((p) => p.match_id);
      const [rateRes, matches] = await Promise.all([
        base44.entities.ExchangeRates.list({ sort: "-rate_date", limit: 1 }),
        base44.entities.ProductMatches.filter({ id: { $in: ids } }, { limit: 50 }),
      ]);
      const matchList = matches.items || [];
      const productIds = [
        ...new Set(matchList.flatMap((m) => [m.no_product_id, m.se_product_id])),
      ];
      const [products, observations] = await Promise.all([
        base44.entities.Products.filter({ id: { $in: productIds } }, { limit: 100 }),
        base44.entities.PriceObservations.filter(
          { product_id: { $in: productIds } },
          { limit: 300 },
        ),
      ]);
      const rate = rateRes.items?.[0] || null;
      const productById = Object.fromEntries(
        (products.items || []).map((p) => [p.id, p]),
      );
      const cards = PREVIEW_PAIRS.map((cfg) => {
        const match = matchList.find((m) => m.id === cfg.match_id);
        return match
          ? buildCard(cfg, match, productById, observations.items || [], rate)
          : null;
      }).filter(Boolean);
      setData({ cards, rate });
    })();
  }, []);

  if (!data) {
    return (
      <div className="mt-6 flex items-center gap-2 py-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-[#165D39]" />
        Laster sammenligningskort …
      </div>
    );
  }

  const approved = data.cards.filter(
    (c) => c.match.status === "approved",
  ).length;
  const pending = data.cards.length - approved;

  return (
    <section id="sammenligningskort" className="mt-6">
      <h2 className="text-sm font-bold text-slate-900">
        Forhåndsvisning: sammenligningskort ({data.cards.length})
      </h2>
      <p className="mt-1 text-xs text-slate-500">
        {approved} av {data.cards.length} kort er godkjent og vises på forsiden.{" "}
        {pending > 0
          ? `${pending} er fortsatt pending og vises bare her.`
          : "Ingen er pending."}{" "}
        Vurderingen av vareparet er skilt fra pristypen: et tilbud, en medlemspris
        eller et flerkjøp gjør ikke paret uegnet, men bare ferske priser med
        dokumentert mengde og uten vilkår gir bekreftet besparelse. Veiledende
        priser vises merket og holdes utenfor bekreftede summer.
      </p>
      {data.cards.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Ingen kort å vise.</p>
      ) : (
        <div className="mt-2 grid gap-3 lg:grid-cols-2">
          {data.cards.map((card, index) => (
            <ComparisonPreviewCard
              key={card.match_id}
              card={card}
              index={index}
              rate={data.rate}
            />
          ))}
        </div>
      )}
    </section>
  );
}