// Chargement des scripts du site APRÈS l'affichage de la page (règle commune § 60, 10/12/2026).
// La page arrive déjà écrite dans sa langue (tools/pages_seo.mjs) ; les 16 scripts (≈ 600 Ko : textes des 20 langues, données des cartes)
// ne servent qu'aux gestes (langue, partage, lecteur de flyers, formulaire). Écrits dans la page, ils retardaient « page prête » :
// 7 s sur un téléphone moyen (11 à 24 s en ligne). Ajoutés ici par le script, ils se chargent pendant que le visiteur lit, dans l'ordre
// (async = false), sans bloquer l'affichage. Liste : attribut data-scripts (adresses depuis la racine du site) ; version = celle de ce fichier.
(function () {
  var moi = document.currentScript;
  if (!moi) return;
  var racine = moi.src.replace(/js\/charge\.js(\?.*)?$/, ""), v = (moi.src.match(/\?v=\w+/) || [""])[0];
  (moi.getAttribute("data-scripts") || "").split(/\s+/).forEach(function (f) {
    if (!f) return;
    var s = document.createElement("script");
    s.src = racine + f + v;
    s.async = false;
    document.body.appendChild(s);
  });
})();
