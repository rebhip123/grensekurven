import { useEffect, useMemo, useState } from "react";
import { X, RotateCcw } from "lucide-react";
import { fmtDate, formatKr } from "@/lib/pricing";
import {
  buildOwnNoPricePatch,
  buildOwnSePricePatch,
  ownPriceUnitInfo,
  previewOwnSeNok,
  resetOwnPricePatch,
} from "@/lib/ownPrice";

// Kompakt prisboks åpnet fra blyantikonet ved svensk pris.
// Viser live NOK-omregning kun når valutakursen er gyldig.
// Lukkes aldri dersom validering eller lagring feiler.
export default function OwnPriceDialog({
  open,
  onClose,
  row,
  rate = null,
  onSave,
}) {
  const item = row?.item;
  const product = row?.product;
  const unitInfo = ownPriceUnitInfo(product);

  const [seRaw, setSeRaw] = useState("");
  const [noRaw, setNoRaw] = useState("");
  const [includesPant, setIncludesPant] = useState(false);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !item) return;
    setSeRaw(item.personal_se_price != null ? String(item.personal_se_price).replace(".", ",") : "");
    setNoRaw(item.personal_no_price != null ? String(item.personal_no_price).replace(".", ",") : "");
    setIncludesPant(item.personal_se_price_includes_pant === true);
    setError(null);
    setSaving(false);
  }, [open, item?.id]);

  const nokPreview = useMemo(() => previewOwnSeNok(seRaw, rate), [seRaw, rate]);

  if (!open || !item) return null;

  const canRecordNo = Boolean(product?.country === "SE" && !product.is_variant_group && product.quantity > 0);
  const hasSe = item.personal_se_price != null;
  const hasNo = item.personal_no_price != null;

  const handleSave = async (event) => {
    event.preventDefault();
    if (saving) return;
    setError(null);

    const seRes = buildOwnSePricePatch({
      raw: seRaw,
      includesPant,
      existingValue: item.personal_se_price,
      existingRecordedAt: item.personal_se_price_recorded_at,
      existingIncludesPant: item.personal_se_price_includes_pant,
    });
    if (!seRes.ok) {
      setError(`Svensk pris: ${seRes.error}`);
      return;
    }

    const noRes = canRecordNo
      ? buildOwnNoPricePatch({
          raw: noRaw,
          existingValue: item.personal_no_price,
          existingRecordedAt: item.personal_no_price_recorded_at,
        })
      : { ok: true, unchanged: true, patch: null };
    if (!noRes.ok) {
      setError(`Norsk pris: ${noRes.error}`);
      return;
    }

    const merged = { ...(seRes.patch || {}), ...(noRes.patch || {}) };
    if (Object.keys(merged).length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      await onSave(item.id, merged);
      onClose();
    } catch {
      setError("Kunne ikke lagre prisen. Prøv igjen.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async (side) => {
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      await onSave(item.id, resetOwnPricePatch(side));
      if (side === "se") {
        setSeRaw("");
        setIncludesPant(false);
      } else {
        setNoRaw("");
      }
    } catch {
      setError(
        side === "se"
          ? "Kunne ikke tilbakestille svensk egenpris. Prøv igjen."
          : "Kunne ikke tilbakestille norsk egenpris. Prøv igjen.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="own-price-title"
      data-testid="own-price-dialog"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="flex max-h-[90vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-2 border-b border-[#E5E0D5] px-4 py-3">
          <div className="min-w-0">
            <h2 id="own-price-title" className="text-base font-bold text-slate-900">
              Egen pris
            </h2>
            <p className="break-words text-xs text-slate-600">
              {product?.name || "Vare"} · {unitInfo.label}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Lukk prisboks"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-[#F9F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
          <div>
            <label
              htmlFor="own-se-price-input"
              className="text-sm font-semibold text-slate-900"
            >
              Egen svensk pris (SEK) {unitInfo.label}
            </label>
            <input
              id="own-se-price-input"
              data-testid="own-se-price-input"
              type="text"
              inputMode="decimal"
              value={seRaw}
              onChange={(e) => {
                setSeRaw(e.target.value);
                if (error) setError(null);
              }}
              placeholder="F.eks. 49,90"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E5E0D5] px-3 text-base font-semibold tabular-nums text-slate-900 outline-none focus-visible:border-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]"
            />
            {nokPreview.status === "ok" && (
              <p
                data-testid="own-se-nok-preview"
                className="mt-1 text-xs font-semibold tabular-nums text-[#165D39]"
              >
                Tilsvarer ca. {formatKr(nokPreview.nok).replace(/ kr$/, " NOK")} {unitInfo.label}
              </p>
            )}
            {nokPreview.status === "fx-missing" && (
              <p
                data-testid="own-se-nok-preview"
                className="mt-1 text-xs font-medium text-amber-900"
              >
                Valutakurs mangler eller er utdatert – viser kun SEK.
              </p>
            )}
            {row?.hasCatalogDeposit && (
              <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-slate-800">
                <input
                  type="checkbox"
                  data-testid="own-se-includes-pant"
                  checked={includesPant}
                  onChange={(e) => setIncludesPant(e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-[#165D39]"
                />
                <span>Egen pris inkluderer pant</span>
              </label>
            )}
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {hasSe && item.personal_se_price_recorded_at
                  ? `Registrert ${fmtDate(item.personal_se_price_recorded_at)}`
                  : "Lagres bare i din egen liste."}
              </span>
              {hasSe && (
                <button
                  type="button"
                  data-testid="reset-se-own-price"
                  onClick={() => handleReset("se")}
                  disabled={saving}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 font-semibold text-amber-900 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Tilbakestill svensk
                </button>
              )}
            </div>
          </div>

          {canRecordNo && (
            <div className="border-t border-[#F1EEE6] pt-3">
              <label
                htmlFor="own-no-price-input"
                className="text-sm font-semibold text-slate-900"
              >
                Egen norsk pris (NOK) {unitInfo.label}
              </label>
              <input
                id="own-no-price-input"
                data-testid="own-no-price-input"
                type="text"
                inputMode="decimal"
                value={noRaw}
                onChange={(e) => {
                  setNoRaw(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Valgfritt"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E5E0D5] px-3 text-base font-semibold tabular-nums text-slate-900 outline-none focus-visible:border-[#165D39] focus-visible:ring-2 focus-visible:ring-[#165D39]"
              />
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  {hasNo && item.personal_no_price_recorded_at
                    ? `Registrert ${fmtDate(item.personal_no_price_recorded_at)}`
                    : "Brukes bare i din egen liste."}
                </span>
                {hasNo && (
                  <button
                    type="button"
                    data-testid="reset-no-own-price"
                    onClick={() => handleReset("no")}
                    disabled={saving}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 font-semibold text-amber-900 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50"
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    Tilbakestill norsk
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <p
              role="alert"
              data-testid="own-price-error"
              className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E5E0D5] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[44px] rounded-xl border border-[#E5E0D5] px-4 text-sm font-semibold text-slate-700 hover:bg-[#F9F7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-50"
          >
            Avbryt
          </button>
          <button
            type="submit"
            data-testid="save-own-price-btn"
            disabled={saving}
            className="min-h-[44px] rounded-xl bg-[#165D39] px-5 text-sm font-bold text-white hover:bg-[#124c2f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165D39] disabled:opacity-60"
          >
            {saving ? "Lagrer …" : "Lagre pris"}
          </button>
        </div>
      </form>
    </div>
  );
}
