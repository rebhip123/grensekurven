// Generelle varebilder laget for Grensekurven med Base44s bildegenerator.
//
// De viser varetypen – bleier, kaffe, ost og så videre – ikke et bestemt merke,
// en bestemt pakning eller en faktisk butikkvare. Bildene er derfor våre egne,
// merkevarefrie filer som kan brukes kommersielt, og de ligger utenfor
// produktdatabasen: ingenting skrives til Products.
//
// Brukes bare som visuell reserve når varen mangler ekte produktbilde. Finnes
// det ikke et bilde for typen, brukes den lokale vektortegningen i
// GroceryIllustration.
const BASE = "https://media.base44.com/images/public/6adcbd4790fd01b211662fbc/";

const IMAGES = {
  // Existing AI-generated raw thin-sliced breast illustration, not exact packaging.
  slicedchicken: "/illustrations/tynnskivet-kylling.webp",
  // Reused AI illustration of raw, unseasoned chicken strips, not a package photo.
  chickenstrips: "/illustrations/kyllingstrimler.webp",
  // Existing AI-generated citrus soda illustration; no brand or exact package claim.
  citrussoda: "/illustrations/sitrusbrus.webp",
  // AI-generated clear tonic serving illustration, not an exact package or sugar claim.
  tonic: "/illustrations/tonic.webp",
  // AI-generated lime cola illustration, not a brand, exact package or sugar claim.
  colalime: "/illustrations/cola-lime.webp",
  // AI-generated tropical soda illustration, not a specific package or sugar claim.
  tropicalsoda: "/illustrations/tropisk-brus.webp",
  // AI-generated crunchy peanut butter, not an exact brand or package.
  crunchypeanutbutter: "/illustrations/peanottsmor-crunchy.webp",
  // AI-generated generic soy sauce; no brand, package size or product photo claim.
  soysauce: "/illustrations/soyasaus.webp",
  // AI-generert vareillustrasjon laget i ChatGPT 2026-12-13, komprimert WebP.
  // Felles lokal fil, ikke et produktfoto. Ingen database- eller Base44-opplasting.
  shreddedmozzarella: "/illustrations/revet-mozzarella.webp",
  dicedbacon: "/illustrations/baconterninger.webp",
  // ChatGPT-generated generic raw turkey breast roast, not actual marinade/pack.
  turkeyroast: "/illustrations/kalkunbryststek.webp",
  // ChatGPT illustration of sliced turkey bacon, not a preparation or package claim.
  turkeybacon: "/illustrations/kalkunbacon.webp",
  // ChatGPT-generated serving illustration of cooked meatballs, shared by verified products.
  cookedmeatballs: "/illustrations/stekte-kjottboller.webp",
  // ChatGPT-generated generic brie wedge, not a specific brand or pack.
  brie: "/illustrations/brie.webp",
  // ChatGPT-generated raw whole breast fillets; not sliced chicken or an exact package.
  wholechickenbreast: "/illustrations/hel-kyllingbrystfilet.webp",
  diaper: BASE + "43e8c0cc52c3322bae998d7ab9a08ea9_generated_image.png",
  coffee: BASE + "fdcab5357fcd89215fd47099e16731a8_generated_image.png",
  capsule: BASE + "ea549e18cb4023e660415206cf0bf0e5_generated_image.png",
  cheese: BASE + "9446dd6e272b35e7cd196fba9b36e59f_generated_image.png",
  bacon: BASE + "a6826b53b85f668406f5dfb6b0475cfe_generated_image.png",
  chicken: BASE + "8f4a5113ab366597f031d752d7977523_generated_image.png",
  mince: BASE + "b6a23ad1f94fa6ab4628f167deb6362b_generated_image.png",
  sausage: BASE + "7b65665757f7f5be661e3068acc827d3_generated_image.png",
  soda: BASE + "5cfd0e22a89ba98eb915c6650461629d_generated_image.png",
  chocolate: BASE + "e94281bf598aa3e81cb66d406766bf9e_generated_image.png",
  candy: BASE + "83d5a2499cba3787adb6846762261ac5_generated_image.png",
  // Fase 2: samme nøytrale bakgrunn, lyssetting og utsnitt som bildene over.
  // Matvarer vises løse eller i skål der det passer, drikke og pulver i nøytral
  // emballasje – aldri logo, tekst eller produktpåstand.
  feta: BASE + "bee38d5421458364b583e83933701f05_generated_image.png",
  goatcheese: BASE + "fd5f4aa5247e3a5af40d06554e02e3d0_generated_image.png",
  spreadcheese: BASE + "99f3cd094698e979deff0ec2a14588f5_generated_image.png",
  butter: BASE + "91994a08191334bd594080d7a5c103eb_generated_image.png",
  ribs: BASE + "761d30061ca8d377d399ccaa29b2e309_generated_image.png",
  steak: BASE + "4c5a390d5a539e730c4462271ca56f7d_generated_image.png",
  chips: BASE + "36602f1b7a7865284525390710a3c42b_generated_image.png",
  egg: BASE + "4547f60ef1411367d052eb286084b8f1_generated_image.png",
  milk: BASE + "488c169c67ae5dbeb639d0a399d3228a_generated_image.png",
  yogurt: BASE + "6876567f16960ae81748ab684e2e65cd_generated_image.png",
  pizza: BASE + "593a104336278bbc057dc9e7fe522200_generated_image.png",
  pasta: BASE + "a3a9d5bad3b9fbac93d5d6a9f7bdeb33_generated_image.png",
  energy: BASE + "25659aa84ea2bfaa02b0e8ab491cb6a5_generated_image.png",
  formula: BASE + "dfa04236ad412279740b70a4c6038192_generated_image.png",
};

export function illustrationImage(type) {
  return IMAGES[type] || null;
}

export default IMAGES;