// Outil « Mon téléphone » (application Android, session 11) : note et conseils, méthode DFMM-SCORE-1.0-provisoire.
// Les puces viennent de la migration 0065 (mêmes lignes que la vraie base), les exemples de 15_DFMM_SCORING.md.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const L = require('../js/regles.js');

const sql = fs.readFileSync(__dirname + '/../supabase/migrations/0065_telephones_tables.sql', 'utf8');
const RE = /^  \('([A-Za-z0-9-]+)', '[^']*', '([^']+)', (?:'[^']*'|null), (?:\d+|null), (?:array\[([^\]]*)\]::text\[\]|'\{\}'), '([^']*)', '([^']*)', (true|false), (\d+|null), [^,]+, [^,]+, [^,]+, '(\w+)', '[^']*', '(\w)', '(\w)'/;
const puces = sql.split('\n').map(l => RE.exec(l)).filter(Boolean).map(m => ({
  id: m[1], nom: m[2], codes: m[3] ? m[3].split(',').map(x => x.trim().replace(/'/g, '')) : [], coeurs: m[4], gpu: m[5],
  arm64: m[6] === 'true', note_soc: m[7] === 'null' ? null : +m[7], nature_note: m[8], confiance_carac: m[9], confiance_note: m[10]
}));
const exigences = [
  ['android_version', 'minimum', '7.1'], ['android_version', 'recommended', '10'], ['ram_physical', 'minimum', '3'], ['ram_physical', 'recommended', '8'],
  ['storage_free', 'minimum', '7'], ['storage_free', 'recommended', '15'], ['soc_reference', 'minimum', 'QC-SD450'], ['soc_reference', 'recommended', 'QC-SD865'],
  ['min_sdk_apk', 'technique', '24'], ['abi', 'technique', 'arm64-v8a'], ['storage_free', 'minimum', '26', 'a_verifier']
].map(([type, niveau, valeur, statut]) => ({ type, niveau, valeur, statut: statut || 'retenu' }));
const reglages = [{ id: 'P07', categorie: 'Confortable', profil: 'equilibre' }, { id: 'P06', categorie: 'Confortable', profil: 'fluidite' }, { id: 'P03', categorie: 'Jouable', profil: 'fluidite' }];
// Migration 0068 : code de plateforme SM6150 ajouté aux Snapdragon 730, 730G et 732G.
const m68 = fs.readFileSync(__dirname + '/../supabase/migrations/0068_telephones_code_sm6150.sql', 'utf8');
const ids68 = /where id in \(([^)]*)\)/.exec(m68)[1].match(/'[^']+'/g).map(x => x.replace(/'/g, ''));
puces.filter(p => ids68.includes(p.id)).forEach(p => p.codes.push('SM6150'));
const base = L.telBase(puces, exigences, reglages);
const Go = 1073741824;
const tel = o => Object.assign({ sdk: 35, abis: ['arm64-v8a', 'armeabi-v7a'], ramTotale: 7.45 * Go, stockageLibre: 60e9 }, o);

test('les 309 puces de la migration sont lues', () => {
  assert.strictEqual(puces.length, 309);
  assert.strictEqual(base.puces['QC-SD450'].note, 15);
});

test('seuils tirés des références officielles retenues (10, 52, 75)', () => {
  const s = L.telSeuils(base);
  assert.deepStrictEqual([s.jouable, s.confortable, s.excellent, s.socMin], [10, 52, 75, 15]);
});

test('classe de RAM : jamais la RAM virtuelle, capacité commerciale la plus proche', () => {
  assert.strictEqual(L.telClasseRam(11.15 * Go), 12);
  assert.strictEqual(L.telClasseRam(2.8 * Go), 3);
  assert.strictEqual(L.telClasseRam(5.5 * Go), 6);
  assert.strictEqual(L.telClasseRam(null), null);
  assert.strictEqual(L.telNoteTel(39, 6), 38);
});

test('téléphone de Katana : Dimensity 9000 reconnu par son nom, 12 Go, « Confortable »', () => {
  const r = L.telEvaluer(tel({ socModele: 'MT6983Z/CZA', hardware: 'mt6983', gpu: 'Mali-G710 MC10', frequences: [3050000, 2850000, 1800000], coeurs: 8, ramTotale: 11.15 * Go }), base);
  assert.strictEqual(r.identification.nom, 'Dimensity 9000');
  assert.strictEqual(r.identification.statut, 'identifie');
  assert.deepStrictEqual(r.plage, [72, 72]);
  assert.strictEqual(r.categorie, 'Confortable');
  assert.deepStrictEqual(r.reglages.map(x => x.id), ['P06', 'P07']);
});

test('code seul mt6983 (Android 11 et moins) : départagé par la fréquence', () => {
  const r = L.telEvaluer(tel({ hardware: 'mt6983', frequences: [3200000, 2850000, 1800000], ramTotale: 11.15 * Go }), base);
  assert.strictEqual(r.identification.nom, 'Dimensity 9000+');
});

test('Helio G99 et 6 Go (exemple 1 de la méthode) : 38, « Jouable »', () => {
  const r = L.telEvaluer(tel({ socModele: 'MT6789V/CD', hardware: 'mt6789', ramTotale: 5.6 * Go }), base);
  assert.strictEqual(r.identification.nom, 'Helio G99');
  assert.deepStrictEqual(r.plage, [38, 38]);
  assert.strictEqual(r.categorie, 'Jouable');
  // Code seul : Helio G99, G100 et G200 possibles, la note la plus basse compte.
  const v = L.telEvaluer(tel({ hardware: 'mt6789', ramTotale: 5.6 * Go }), base);
  assert.strictEqual(v.identification.statut, 'ambigu');
  assert.deepStrictEqual(v.plage, [38, 39]);
  assert.strictEqual(v.categorie, 'Jouable');
});

test('Snapdragon 865 et 8 Go : 60 mais Android 9 limite à « Jouable »', () => {
  const r = L.telEvaluer(tel({ hardware: 'qcom', plateforme: 'kona', socModele: 'SM8250', frequences: [2841600, 2419200, 1804800], sdk: 28, ramTotale: 7.4 * Go }), base);
  assert.deepStrictEqual(r.plage, [60, 60]);
  assert.strictEqual(r.categorie, 'Jouable');
  assert.ok(r.raisons.some(x => x.code === 'ANDROID_REC'));
});

test('deuxième téléphone relevé (HONOR, Android 8.1) : Snapdragon 660 par la plateforme, 30, « Jouable »', () => {
  // Valeurs copiées par Katana le 20/12/2026 ; fréquences bridées par le fabricant (1,96 GHz au lieu de 2,2) : sans effet, un seul candidat.
  const r = L.telEvaluer(tel({ sdk: 27, abis: ['arm64-v8a', 'armeabi-v7a', 'armeabi'], hardware: 'qcom', plateforme: 'sdm660', cpuinfo: 'Qualcomm Technologies, Inc SDM660',
    gpu: 'Adreno (TM) 512', frequences: [1960000, 1840000], coeurs: 8, ramTotale: 5.59 * Go, stockageLibre: 49.85e9 }), base);
  assert.strictEqual(r.identification.nom, 'Snapdragon 660');
  assert.strictEqual(r.identification.statut, 'identifie');
  assert.strictEqual(r.identification.methode, 'plateforme');
  assert.deepStrictEqual(r.plage, [30, 30]);
  assert.strictEqual(r.categorie, 'Jouable');
  assert.ok(!r.raisons.some(x => x.type === 'limite' || x.type === 'bloquant'));
});

test('troisième téléphone relevé (realme, Android 13) : code MT6833 partagé, même note, 38, « Jouable »', () => {
  // Valeurs copiées par Katana le 20/12/2026. MT6833 = Dimensity 700 ou 6020 (même note, même puce graphique) : les deux noms sont montrés.
  const r = L.telEvaluer(tel({ sdk: 33, abis: ['arm64-v8a', 'armeabi-v7a', 'armeabi'], socModele: 'MT6833', hardware: 'mt6833', plateforme: 'mt6833', carte: 'k6833v1_64_k419',
    cpuinfo: 'MT6833', gpu: 'Mali-G57 MC2', frequences: [2200000, 2000000], coeurs: 8, ramTotale: 7.46 * Go, stockageLibre: 36.3e9 }), base);
  assert.strictEqual(r.identification.statut, 'identifie');
  assert.deepStrictEqual(r.identification.candidats.sort(), ['MT-D6020', 'MT-D700']);
  assert.strictEqual(r.identification.nom, 'Dimensity 700 ou Dimensity 6020');
  assert.deepStrictEqual(r.plage, [38, 38]);
  assert.strictEqual(r.categorie, 'Jouable');
  assert.ok(!r.raisons.some(x => x.type === 'limite' || x.type === 'bloquant'));
});

test('quatrième téléphone relevé (POCO, Android 12) : Snapdragon 732G, 40, « Incompatible » à cause du stockage plein', () => {
  // Valeurs copiées par Katana le 20/12/2026 : nom « SM7150 » sans variante, départagé par la fréquence (2,3 GHz) ; 4,32 Go libres sur 7 demandés.
  const d = { sdk: 31, abis: ['arm64-v8a', 'armeabi-v7a', 'armeabi'], socModele: 'SM7150', hardware: 'qcom', plateforme: 'sm6150', carte: 'surya',
    cpuinfo: 'Qualcomm Technologies, Inc SDMMAGPIE', gpu: 'Adreno (TM) 618', frequences: [2300000, 1800000], coeurs: 8, ramTotale: 5.5 * Go, stockageLibre: 4.32e9 };
  const r = L.telEvaluer(tel(d), base);
  assert.strictEqual(r.identification.nom, 'Snapdragon 732G');
  assert.deepStrictEqual(r.plage, [40, 40]);
  assert.strictEqual(r.categorie, 'Incompatible');
  assert.deepStrictEqual(r.raisons.filter(x => x.type !== 'info').map(x => x.type + ':' + x.code), ['corrigeable:STOCKAGE']);
  // Jeu déjà installé (case cochée) : la place qu'il occupe n'est pas demandée en plus, « Jouable ».
  const j = L.telEvaluer(tel(Object.assign({}, d, { jeuInstalle: true })), base);
  assert.strictEqual(j.categorie, 'Jouable');
  assert.ok(j.raisons.some(x => x.code === 'JEU_INSTALLE' && x.type === 'info') && !j.raisons.some(x => x.code === 'STOCKAGE'));
  // Place libérée : « Jouable ».
  assert.strictEqual(L.telEvaluer(tel(Object.assign({}, d, { stockageLibre: 20e9 })), base).categorie, 'Jouable');
  // Même famille sous Android 11 (plateforme seule) : plus jamais prise pour un Snapdragon 675 (migration 0068).
  const v = L.telEvaluer(tel(Object.assign({}, d, { sdk: 30, socModele: null, stockageLibre: 20e9 })), base);
  assert.strictEqual(v.identification.nom, 'Snapdragon 732G');
  assert.ok(!v.raisons.some(x => x.code === 'IDENT'));
});

test('cinquième téléphone relevé (motorola, Android 14) : Snapdragon 8 Gen 1 par son nom, 12 Go, 70, « Confortable »', () => {
  // Valeurs copiées par Katana le 20/12/2026 : nom « SM8450 », plateforme taro, 1 × 3 + 3 × 2,5 + 4 × 1,79 GHz, Adreno 730, 11,01 Go (12 Go annoncés).
  const d = { sdk: 34, abis: ['arm64-v8a', 'armeabi-v7a', 'armeabi'], socModele: 'SM8450', hardware: 'qcom', plateforme: 'taro', carte: 'hiphi',
    gpu: 'Adreno (TM) 730', frequences: [2995200, 2496000, 1785600], coeurs: 8, ramTotale: 11.01 * Go, stockageLibre: 165.51e9 };
  const r = L.telEvaluer(tel(d), base);
  assert.strictEqual(r.identification.nom, 'Snapdragon 8 Gen 1');
  assert.deepStrictEqual(r.plage, [70, 70]);
  assert.strictEqual(r.categorie, 'Confortable');
  assert.ok(!r.raisons.some(x => x.code === 'IDENT'));
});

test('sixième téléphone relevé (realme, Android 14) : Snapdragon 7s Gen 2 par son nom, 12 Go, 52, « Confortable »', () => {
  // Valeurs copiées par Katana le 20/12/2026 : nom « SM7435 », plateforme parrot, 4 × 2,4 + 4 × 1,96 GHz, Adreno 710, 11,14 Go (12 Go annoncés).
  const d = { sdk: 34, abis: ['arm64-v8a', 'armeabi-v7a', 'armeabi'], socModele: 'SM7435', hardware: 'qcom', plateforme: 'parrot', carte: 'parrot',
    gpu: 'Adreno (TM) 710', frequences: [2400000, 1958400], coeurs: 8, ramTotale: 11.14 * Go, stockageLibre: 410.54e9 };
  const r = L.telEvaluer(tel(d), base);
  assert.strictEqual(r.identification.nom, 'Snapdragon 7s Gen 2');
  assert.deepStrictEqual(r.plage, [52, 52]);
  assert.strictEqual(r.categorie, 'Confortable');
  assert.ok(!r.raisons.some(x => x.code === 'IDENT'));
  // Cas théorique sans le nom de la puce (ces puces sortent toutes avec Android 12 ou plus) : plusieurs puces possibles, aucune choisie par erreur.
  const s = L.telEvaluer(tel(Object.assign({}, d, { socModele: undefined })), base);
  assert.ok(/Snapdragon 7s Gen 2/.test(s.identification.nom) && / ou /.test(s.identification.nom));
  assert.deepStrictEqual(s.plage, [51, 52]);
});

test('septième téléphone relevé (HUAWEI, Android 10) : Kirin 980 par son code, 8 Go, 53, « Confortable »', () => {
  // Valeurs copiées par Katana le 21/12/2026 : nom de puce non lu (avant Android 12), code kirin980, 2 × 2,6 + 2 × 1,92 + 4 × 1,81 GHz, Mali-G76, 7,43 Go (8 Go annoncés).
  const d = { sdk: 29, abis: ['arm64-v8a', 'armeabi-v7a', 'armeabi'], hardware: 'kirin980', plateforme: 'kirin980', carte: 'VOG',
    gpu: 'Mali-G76', frequences: [2600000, 1920000, 1810000], coeurs: 8, ramTotale: 7.43 * Go, stockageLibre: 81.04e9 };
  const r = L.telEvaluer(tel(d), base);
  assert.strictEqual(r.identification.nom, 'Kirin 980');
  assert.deepStrictEqual(r.plage, [53, 53]);
  assert.strictEqual(r.categorie, 'Confortable');
  assert.ok(!r.raisons.some(x => x.code === 'IDENT'));
});

test('système 32 bits : « Incompatible » même avec une puce puissante', () => {
  const r = L.telEvaluer(tel({ socModele: 'SM8250', abis: ['armeabi-v7a', 'armeabi'] }), base);
  assert.strictEqual(r.categorie, 'Incompatible');
  assert.ok(r.raisons.some(x => x.code === 'ABI' && x.type === 'bloquant'));
});

test('Android 6 : « Incompatible » ; Android 7.0 : « Très limité »', () => {
  assert.strictEqual(L.telEvaluer(tel({ socModele: 'SM8250', sdk: 23 }), base).categorie, 'Incompatible');
  assert.strictEqual(L.telEvaluer(tel({ socModele: 'SM8250', sdk: 24 }), base).categorie, 'Très limité');
});

test('stockage plein : « Incompatible », corrigeable ; la valeur « à vérifier » de 26 Go est ignorée', () => {
  const r = L.telEvaluer(tel({ socModele: 'SM8250', stockageLibre: 5e9 }), base);
  assert.strictEqual(r.categorie, 'Incompatible');
  assert.ok(r.raisons.some(x => x.code === 'STOCKAGE' && x.type === 'corrigeable'));
  assert.notStrictEqual(L.telEvaluer(tel({ socModele: 'SM8250', stockageLibre: 20e9 }), base).categorie, 'Incompatible');
});

test('RAM sous le minimum : « Très limité »', () => {
  const r = L.telEvaluer(tel({ socModele: 'SM8250', ramTotale: 1.8 * Go }), base);
  assert.strictEqual(r.categorie, 'Très limité');
});

test('processeur inconnu : « Données insuffisantes », aucune note inventée', () => {
  const r = L.telEvaluer(tel({ hardware: 'qcom', socModele: 'XYZ123' }), base);
  assert.strictEqual(r.categorie, 'Données insuffisantes');
  assert.strictEqual(r.plage, null);
  assert.strictEqual(r.identification.statut, 'non_identifie');
});

test('puce graphique seule : identification approximative', () => {
  const r = L.telEvaluer(tel({ hardware: 'qcom', gpu: 'Adreno (TM) 650' }), base);
  assert.strictEqual(r.identification.confiance, 'D');
  assert.ok(r.identification.candidats.length >= 1);
});

test('code partagé non départagé : variantes et note la plus basse', () => {
  const b = L.telBase(puces.map(p => p.id === 'MT-G85' ? Object.assign({}, p, { codes: p.codes.concat('MT6768') }) : p), exigences, reglages);
  const r = L.telEvaluer(tel({ hardware: 'mt6768', ramTotale: 3.7 * Go }), b);
  assert.strictEqual(r.identification.statut, 'ambigu');
  assert.deepStrictEqual(r.plageSoc, [28, 30]);
  assert.strictEqual(r.categorie, 'Jouable');
});
