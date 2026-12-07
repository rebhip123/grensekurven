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
};

export function illustrationImage(type) {
  return IMAGES[type] || null;
}

export default IMAGES;