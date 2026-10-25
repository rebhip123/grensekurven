export const UNIT_FACTOR = { kg: 1, g: 0.001, l: 1, ml: 0.001, stk: 1, st: 1 };

export const PRICE_TYPE_LABELS = {
  regular: "Vanlig pris",
  offer: "Kampanjepris",
  member: "Medlemspris",
  multiprice: "Flerpakningstilbud",
  deposit: "Pant",
};

export const KILDE_LABELS = {
  kassalapp: "Kassalapp (Norge)",
  primat: "Primat (Sverige)",
  manual: "Manuell registrering",
};

export function formatKr(value, decimals = 2) {
  if (value == null || Number.isNaN(Number(value))) return "–";
  return (
    Number(value).toLocaleString("nb-NO", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) + " kr"
  );
}

export function seToNok(sek, rate) {
  if (sek == null || !rate) return null;
  return sek * (rate / 100);
}

export function unitFamily(unit) {
  const u = (unit || "").toLowerCase();
  if (u === "kg" || u === "g") return "kg";
  if (u === "l" || u === "ml") return "l";
  if (u === "stk" || u === "st") return "stk";
  return null;
}

// Gjør mengde om til grunnenhet (kg, l eller stk)
export function toBaseUnit(qty, unit) {
  const fam = unitFamily(unit);
  if (fam == null || qty == null || !isFinite(Number(qty))) return null;
  const f = UNIT_FACTOR[(unit || "").toLowerCase()] ?? 1;
  return { qty: Number(qty) * f, unit: fam };
}

// Alder i hele dager basert på bekreftelsestid (confirmed_at: når butikken
// sist ble kontrollert). Endret-tid (changed_at/price_date) brukes aldri som
// ferskhetsgrunnlag – en pris uendret siden changed_at er bekreftet uendret,
// ikke umålt eller gammel. Mangler bekreftelsestid, vises usikkerheten.
export function obsAgeDays(obs) {
  const d = obs?.confirmed_at;
  if (!d) return null;
  const t = new Date(d).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((Date.now() - t) / (24 * 3600 * 1000)));
}

// Tre enkle nivåer: oppdatert (0-7 dager), veiledende (8-30 dager) og
// manglende (ingen pris eller eldre enn 30 dager). Ingen priser gjettes.
export function freshnessStatus(obs) {
  if (!obs) return { key: "missing", label: "Mangler", tone: "slate", description: "Ingen dokumentert pris" };
  if (obs.is_demo) {
    return { key: "demo", label: "Eksempeldata", tone: "amber", description: "Ikke ekte butikkpris" };
  }
  const age = obsAgeDays(obs);
  if (age == null) {
    return { key: "old", label: "Veiledende pris", tone: "amber", description: "Bekreftelsestid mangler eller er ugyldig – ferskheten er usikker" };
  }
  if (age <= 7) {
    return { key: "fresh", label: "Oppdatert", tone: "green", description: "Observert eller bekreftet siste 7 dager" };
  }
  if (age <= 30) {
    return {
      key: "old",
      label: "Veiledende pris",
      tone: "amber",
      description: `Prisen er ${age} dager gammel og vises som veiledende`,
    };
  }
  return { key: "missing", label: "Utdatert", tone: "slate", description: "Prisen er eldre enn 30 dager" };
}

// Beholdes for kompatibilitet – true når prisen ikke lenger er oppdatert
export function isStale(obs) {
  return freshnessStatus(obs).key !== "fresh";
}

export function priceStatus(obs) {
  return freshnessStatus(obs);
}

export function unitPriceText(obs) {
  if (!obs || obs.unit_price == null) return null;
  const unit = obs.unit_price_unit || "";
  const val = Number(obs.unit_price).toLocaleString("nb-NO", { maximumFractionDigits: 2 });
  return `${val} kr/${unit}`;
}

export function fmtDate(d) {
  if (!d) return "–";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "–";
  return dt.toLocaleDateString("nb-NO", { day: "numeric", month: "short", year: "numeric" });
}

export function packageText(product) {
  if (product?.package_label) return product.package_label;
  if (product?.quantity != null && product?.unit) return `${product.quantity} ${product.unit}`;
  return null;
}

// Pris per pakke; flerpakningstilbud omregnes per pakke
export function perPackagePrice(obs) {
  if (!obs || obs.price == null) return null;
  const min = Number(obs.min_packages) || 1;
  return obs.price_type === "multiprice" && min > 1 ? obs.price / min : Number(obs.price);
}

// Faste datakilder: MENY i Norge og Willys i Sverige. Hvis prisen ikke finnes
// hos den faste kjeden, brukes laveste dokumenterte pris og merkes som fra en
// annen butikk.
export const FIXED_SOURCES = {
  NO: { chain: "meny", name: "MENY" },
  SE: { chain: "willys", name: "Willys" },
};

