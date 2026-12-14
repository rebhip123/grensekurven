// The legacy scheduled entry point intentionally uses only the authorized
// Norges Bank source. Retail imports are separate admin operations.
export async function runRateOnlySync({ user, updateRate }) {
  if (!user) return { httpStatus: 401, body: { error: "Unauthorized" } };
  if (user.role !== "admin") return { httpStatus: 403, body: { error: "Forbidden" } };
  const skipped = reason => ({ status: "skipped", reason });
  const result = {
    status: "ok", mode: "rate_only", errors: [], errors_text: null,
    primat: skipped("Deaktivert"), kassalapp: skipped("Deaktivert"),
    meny: skipped("Separat prisjobb – ikke aktivert"),
    store_offers: skipped("Separat tilbudsjobb – ikke aktivert"),
    rate: null,
  };
  try {
    const rate = await updateRate();
    result.rate = String(rate.rate) + " (" + rate.rate_date + ")";
    result.rate_action = rate.action;
    return { httpStatus: 200, body: result };
  } catch (error) {
    result.status = "error";
    result.errors = ["Valutakurs: " + String(error?.message || error).slice(0, 500)];
    result.errors_text = result.errors[0];
    // No email or second source on failure. A failed run must be visible.
    return { httpStatus: 500, body: result };
  }
}
