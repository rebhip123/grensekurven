import { clearProductDrafts } from "./productDraft.js";
import { clearFuelSelections } from "./fuelSelection.js";

// Etter utlogging skal brukeren alltid lande på den offentlige forsiden – ikke
// bli stående på en privat side (handleliste, admin) som straks sender hen til
// innlogging igjen.
export const PUBLIC_HOME = "/";

// Rydder alt som hører til forrige bruker: private vareutkast i nettleseren og
// hele React Query-cachen (handleliste, prissammendrag, egenregistrerte
// referansepriser). Kalles ved utlogging og når økten er avvist.
//
// Gjesteutkastet som skal overleve innloggingsrunden berøres ikke her: det
// lagres før innlogging og leses nøyaktig én gang etterpå.
export function clearPrivateSessionData({ queryClient } = {}) {
  clearProductDrafts();
  clearFuelSelections();
  if (queryClient && typeof queryClient.clear === "function") {
    queryClient.clear();
  }
}