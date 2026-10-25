export default function ExampleBasket() {
  return (
    <section className="mt-6 overflow-hidden rounded-[28px] bg-[#165D39] p-6 text-white shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C9DFC0]">
        Eksempel på handlekurv
      </p>
      <div className="mt-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-sm text-white/85">🇸🇪 Sverige</span>
          <span className="text-sm font-semibold">847 kr</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-white/85">🇳🇴 Norge</span>
          <span className="text-sm font-semibold">1 214 kr</span>
        </div>
      </div>
      <div className="mt-4 rounded-2xl bg-white/10 p-4 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C9DFC0]">
          Du sparer
        </p>
        <p className="mt-1 text-4xl font-bold tracking-tight">367 kr</p>
        <span className="mt-2 inline-block rounded-full bg-[#E4EDC8] px-3 py-1 text-[11px] font-bold text-[#17482E]">
          30 % billigere i Sverige
        </span>
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-white/55">
        Illustrativt eksempel med 20 vanlige grensevarer – ikke en faktisk
        handleliste.
      </p>
    </section>
  );
}