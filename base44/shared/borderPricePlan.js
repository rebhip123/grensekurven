// Editorial priorities, not a sales ranking or a guarantee of source coverage.
// Existing 10-query budget: eight core terms plus two on a five-day cycle.
const core=[
  "köttfärs",
  "bacon",
  "kycklingfilé",
  "ost",
  "smör",
  "cola",
  "pepsi max",
  "kaffe"
];
const rotating=[
  [
    "godis",
    "chips"
  ],
  [
    "yoghurt",
    "fläskfilé"
  ],
  [
    "blöjor",
    "våtservetter"
  ],
  [
    "barnmat",
    "energidryck"
  ],
  [
    "falukorv",
    "tvättmedel"
  ]
];

export function pickDailySwedishQueries(at=new Date()){
  const day=Math.floor(new Date(at).getTime()/86400000);
  if(!Number.isFinite(day))throw new Error("Ugyldig dato for prisplan");
  const i=((day%rotating.length)+rotating.length)%rotating.length;
  return [...core,...rotating[i]];
}

// Hints only: the existing balanced MENY selector still prioritizes age,
// preserves its group quotas and stays within its 30-product budget.
export const MENY_PRIORITY_HINTS=Object.freeze([
  "melk",
  "brød",
  "egg",
  "cola",
  "kaffe",
  "kjøttdeig",
  "bacon",
  "kyllingfilet",
  "indrefilet",
  "svinefilet",
  "falukorv",
  "salami",
  "pepsi max",
  "bleie",
  "buksebleie",
  "libero",
  "pampers",
  "våtserviett",
  "barnemat",
  "babygrøt",
  "energidrikk"
]);
