// Strukturert vurdering av vareparet for de fem koblingene som forhåndsvises.
//
// Vurderingen sier om koblingen er en identisk vare eller en tilsvarende vare,
// og er bevisst atskilt fra pristypen: et par kan være et godt varepar selv om
// prisen bare finnes som tilbud, medlemspris eller flerkjøp. Vurderingen er
// lagret her – ikke regnet ut i visningen – slik at den kan brukes på nytt når
// kortene senere flyttes.
export const RELATION_LABELS = {
  identical: "Identisk vare",
  similar: "Tilsvarende vare",
};

export const PAIR_ASSESSMENTS = {
  "6ae3420838179ffc3980ba73": {
    kind: "similar",
    suitable: true,
    assessed_at: "2026-10-29",
    note: "Vurdert som tilsvarende vare, ikke identisk.",
  },
  "6ae3420838179ffc3980ba77": {
    kind: "similar",
    suitable: true,
    assessed_at: "2026-10-29",
    note: "Vurdert som tilsvarende vare, ikke identisk.",
  },
  "6ae3420838179ffc3980ba7b": {
    kind: "similar",
    suitable: true,
    assessed_at: "2026-10-29",
    note: "Vurdert som tilsvarende vare, ikke identisk.",
  },
  "6ae3416e0b261eff03ba6f7a": {
    kind: "identical",
    suitable: true,
    assessed_at: "2026-10-29",
    note: "Samme GTIN, merke og pakningsstørrelse på begge sider.",
  },
  "6ae3416e0b261eff03ba6f79": {
    kind: "identical",
    suitable: true,
    assessed_at: "2026-10-29",
    note: "Samme GTIN, merke og pakningsstørrelse på begge sider.",
  },
};

export function pairAssessment(matchId) {
  return PAIR_ASSESSMENTS[matchId] || null;
}