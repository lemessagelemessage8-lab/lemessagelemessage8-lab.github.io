// Tests du site « Le Message » : node tools/test_site.mjs  (aucune dépendance à installer)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lire = f => fs.readFileSync(path.join(racine, f), "utf8");
const require = createRequire(import.meta.url);
let echecs = 0;
const ok = (cond, texte) => { if (!cond) { echecs++; console.error("ÉCHEC : " + texte); } };

const html = lire("index.html");
const ADRESSE = "https://message.clicvia.com/";

// --- visibilité (règle commune § 8) ---
ok(/<header class="topbar">[\s\S]*id="share-head"[\s\S]*<\/header>/.test(html), "bouton « Partager » absent de l'en-tête");
ok(html.includes(`<link rel="canonical" href="${ADRESSE}">`), "adresse canonique absente");
const LANGUES = ["en", "fr", "es", "de", "it", "pt", "nl", "zh", "ja", "ko", "hi", "tr", "id", "ru", "vi", "th", "tl", "sv", "ro", "ca"];     // ni arabe ni ourdou : choix d'Ahmed (13/10/2026)
for (const l of LANGUES) ok(html.includes(`<option value="${l}"`), "langue " + l + " absente du choix de langue");   // 08/11/2026 : boutons de l'écran d'entrée supprimés
// 14/10/2026 (contrôle de visibilité, règle commune § 8) : pas de hreflang vers « ?lang= » (le serveur renvoie la même page :
// doublons pour Google) ; un seul titre h1 ; lien vers le portail clicvia.com ; clé IndexNow
for (const f of ["index.html", "paroles-du-prophete/index.html"]) ok(!/hreflang="[a-z-]+" href="[^"]*[?]lang=/.test(lire(f)), f + " : hreflang vers « ?lang= »");
ok((html.match(/<h1[\s>]/g) || []).length === 1, "il faut un seul titre h1 sur l'accueil");
ok(html.includes('href="https://clicvia.com/"'), "lien vers le portail clicvia.com absent");
ok(fs.existsSync(path.join(racine, "377f054ba9c5ed40d6796adc8d87d1e8.txt")), "clé IndexNow absente");
ok(html.includes("goatcounter.com/count"), "compteur de visites GoatCounter absent");
ok(html.includes(`og:image" content="${ADRESSE}assets/og-image-v2.jpg"`), "image d'aperçu de partage absente");
ok(fs.existsSync(path.join(racine, "assets/og-image-v2.jpg")), "fichier assets/og-image-v2.jpg absent");
const blocs = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
ok(blocs.some(b => b["@type"] === "FAQPage" && b.mainEntity.length >= 3), "questions-réponses pour Google (FAQPage) absentes");
ok(lire("CNAME").trim() === "message.clicvia.com", "fichier CNAME incorrect");

const robots = lire("robots.txt");
ok(robots.includes(`Sitemap: ${ADRESSE}sitemap.xml`), "robots.txt : ligne Sitemap absente");
for (const r of ["GPTBot", "ClaudeBot", "CCBot", "Bytespider"]) ok(robots.includes("User-agent: " + r), "robots.txt : " + r + " non interdit");
ok(!/User-agent: Googlebot[\s\S]{0,200}?Disallow: \/\s/.test(robots.split("# Robots d'IA")[0]), "robots.txt interdit Googlebot");
const plan = lire("sitemap.xml");
ok(plan.includes(`<loc>${ADRESSE}</loc>`), "sitemap.xml : accueil absent");
// VIS.3 (27/11/2026) : plan RÉDUIT = accueil, Paroles du Prophète et 5 thèmes (mêmes que PLAN_THEMES de tools/pages_seo.mjs), dans toutes les langues
const PLAN_THEMES = JSON.parse((lire("tools/pages_seo.mjs").match(/const PLAN_THEMES = (\[[^\]]*\])/) || [, "[]"])[1]);
const nbPlan = (plan.match(/<url>/g) || []).length;
ok(nbPlan >= 100 && nbPlan <= 160, `plan du site réduit (VIS.3) : ${nbPlan} adresses (100 à 160 attendues)`);
const pagesHorsPlan = [];
// 08/11/2026 : une adresse par langue (/en/, /es/… ; français à la racine) : plus aucune adresse « ?lang= » dans le plan du site
for (const l of LANGUES) if (l !== "fr") ok(plan.includes(`<loc>${ADRESSE}${l}/</loc>`), "sitemap.xml : page de la langue " + l + " absente");
ok(!plan.includes("?lang="), "sitemap.xml : adresse « ?lang= » (doublon pour Google)");

