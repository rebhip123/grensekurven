// User-approved zero-subscription policy. No key or request overrides it.
// Enable website adapters only after written permission for free reuse.
const permitted=Object.freeze({meny:false,store_offers:false});
export const sourceAllowed=source=>Object.hasOwn(permitted,source)&&permitted[source]===true;
export const sourceBlockedMessage="Kilden er satt på pause. Vi bruker bare kilder med avklart gratis gjenbruk.";
export const blockedSource=()=>({status:"disabled_policy",message:sourceBlockedMessage});