// Velger pris for ett land: vanlig pris er utgangspunktet (kampanjepris bare
// der vanlig pris mangler). Medlemspris returneres separat og inngår aldri i
// basen. Flerpakningstilbud brukes bare når antall pakker når vilkåret.
export function pickPrice(observations, country, { packages = 1 } = {}) {
  const all = (observations || []).filter(
    (o) => o.is_current !== false && o.store_country === country && o.price != null && Number(o.price) > 0
  );
  if (!all.length) return null;
  const fixed = all.filter((o) => (o.store_chain || "").toLowerCase() === FIXED_SOURCES[country].chain);
  const cands = fixed.length ? fixed : all;
  const otherStore = fixed.length === 0;
  const lowest = (arr) =>
    arr.length ? arr.reduce((b, o) => (b == null || Number(o.price) < Number(b.price) ? o : b), null) : null;
  const regular = lowest(cands.filter((o) => o.price_type === "regular"));
  const base = regular || lowest(cands.filter((o) => o.price_type === "offer"));
  const member = lowest(cands.filter((o) => o.price_type === "member"));
  const basePkg = base ? perPackagePrice(base) : null;
  const multi = lowest(
    cands.filter((o) => {
      if (o.price_type !== "multiprice") return false;
      const min = Number(o.min_packages) || 1;
      const pkg = perPackagePrice(o);
      return min <= packages && pkg != null && (basePkg == null || pkg < basePkg);
    })
  );
  return { base, member, multi, otherStore };
}

// Samlet prisinfo for ett produkt i ett land
export function priceInfo(observations, country, { packages = 1, rate = null } = {}) {
  const picks = pickPrice(observations, country, { packages });
  const freshness = freshnessStatus(picks?.base || null);
  if (!picks || !picks.base) {
    return {
      obs: null,
      nok: null,
      member: picks?.member || null,
      multi: null,
      demo: false,
      stale: false,
      fresh: false,
      freshness,
      otherStore: false,
    };
  }
  const chosen = picks.multi || picks.base;
  const pkg = perPackagePrice(chosen);
  const nok = country === "SE" ? seToNok(pkg, rate) : pkg;
  return {
    obs: chosen,
    nok,
    member: picks.member,
    multi: picks.multi,
    demo: !!chosen.is_demo,
    stale: !chosen.is_demo && freshness.key !== "fresh",
    fresh: !chosen.is_demo && freshness.key === "fresh",
    freshness,
    otherStore: !!picks.otherStore,
  };
}

// Sammenligner alltid norsk pris minus svensk pris. Besparelse beregnes når
// begge priser er ekte og ikke eldre enn 30 dager. Når en eller begge priser
// er eldre enn 7 dager, merkes besparelsen som ca. (basert på eldre priser).
// Ved ulik pakningsstørrelse i samme enhetsfamilie sammenlignes pris per
// kg/liter/stk.
export function comparePair(noInfo, seInfo, { rate = null, noSize = null, seSize = null } = {}) {
  if (!noInfo?.obs || !seInfo?.obs) return { status: "missing" };
  if (noInfo.demo || seInfo.demo) {
    const kr = noInfo.nok != null && seInfo.nok != null ? noInfo.nok - seInfo.nok : null;
    const pct = kr != null && noInfo.nok > 0 ? Math.round((1 - seInfo.nok / noInfo.nok) * 100) : null;
    return { status: "demo", savingKr: kr, savingPct: pct };
  }
  const noFresh = freshnessStatus(noInfo.obs);
  const seFresh = freshnessStatus(seInfo.obs);
  if (noFresh.key === "missing" || seFresh.key === "missing") return { status: "missing" };
  const approx = noFresh.key !== "fresh" || seFresh.key !== "fresh";
  const nf = noSize ? unitFamily(noSize.unit) : null;
  const sf = seSize ? unitFamily(seSize.unit) : null;
  const noUnit = noInfo.obs.unit_price;
  const seUnit = seInfo.obs.unit_price;
  const unitAgrees =
    noUnit != null && seUnit != null && (noInfo.obs.unit_price_unit || "") === (seInfo.obs.unit_price_unit || "");
  if (nf && nf === sf && Math.abs(Number(noSize.qty) - Number(seSize.qty)) > 1e-9 && unitAgrees) {
    const seUnitNok = seToNok(seUnit, rate);
    if (seUnitNok != null && noUnit > 0) {
      const factor = UNIT_FACTOR[(noSize.unit || "").toLowerCase()] ?? 1;
      const qtyInUnit = Number(noSize.qty) * factor;
      return {
        status: "ok",
        approx,
        savingKr: (noUnit - seUnitNok) * qtyInUnit,
        savingPct: Math.round((1 - seUnitNok / noUnit) * 100),
        perUnit: noInfo.obs.unit_price_unit || nf,
      };
    }
  }
  const kr = noInfo.nok - seInfo.nok;
  const pct = noInfo.nok > 0 ? Math.round((1 - seInfo.nok / noInfo.nok) * 100) : null;
  return { status: "ok", approx, savingKr: kr, savingPct: pct, perUnit: null };
}

// Hvor mange hele pakker som må kjøpes for å dekke ønsket mengde
export function packagesNeeded(desiredBase, product) {
  const size = toBaseUnit(product?.quantity ?? 1, product?.unit);
  if (!size || !size.qty || !desiredBase || !desiredBase.qty) return null;
  return Math.max(1, Math.ceil(desiredBase.qty / size.qty - 1e-9));
}

export function effectivePriceNok(obs, country, rate) {
  if (!obs || obs.price == null) return null;
  if (country === "SE") return seToNok(obs.price, rate);
  return Number(obs.price);
}

// Gammel hjelpefunksjon – beholdes for kompatibilitet, brukes ikke lenger i sidene
export function bestPrice(observations, country) {
  const candidates = (observations || []).filter(
    (o) => o.is_current && o.store_country === country && o.price != null
  );
  if (!candidates.length) return null;
  return candidates.reduce((best, o) => (best == null || o.price < best.price ? o : best), null);
}