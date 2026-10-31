import { formatKr } from "@/lib/pricing";

// Svensk prisoverslag gjelder de hele pakkene du faktisk må kjøpe – ikke samme
// mengde i begge land. Det er derfor skilt fra sammenligningen lenger ned.
export default function SwedishEstimate({ estimate, count, total, missing }) {
  return (
    <section className="mt-4 rounded-3xl border border-[#D5DFC4] bg-[#EAF0DC] p-5">
      <h2 className="text-[15px] font-bold text-[#17482E]">
        Svensk prisoverslag · hele pakker
      </h2>
      <p className="mt-2 text-3xl font-bold tracking-tight text-[#17482E]">
        {formatKr(estimate)}{" "}
        <span className="text-sm font-medium">NOK</span>
      </p>
      <p className="mt-2 break-words text-sm leading-relaxed text-[#45614C]">
        Gjelder de pakkene du faktisk må kjøpe i Sverige, ikke samme mengde i
        begge land. Pris finnes for {count} av {total} varer.
        {missing > 0
          ? ` ${missing} ${missing === 1 ? "vare mangler" : "varer mangler"} svensk pris og er ikke med i summen.`
          : " Alle varer i listen har svensk pris."}{" "}
        Prisene kan gjelde flere butikker. Pant, medlemspriser og reisekostnader er
        ikke inkludert.
      </p>
    </section>
  );
}