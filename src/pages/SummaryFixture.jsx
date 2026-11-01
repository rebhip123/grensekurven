import ShoppingTotals from "@/components/shopping/ShoppingTotals";
import SwedishEstimate from "@/components/shopping/SwedishEstimate";
import HomeListCard from "@/components/home/HomeListCard";

// MIDLERTIDIG: isolerte visningsdata for breddekontroll. Ingen SDK, ingen
// skriving. Slettes før siste bygg.
const RATE = {
  currency: "SEK",
  rate: 100,
  rate_date: "2026-11-01",
  source: "norges-bank",
};

const BASE = {
  demo: { count: 0 },
  totalRows: 5,
  approxCount: 1,
  missing: 3,
  rate: RATE,
};

const CASES = [
  {
    id: "case-se",
    name: "Sverige billigst",
    okTotals: { count: 2, noTotal: 200, seTotal: 160, saving: 40, savingPct: 20 },
  },
  {
    id: "case-no",
    name: "Norge billigst",
    okTotals: { count: 2, noTotal: 240, seTotal: 200, saving: -40, savingPct: -20 },
  },
  {
    id: "case-equal",
    name: "Lik pris",
    okTotals: { count: 5, noTotal: 200, seTotal: 200, saving: 0, savingPct: 0 },
  },
  {
    id: "case-none",
    name: "Manglende sammenligning",
    okTotals: { count: 0, noTotal: 0, seTotal: 0, saving: null, savingPct: null },
  },
];

export default function SummaryFixture() {
  return (
    <div className="px-4 pt-6">
      <h1 className="text-2xl font-bold text-slate-900">Sammendrag (fixture)</h1>
      {CASES.map((item) => (
        <div key={item.id} id={item.id}>
          <p className="mt-4 text-sm font-bold text-slate-500">{item.name}</p>
          <ShoppingTotals {...BASE} okTotals={item.okTotals} />
        </div>
      ))}
      <div id="case-estimate">
        <SwedishEstimate
          estimate={170}
          count={3}
          total={5}
          missing={1}
          demoCount={1}
        />
      </div>
      <div id="case-home">
        <HomeListCard
          summary={{
            count: 5,
            priced: 3,
            estimate: 210,
            compared: 2,
            saving: 40,
          }}
        />
      </div>
      <div id="case-home-none">
        <HomeListCard
          summary={{
            count: 5,
            priced: 0,
            estimate: null,
            compared: 0,
            saving: null,
          }}
        />
      </div>
      <div id="case-home-empty">
        <HomeListCard summary={{ count: 0 }} />
      </div>
    </div>
  );
}