// --- textes : chaque langue a toutes les clés ---
globalThis.window = {};
require(path.join(racine, "js/config.js"));
for (const f of ["i18n", "i18n-plus", "i18n-asie", "i18n-paroles", "i18n-film", "i18n-monde-1", "i18n-monde-2", "i18n-monde-3", "i18n-monde-4", "i18n-ca", "versets", "paroles", "data", "data-plus", "data-monde"]) require(path.join(racine, "js/" + f + ".js"));
const T = window.I18N, D = window.SITE_DATA;
const cles = Object.keys(T.fr);
ok(LANGUES.every(l => T[l]) && Object.keys(T).length === LANGUES.length, "les langues du site ne sont pas celles attendues : " + Object.keys(T));
for (const l of Object.keys(T)) for (const c of [...LANGUES, "ar", "multi"]) ok(T[l].langNames[c], `nom de la langue ${c} absent en ${l}`);
for (const l of Object.keys(T)) for (const k of Object.keys(T.fr.kinds)) ok(T[l].kinds[k], `type ${k} absent en ${l}`);
for (const l of Object.keys(T)) ok(T[l].siteName === "The Message" && T[l].pageTitle.startsWith("The Message"), "le nom du site doit être « The Message » en " + l);
ok(html.includes('<span class="arabic">الرسالة</span>'), "nom arabe الرسالة absent de l'en-tête");
for (const l of Object.keys(T)) {
  for (const k of cles) ok(T[l][k] != null && (T[l][k] !== "" || k === "filmSearchLocal" || k === "filmFullLocal"),   // filmSearchLocal : vide quand le film n'est pas doublé dans la langue
    `texte « ${k} » absent en ${l}`);
  ok(T[l].themes.length === T.fr.themes.length, "nombre de thèmes différent en " + l);
}
for (const n of html.matchAll(/data-i18n(?:-list)?="(\w+)"/g)) ok(n[1] in T.fr, "clé de texte inconnue dans index.html : " + n[1]);

// --- versets : traduction officielle pour chaque langue, jamais une traduction maison (demande d'Ahmed) ---
const V = window.VERSETS;
for (const l of LANGUES) {
  ok(V[l] && /^https:\/\/quranenc\.com\//.test(V[l].url) && V[l].source, "traduction officielle du Coran absente en " + l);
  for (const r of ["21:107", "51:56", "112:1-4", "2:2", "68:4", "7:156", "49:13", "16:97", "17:23", "2:256", "16:125"]) ok(V[l] && V[l].versets[r] && V[l].versets[r].length > 8, `verset ${r} absent en ${l}`);
  ok(T[l].verseNote, "mention de la source des versets absente en " + l);
  ok(D.quran.some(i => i.officiel && i.lang === l && i.url === V[l].url), "Coran officiel absent de la section Coran en " + l);
}
ok(html.includes("js/versets.js") && html.includes("data-verse-note"), "versets officiels non branchés dans index.html");
// les 8 langues du 13/10/2026 : leurs versets sont ceux de la traduction officielle (jamais une traduction maison), dans les textes aussi
for (const l of ["tr", "id", "ru", "vi", "th", "tl", "sv", "ro"]) {
  ok(T[l].msgVerse === V[l].versets["21:107"] && T[l].basmala === V[l].basmala && T[l].footerVerse.startsWith(V[l].versets["16:125"]), "verset non officiel dans les textes en " + l);
  for (const th of T[l].themes) ok(Object.values(V[l].versets).includes(th.quote), `thème ${th.id} : verset non officiel en ${l}`);
  ok(["js/i18n-monde-1.js", "js/i18n-monde-4.js", "js/data-monde.js"].every(f => html.includes(f)) && lire("paroles-du-prophete/index.html").includes("js/i18n-monde-4.js"), "fichiers des 8 langues non branchés dans les pages");
}
ok(/V\[l\]|window\.VERSETS/.test(lire("js/app.js")), "app.js n'applique pas les versets officiels");

// --- page « Paroles du Prophète » : sources officielles, traductions maison clairement signalées ---
const page = lire("paroles-du-prophete/index.html"), P = window.PAROLES;
ok(/<header class="topbar">[\s\S]*id="share-head"[\s\S]*<\/header>/.test(page), "page Paroles : bouton « Partager » absent de l'en-tête");
ok(page.includes(`<link rel="canonical" href="${ADRESSE}paroles-du-prophete/">`) && page.includes("goatcounter.com/count"), "page Paroles : adresse canonique ou compteur absent");
ok(html.includes('href="paroles-du-prophete/"') && plan.includes(`<loc>${ADRESSE}paroles-du-prophete/</loc>`), "page Paroles absente du menu de l'accueil ou du plan du site");
for (const l of LANGUES) {
  ok(page.includes(`<option value="${l}"`), "page Paroles : langue " + l + " absente");
  ok(plan.includes(`<loc>${ADRESSE}${l === "fr" ? "" : l + "/"}paroles-du-prophete/</loc>`), "sitemap.xml : page Paroles absente en " + l);
  for (const r of [...P.plan.versets.marie, ...P.plan.versets.islam]) ok(P.langues[l].versets[r] && P.langues[l].versets[r].length > 20, `page Paroles : verset ${r} absent en ${l}`);
  for (const id of [...P.plan.hadiths.marie, ...P.plan.hadiths.islam]) {
    const h = P.langues[l].hadiths[id];
    ok(h && h.texte && h.source && /^https:\/\/hadeethenc\.com\//.test(h.url) && typeof h.officiel === "boolean", `page Paroles : hadith ${id} incomplet en ${l}`);
    if (h && h.officiel) ok(h.url.includes("/" + (l === "ca" ? "es" : l) + "/"), `hadith ${id} : lien officiel dans une autre langue en ${l}`);   // catalan : officiel castillan
  }
}
ok(lire("js/page-paroles.js").includes("pUnofficial"), "page Paroles : la mention « traduction non officielle » n'est plus affichée");

// --- les thèmes ne citent plus de parole du Prophète traduite par nous (elles sont sur la page dédiée, avec leurs sources) ---
for (const l of LANGUES) for (const th of T[l].themes) if (["prophet", "woman", "parents"].includes(th.id)) ok(!th.text.includes("ﷺ") && th.text.length > 8, `thème ${th.id} : parole du Prophète non sourcée en ${l}`);

// --- le film : film complet gratuit (demande d'Ahmed), bande-annonce officielle, recherche par langue ---
const C = window.SITE_CONFIG;
ok(html.includes('id="film"') && html.includes('href="#film"') && html.includes("js/i18n-film.js"), "section « Le film » absente de l'accueil ou du menu");
ok(html.includes('id="film-full"') && html.includes('id="film-trailer"'), "boutons du film absents");
ok(/^[\w-]{11}$/.test(C.filmTrailerId) && C.filmFull && /^[\w-]{11}$/.test(C.filmFull.en) && C.filmSearch.en, "réglages du film incomplets dans js/config.js");
ok(!/justwatch|amazon\.|apple\.com/.test(html + lire("js/config.js")), "lien payant pour le film : Ahmed veut un lien gratuit");

// --- données : fichiers des flyers présents, descriptions dans les 4 langues, liens en https ---
// 25/10/2026 (Ahmed) : chaque page de chaque flyer porte le tampon « message.clicvia.com » + QR code (tools/flyers.py,
// à partir des originaux du dépôt privé) ; tampons.json = fichiers tamponnés et leur taille : un fichier remplacé sans
// tampon (taille différente) ou un flyer ajouté sans passer par l'outil est refusé
const tampons = JSON.parse(lire("flyers/tampons.json"));
for (const f of D.flyers) {
  for (const k of ["pdf", "front", "back"]) ok(fs.existsSync(path.join(racine, f[k])), "fichier absent : " + f[k]);
  ok(fs.existsSync(path.join(racine, f.front.replace(/\.jpg$/, "-mini.jpg"))), "vignette absente : " + f.front);
  const pages = f.pages || [f.front, f.back];
  ok(pages[0] === f.front && pages[1] === f.back, "flyer " + f.id + " : pages[0]/pages[1] doivent être le recto et le verso");
  for (const fic of [f.pdf, ...pages, f.front.replace(/\.jpg$/, "-mini.jpg"), f.back.replace(/\.jpg$/, "-mini.jpg")]) {
    ok(fs.existsSync(path.join(racine, fic)), "page de flyer absente : " + fic);
    const nom = path.basename(fic);
    ok(tampons[nom] && fs.existsSync(path.join(racine, fic)) && fs.statSync(path.join(racine, fic)).size === tampons[nom],
       "flyer sans tampon message.clicvia.com (lancer python tools/flyers.py " + f.id + ") : " + nom);
  }
}
ok(/function carteFlyer\(/.test(lire("js/app.js")) && /flyer-langue/.test(lire("js/app.js")) && /\.flyer-langue/.test(lire("css/style.css")),
   "flyers : rangement par langue (un titre par langue) absent");
for (const l of Object.keys(T)) ok((String(T[l].prevPage || T.en.prevPage).match(/1/g) || []).length === 1 && (String(T[l].nextPage || T.en.nextPage).match(/2/g) || []).length === 1, "prevPage/nextPage (" + l + ") : un seul chiffre, remplacé par la page voisine");
for (const l of Object.keys(T)) ok((String(T[l].pageOf || T.en.pageOf).match(/2/g) || []).length === 1, "pageOf (" + l + ") : un seul « 2 » (le total, remplacé par le nombre de pages)");
// RÈGLE D'AHMED (25/10/2026) : tout flyer proposé au téléchargement est IMPRIMABLE sur A4 recto-verso : le PDF proposé est la
// version « -a4 » de tools/flyers.py, exactement 2 feuilles A4 paysage (842 × 595) ; dépliant de 6 panneaux = 3 panneaux par face
for (const f of D.flyers) {
  ok(/-a4\.pdf$/.test(f.pdf), "flyer " + f.id + " : le PDF proposé n'est pas la version A4 à imprimer (tools/flyers.py)");
  const pdf = fs.readFileSync(path.join(racine, f.pdf), "latin1");
  ok((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length === 2 && (pdf.match(/MediaBox\s*\[\s*0 0 842 595\s*\]/g) || []).length === 2, "flyer " + f.id + " : le PDF A4 doit avoir 2 feuilles A4 paysage");
  // dépliant (26/10/2026) : vignettes et début du lecteur = les 2 feuilles A4 (sinon les 6 panneaux en hauteur font croire à un autre format)
  if ((f.pages || []).some(p => /-p6\.jpg$/.test(p))) {
    ok(/-a4-1\.jpg$/.test(f.front) && /-a4-2\.jpg$/.test(f.back) && f.pages[0] === f.front && f.pages[1] === f.back, "flyer " + f.id + " : les vignettes doivent montrer les 2 feuilles A4");
    for (const p of f.pages.concat([f.front.replace(".jpg", "-mini.jpg"), f.back.replace(".jpg", "-mini.jpg")])) ok(fs.existsSync(path.join(racine, p)), "image absente : " + p);
  }
}
// allemand (26/10/2026) : versets du Coran dans la traduction OFFICIELLE de Bubenheim (tools/flyers_traduits.py)
ok(D.flyers.filter(f => f.lang === "de").length >= 10 && D.flyers.filter(f => f.lang === "de").every(f => /Bubenheim/.test(f.desc.de)), "flyers allemands : 10, versets officiels (Bubenheim)");
ok(/function pagesDe\(/.test(lire("js/app.js")) && /showPage\(vPage \+ 1\)/.test(lire("js/app.js")), "lecteur de flyer : toutes les pages (pas seulement recto/verso)");
for (const s of ["flyers", "quran", "media", "links"]) for (const i of D[s]) {
  for (const l of Object.keys(T)) ok(i.descKey ? T[l][i.descKey] : (i.desc && i.desc[l]), `description absente en ${l} : ${i.name || i.id}`);
  if (i.title) for (const l of Object.keys(T)) ok(i.title[l], `titre absent en ${l} : ${i.id}`);
  for (const u of Object.values(i.localUrl || {})) ok(/^https:\/\//.test(u), "lien non sécurisé : " + u);
  if (i.url) ok(/^https:\/\//.test(i.url), "lien non sécurisé : " + i.url);
}
ok(D.links.some(i => i.url === "https://mosquees.clicvia.com/"), "lien vers le site Mosquées absent des liens utiles");
ok(/^[^@\s]+@[^@\s]+\.[a-z]+$/.test(window.SITE_CONFIG.contactEmail) && !/exemple/.test(window.SITE_CONFIG.contactEmail), "adresse de contact non réglée");

// --- formulaire de contact : e-mail obligatoire et confirmation claire dans la carte (demande d'Ahmed, 15/10/2026) ---
ok(/<input name="email" type="email" autocomplete="email" required>/.test(html), "contact : l'e-mail doit être obligatoire (required)");
const appJs = lire("js/app.js");
// 26/10/2026 (Ahmed) : les messages vont à la boîte du site (FormSubmit) ; secours Formspree commun si FormSubmit refuse
ok(/formEndpoint: "https:\/\/formsubmit\.co\/ajax\/lemessagelemessage8@gmail\.com"/.test(lire("js/config.js")) && /formBackup: "https:\/\/formspree\.io\/f\/mwlpakqj"/.test(lire("js/config.js")) && /name="site" value="The Message"/.test(html), "contact : envoi vers lemessagelemessage8@gmail.com (FormSubmit) avec secours Formspree");
ok(/CFG\.formBackup/.test(lire("js/app.js")) && /j\.success === "false"/.test(lire("js/app.js")), "contact : le secours doit prendre le relais quand FormSubmit refuse");
for (const f of ["index.html", "paroles-du-prophete/index.html"]) ok(/connect-src[^;]*https:\/\/formsubmit\.co/.test(lire(f)), f + " : formsubmit.co absent de la politique de sécurité");
ok(/t\("fEmailErr"\)/.test(appJs) && /function merci\(/.test(appJs) && /form\.hidden = true/.test(appJs), "contact : contrôle de l'e-mail et confirmation dans la carte absents de js/app.js");
const i18nTout = fs.readdirSync(path.join(racine, "js")).filter(n => /^i18n.*\.js$/.test(n)).map(n => lire("js/" + n)).join("\n");
for (const k of ["fEmailErr", "fReply", "fAnother"]) ok((i18nTout.match(new RegExp(k + ': "', "g")) || []).length === LANGUES.length, `contact : texte ${k} absent d'une des ${LANGUES.length} langues`);
ok(!/fEmail: "[^"]*(optional|facultati|opcional|isteğe|opsional|необязательно|không bắt buộc|ไม่บังคับ|opsyonal|frivilligt|opțional|optioneel|任意|选填|선택|वैकल्पिक)/.test(i18nTout), "contact : un libellé dit encore « e-mail facultatif »");
// catalan (26/10/2026) : aucune traduction officielle en catalan -> versets de la traduction officielle castillane, jamais traduits par nous
ok(window.VERSETS.ca && window.VERSETS.ca.url === window.VERSETS.es.url && JSON.stringify(window.VERSETS.ca.versets) === JSON.stringify(window.VERSETS.es.versets), "catalan : les versets doivent être ceux de la traduction officielle castillane");
ok(T.ca.themes.every((th, i) => th.quote === T.es.themes[i].quote) && /castell/.test(T.ca.verseNote), "catalan : citations des thèmes = versets officiels castillans, et la note doit le dire");

// --- 08/11/2026 : pages lisibles par Google (tools/pages_seo.mjs) ---
import { execFileSync } from "node:child_process";
try { execFileSync(process.execPath, [path.join(racine, "tools/pages_seo.mjs"), "--verifier"], { stdio: "pipe" }); }
catch (e) { ok(false, "pages fabriquées pas à jour : lancer « node tools/pages_seo.mjs » puis renvoyer\n" + String(e.stderr || "").slice(0, 600)); }
ok(!html.includes('id="welcome"') && !appJs.includes("enter-music"), "l'écran d'entrée « avec musique » doit rester supprimé (contenu visible tout de suite)");
ok(!/^\s*tag\.src = "https:\/\/www\.youtube\.com\/iframe_api";\s*$/m.test(appJs.split("function playMusic")[0]), "le lecteur YouTube ne doit se charger qu'au clic sur ♪");
require(path.join(racine, "js/pages.js"));
const SLUGS = window.SITE_PAGES.themes;
const dossierL = l => (l === "fr" ? "" : l + "/");
const sansScriptEnLigne = h => ![...h.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].some(m => !/application\/ld\+json/.test(m[1]));
for (const l of LANGUES) {
  for (const [f, canon] of [[dossierL(l) + "index.html", dossierL(l)], [dossierL(l) + "paroles-du-prophete/index.html", dossierL(l) + "paroles-du-prophete/"]]) {
    const h = lire(f);
    ok(new RegExp(`<html lang="${l === "zh" ? "zh-Hans" : l}" data-lang="${l}"`).test(h), f + " : langue de la page");
    ok(h.includes(`<link rel="canonical" href="${ADRESSE}${canon}">`), f + " : adresse canonique");
    ok((h.match(/<link rel="alternate" hreflang=/g) || []).length === LANGUES.length + 1, f + " : liens hreflang (20 langues + x-default)");
    ok(!/data-i18n="(?!filmSearchLocal|filmFullLocal)\w+"[^>]*><\//.test(h), f + " : texte vide (pas écrit dans le HTML)");
    ok(sansScriptEnLigne(h), f + " : script en ligne (bloqué par la politique de sécurité)");
    // § 60 (10/12/2026) : page prête <= 5 s au téléphone -> aucun script qui bloque l'affichage, sauf le petit js/charge.js qui ajoute
    // les autres APRÈS (7 s -> 3 s mesurés) ; chaque fichier de sa liste data-scripts existe
    const bloquants = [...h.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].filter(m => !/\b(async|defer)\b|type="module"/.test(m[0]) && !/js\/charge\.js\?/.test(m[1]));
    ok(!bloquants.length, f + " : script qui bloque l'affichage (§ 60, passer par js/charge.js) : " + bloquants.map(m => m[1]).join(", "));
    const liste = (h.match(/js\/charge\.js\?v=\w+" data-scripts="([^"]+)"/) || [, ""])[1].split(/\s+/).filter(Boolean);
    ok(liste.length >= 10 && liste.every(x => fs.existsSync(path.join(racine, x))) && liste.at(-1) === (f.includes("paroles") ? "js/page-paroles.js" : "js/app.js"), f + " : liste des scripts de js/charge.js incomplète ou fichier absent");
    ok(h.includes('class="langues-pied"') && h.includes("goatcounter.com/count"), f + " : liens vers les autres langues ou compteur absents");
  }
  ok((lire(dossierL(l) + "index.html").match(/class="card theme-card"/g) || []).length === T[l].themes.length, l + " : thèmes absents du HTML de l'accueil");
  if (SLUGS) for (const th of T[l].themes) {
    const u = dossierL(l) + SLUGS[l][th.id] + "/";
    ok(fs.existsSync(path.join(racine, u, "index.html")), "page du thème absente : " + u);
    ok(plan.includes(`<loc>${ADRESSE}${u}</loc>`) === PLAN_THEMES.includes(th.id), "plan du site réduit (VIS.3) : thème " + th.id + (PLAN_THEMES.includes(th.id) ? " absent du plan : " : " dans le plan alors qu'il n'y est pas gardé : ") + u);
    pagesHorsPlan.push(u);
  }
}
for (const f of D.flyers) {
  const u = dossierL(f.lang) + "flyer/" + f.id + "/", h = fs.existsSync(path.join(racine, u, "index.html")) ? lire(u + "index.html") : "";
  ok(h, "page du flyer absente : " + u);
  ok(!plan.includes(`<loc>${ADRESSE}${u}</loc>`), "plan du site réduit (VIS.3) : flyer dans le plan : " + u);
  pagesHorsPlan.push(u);
  ok(h.includes(`href="${"../".repeat(u.split("/").filter(Boolean).length)}${f.pdf}"`), u + " : bouton PDF");
  ok(sansScriptEnLigne(h), u + " : script en ligne");
}
const textes = JSON.parse(lire("tools/flyers_textes.json"));
for (const id of Object.keys(textes)) { const f = D.flyers.find(x => x.id === id); ok(f && lire(dossierL(f.lang) + "flyer/" + id + "/index.html").includes('class="texte-flyer"'), "texte du flyer absent de sa page : " + id); }
ok(Object.keys(textes).length >= 30, "textes des dépliants (tools/flyers_textes.json) incomplets");

// Titres et descriptions de TOUTES les pages du plan du site : longueurs que Google affiche (contrôle SEO commun ; 15 défauts
// trouvés le 16/11/2026 : descriptions d'accueil de 174 à 209 caractères, titres de flyers de 72 à 80) — pages_seo.mjs : court()
const deco = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
for (const u of [...new Set([...[...plan.matchAll(/<loc>https:\/\/message\.clicvia\.com\/([^<]*)<\/loc>/g)].map(m => m[1]), ...pagesHorsPlan])]) {   // pages du plan ET pages hors du plan réduit (ouvertes à Google)
  const f = (u.endsWith("/") || !u ? u : u + "/") + "index.html";
  if (!fs.existsSync(path.join(racine, f))) continue;
  const h = lire(f);
  const titre = deco((h.match(/<title>([^<]*)<\/title>/) || [, ""])[1]);
  const desc = deco((h.match(/<meta name="description" content="([^"]*)"/) || [, ""])[1]);
  ok(titre.length > 0 && titre.length <= 60, `/${u} : titre de ${titre.length} caractères (60 au plus)`);
  ok(desc.length > 0 && desc.length <= 155, `/${u} : description de ${desc.length} caractères (155 au plus)`);
}

// LANGUES.LIENS (10/12/2026, contrôle commun « outils visibilite/liens_langues.py » de projets-ahmed) : Bing prend hreflang comme un simple indice.
// Chaque page fabriquée (accueil, Paroles, thèmes, flyers) : <meta http-equiv="content-language"> = <html lang> ; un vrai lien <a hreflang> vers
// chaque autre langue du <head> ; titre <= 60 et description 40-155, sans « … » ; plan du site : xhtml:link = exactement les hreflang du <head>.
{
  const fichiers = [];
  const parcourir = d => { for (const n of fs.readdirSync(path.join(racine, d), { withFileTypes: true })) {
    if (n.isDirectory() && !n.name.startsWith(".") && !["node_modules", "tools", "flyers", "assets", "css", "js"].includes(n.name)) parcourir(d ? d + "/" + n.name : n.name);
    else if (n.name === "index.html") fichiers.push(d ? d + "/" + n.name : n.name); } };
  parcourir("");
  const defauts = [];
  const enTete = {};
  for (const f of fichiers) {
    const h = lire(f);
    if (!h.includes("data-racine=")) continue;
    const lang = (h.match(/<html lang="([^"]+)"/) || [])[1];
    const cl = (h.match(/<meta http-equiv="content-language" content="([^"]+)"/) || [])[1];
    if (!cl || cl !== lang) defauts.push(`${f} : content-language ${cl || "absent"} (html lang ${lang})`);
    const titre = deco((h.match(/<title>([^<]*)<\/title>/) || [, ""])[1]);
    const desc = deco((h.match(/<meta name="description" content="([^"]*)"/) || [, ""])[1]);
    if (!titre || titre.length > 60 || /…|\.\.\./.test(titre)) defauts.push(`${f} : titre de ${titre.length} car. (60 au plus, sans « … ») « ${titre} »`);
    if (desc.length < 40 || desc.length > 155 || /…$|\.\.\.$/.test(desc)) defauts.push(`${f} : description de ${desc.length} car. (40 à 155, sans « … »)`);
    const r = (h.match(/data-racine="([^"]*)"/) || [, ""])[1];
    const canon = (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
    const tous = [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)];
    if (canon) enTete[canon] = tous.map(m => m[1] + " " + m[2]).sort().join("|");
    const corps = h.split("</head>")[1] || "";
    for (const [, hl, url] of tous) {
      if (hl === "x-default" || url === canon) continue;
      const rel = r + url.slice(ADRESSE.length);
      if (!corps.includes(`<a href="${rel}" hreflang="${hl}"`)) defauts.push(`${f} : pas de lien <a hreflang="${hl}"> vers ${url} dans la page`);
    }
  }
  ok(fichiers.length > 200 && !defauts.length, `LANGUES.LIENS : ${defauts.length} défaut(s) — relancer node tools/pages_seo.mjs :\n   ${defauts.slice(0, 8).join("\n   ")}`);
  ok(plan.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'), "LANGUES.LIENS : sitemap.xml sans xmlns:xhtml");
  const mauvaisPlan = [...plan.matchAll(/<url><loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)].filter(([, loc, x]) =>
    [...x.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map(m => m[1] + " " + m[2]).sort().join("|") !== enTete[loc]).map(m => m[1]);
  ok(!mauvaisPlan.length, `LANGUES.LIENS : xhtml:link du plan différents des hreflang du <head> : ${mauvaisPlan.slice(0, 5).join(", ")}`);
}

// --- Page 404 du site + liens Confidentialité / Conditions d'utilisation en bas de CHAQUE page (17/11/2026, règle commune § 58 ; § 55 : test qui bloque) ---
// pages communes de clicvia.com en fr, ar et en : la page française pointe vers /confidentialite/ et /conditions/, toutes les autres langues vers /en/…
ok(fs.existsSync(path.join(racine, "404.html")) && fs.existsSync(path.join(racine, "404.js")) && /src="\/404\.js"/.test(lire("404.html")) && /Recherche de la page/.test(lire("404.js")),
  "page 404 du site absente (python \"outils communs/page-404/installer.py\" . \"The Message\" \"#0f3b2e\", dépôt projets-ahmed)");
{
  const pages = [];
  const parcourir = d => { for (const n of fs.readdirSync(path.join(racine, d))) { const r = d ? d + "/" + n : n;
    if (["node_modules", "tools", ".git", ".github"].includes(n)) continue;
    if (fs.statSync(path.join(racine, r)).isDirectory()) parcourir(r); else if (n === "index.html") pages.push(r); } };
  parcourir("");
  const sans = pages.filter(p => { const h = lire(p), pied = (h.match(/<footer[\s\S]*?<\/footer>/) || [""])[0];
    const l = (h.match(/<html[^>]*data-lang="([a-z]+)"/) || h.match(/<html[^>]*lang="([a-z]+)/) || [, "fr"])[1];
    const pre = l === "fr" ? "" : "en/";
    return !pied.includes(`href="https://clicvia.com/${pre}confidentialite/"`) || !pied.includes(`href="https://clicvia.com/${pre}conditions/"`); });
  ok(pages.length > 200 && !sans.length, `pied de page sans les liens Confidentialité + Conditions d'utilisation (${sans.length} page(s) sur ${pages.length}) : ${sans.slice(0, 5).join(", ")} — relancer node tools/pages_seo.mjs`);
  const vignettes = fs.readdirSync(path.join(racine, "flyers")).filter(n => n.endsWith("-mini.jpg") && fs.statSync(path.join(racine, "flyers", n)).size > 90 * 1024);
  ok(!vignettes.length, `vignettes de flyers trop lourdes (plus de 90 Ko, tools/flyers.py les fait en 80 Ko) : ${vignettes.slice(0, 5).join(", ")}`);
}

// Règle commune § 73 (28/11/2026) et décision d'Ahmed du 29/11 : une page = UNE langue, titres compris ; le site n'a pas de page arabe,
// donc aucun titre ni description ne contient d'écriture arabe (le nom « رسالة الإسلام » était ajouté à la fin des titres des 19 langues).
{
  const fichiers = [];
  const parcourir = d => { for (const n of fs.readdirSync(path.join(racine, d), { withFileTypes: true })) {
    if (n.isDirectory() && !n.name.startsWith(".") && n.name !== "node_modules" && n.name !== "tools") parcourir(path.join(d, n.name));
    else if (n.name === "index.html") fichiers.push(path.join(d, n.name)); } };
  parcourir("");
  const arabe = /[؀-ۿ]/;
  const mauvais = fichiers.filter(f => { const h = fs.readFileSync(path.join(racine, f), "utf8");
    const titre = (h.match(/<title>([^<]*)<\/title>/) || [, ""])[1], desc = (h.match(/<meta name="description" content="([^"]*)"/) || [, ""])[1];
    return arabe.test(titre) || arabe.test(desc); });
  ok(fichiers.length > 200 && !mauvais.length, `§ 73 : titre ou description en écriture arabe sur une page d'une autre langue : ${mauvais.slice(0, 5).join(", ")}`);
  for (const f of fs.readdirSync(path.join(racine, "js")).filter(f => f.endsWith(".js")))
    ok(!/pageTitle:\s*"[^"]*[؀-ۿ]/.test(fs.readFileSync(path.join(racine, "js", f), "utf8")), `§ 73 : pageTitle en écriture arabe dans js/${f}`);
}

// clicvia-ds (§ 91, lot 5 du 17/12/2026, Ahmed : « continue avec les lots 2 à 5 », police commune Figtree) + MODE SOMBRE (§ 65) :
// module commun AVANT css/style.css (même ?v=) sur TOUTES les pages fabriquées, <html class="ds">, plus aucun Google Fonts (CSP font-src 'self'),
// --p = vert du site + version sombre, polices et arrondis du module, pied signé Clicvia
{ const pages = []; const voir = d => { for (const n of fs.readdirSync(path.join(racine, d), { withFileTypes: true })) {
    const rel = d ? d + "/" + n.name : n.name;
    if (n.isDirectory() && !/^(node_modules|\.git|assets|flyers?|js|css|tools)$/.test(n.name)) voir(rel);
    else if (n.name === "index.html") pages.push(rel); } }; voir("");
  const mal = pages.filter(f => { const h = lire(f); return !/<html [^>]*class="ds"/.test(h) || /fonts\.(googleapis|gstatic)\.com/.test(h) || !/font-src 'self'/.test(h)
    || !/<link rel="stylesheet" href="[./]*assets\/clicvia-ds\/clicvia-ds\.css\?v=(\w+)">\n  <link rel="stylesheet" href="[./]*css\/style\.css\?v=\1">/.test(h); });
  ok(pages.length > 200 && mal.length === 0, `clicvia-ds (§ 91) : module avant style.css, <html class="ds">, police hébergée, aucun Google Fonts (${mal.slice(0, 3).join(", ")})`);
  const css = lire("css/style.css");
  ok(/--p: #0f3b2e/.test(css) && /prefers-color-scheme: dark\) \{\s*:root \{ --fond-page: #/.test(css) && !/Cormorant|Source Sans/.test(css) && /\.arabic \{ font-family: var\(--ds-police-coran\)/.test(css) && !/fonts\.googleapis/.test(css) && !/border-radius: ?(?![24]px)\d+px/.test(css)
    && ["clicvia-ds.css", "fonts/figtree-latin.woff2", "fonts/noto-kufi-arabic.woff2", "fonts/amiri-arabic-400.woff2", "fonts/amiri-arabic-700.woff2"].every(f => fs.existsSync(path.join(racine, "assets/clicvia-ds", f))),
    "clicvia-ds (§ 91) + sombre (§ 65) : --p du site et sa version sombre, polices et arrondis du module");
  ok(/class="ds-signature" href="https:\/\/clicvia\.com\/"/.test(html), "clicvia-ds (§ 91) : pied signé Clicvia"); }

console.log(echecs ? `\n${echecs} échec(s)` : "Tous les tests passent.");
process.exit(echecs ? 1 : 0);
