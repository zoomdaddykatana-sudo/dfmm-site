// Icônes, véhicules et occupation de l'outil de cartes officiel Delta Force (Warfare) → cartes/officiel/.
// Plan et règles : docs/CARTES-OFFICIELLES-PLAN.md. Format des fichiers : cartes/officiel/LISEZMOI.md.
//   node outils/cartes-officielles.mjs [<clé>…]              télécharge, convertit et écrit (sans clé : les 15 cartes et les images)
//   node outils/cartes-officielles.mjs --verifier [<clé>…]   compare seulement les fichiers du dépôt avec la source du jour
// Les images demandent python3 et Pillow. Icône, véhicule ou condition inconnus = arrêt de la carte, rien n'est écrit pour elle.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export const SOURCE = 'https://www.playdeltaforce.com/events/mapswiki/';
const TFH = 'https://tacforcehub.com/data/warfare/';
const DOSSIER = join(dirname(fileURLToPath(import.meta.url)), '..', 'cartes', 'officiel');
export const CARTES = { cyclone: 'hdz', cracked: 'jq', trenchlines: 'qhz', ascension: 'pc', trainwreck: 'dg', fault: 'dc', threshold: 'ljd',
  shafted: 'gc', knifeedge: 'df', monument: 'jzt', aftershock: 'yz', akhcanal: 'wmsyh', coliseum: 'dsc', mog: 'mgjcq', zenithport: null };

// Type DFMM : image de la source, nom français, famille (une case par famille en session 2).
// Noms : ceux de la traduction française de la source, corrigés quand elle colle les mots (« CanonAAFixe »).
const TYPES = {
  base_attaque: ['g_jdbsd_g', 'Base des attaquants', 'objectifs'],
  base_defense: ['f_jdbsd_r', 'Base des défenseurs', 'objectifs'],
  munitions: ['q_gddyx', 'Caisse de munitions', 'munitions'],
  ravitaillement: ['q_zjbjz', 'Ravitaillement des véhicules', 'ravitaillement'],
  antiaerien: ['q_gdaap', 'Canon antiaérien fixe', 'armes'],
  mitrailleuse: ['q_gdjq', 'Mitrailleuse fixe', 'armes'],
  artillerie: ['q_afp', 'Artillerie côtière', 'armes'],
  phalanx: ['q_mjz', 'Phalanx', 'armes'],
  tyrolienne: ['q_hs', 'Tyrolienne', 'deplacements'],
  ascenseur: ['q_dt', 'Ascenseur', 'deplacements'],
  vehicule_assaut: ['q_orvtjc', 'Véhicule d’assaut', 'vehicules'],
  canot_assaut: ['q_cfz', 'Canot d’assaut', 'vehicules'],
  chasseur_chars: ['q_lstjp', 'Chasseur de chars à roues', 'vehicules'],
  blinde_amphibie: ['q_sxzjc', 'Véhicule blindé amphibie', 'vehicules'],
  helico_reconnaissance: ['q_zczsj', 'Hélicoptère de reconnaissance', 'vehicules'],
  helico_attaque: ['q_tjzsj', 'Hélicoptère d’attaque', 'vehicules'],
  lsv_amphibie: ['q_lqqdxc', 'LSV amphibie', 'vehicules'],
  lav_aa: ['q_fkc', 'LAV-AA', 'vehicules'],
  char_leger: ['q_qxtk', 'Char léger GTQ-35', 'vehicules'],
};
const FAMILLES = { objectifs: 'Objectifs et bases', vehicules: 'Véhicules', ravitaillement: 'Ravitaillement', munitions: 'Munitions',
  armes: 'Armes fixes', deplacements: 'Déplacements' };
const PAR_IMAGE = Object.fromEntries(Object.entries(TYPES).map(([t, [i]]) => [i, t]));

// Véhicules à déployer : nom chinois (et anglais chez TacForce Hub), image, nom français.
export const VEHICULES = {
  quad: ['deploy_atvqdxc', 'Quad', 'ATV全地形车'],
  chasseur_chars_fsv: ['deploy_lstjp', 'Chasseur de chars à roues FSV', 'FSV轮式突击炮', 'FSV Wheeled Tank Destroyer'],
  chasseur_chars: ['deploy_lstjp', 'Chasseur de chars à roues', '轮式突击炮'],
  char_m1a4: ['deploy_m1a4zztk', 'Char de combat M1A4', 'M1A4主战坦克', 'M1A4 Battle Tank'],
  // La source montre parfois l'image du M1A4 (ou aucune) pour le GTQ-35 : son image habituelle est gardée partout.
  char_leger_gtq35: ['deploy_qxtk', 'Char léger GTQ-35', 'GTQ-35轻型坦克', 'GTQ-35 Light Tank'],
  char_leger: ['deploy_m1a4zztk', 'Char léger', '轻型坦克'],
  lav_aa: ['deploy_aakfc', 'LAV-AA', 'LAV AA防空车'],
  lav_g1: ['deploy_g1bzc', 'LAV-G1', 'LAV G1步战车'],
  vehicule_assaut: ['deploy_orvtjc', 'Véhicule d’assaut', '突击车', 'Assault Vehicle'],
  vehicule_tactique: ['deploy_losvjpc', 'Véhicule tactique léger', '轻型战术车'],
  blinde_amphibie: ['deploy_sxzjc', 'Véhicule blindé amphibie', '两栖装甲运输车', 'Armored Amphibious Vehicle'],
  lsv_amphibie: ['deploy_atvqdxc', 'LSV amphibie', 'LSV两栖全地形车'],
  canot_assaut: ['deploy_cfz', 'Canot d’assaut', '冲锋舟', 'Assault Boat'],
  scooter_mers: ['deploy_mtt', 'Scooter des mers', '摩托艇', 'Jet Ski'],
  helico_assaut: ['deploy_tjzsj', 'Hélicoptère d’assaut', '突击直升机', 'Assault Helicopter'],
  helico_reconnaissance: ['deploy_xnzsj', 'Hélicoptère de reconnaissance', '侦察直升机'],
  // L'image de l'Osprey n'existe pas chez la source (sa fiche s'affiche sans image).
  helico_osprey: [null, 'Hélicoptère Osprey', '鱼鹰直升机'],
  chasseur_f45a: ['deploy_f45azdj', 'Chasseur F-45A', 'F-45A战斗机'],
};
const PAR_VEHICULE = Object.fromEntries(Object.entries(VEHICULES).flatMap(([v, [, , ...noms]]) => noms.map(n => [n, v])));

async function lire(url, type) {
  for (let essai = 1; ; essai++) {
    try {
      const r = await fetch(url);
      // Piège : un fichier absent répond « 200 » avec une page HTML.
      if (!r.ok || !type.test(r.headers.get('content-type') || '')) throw Error(url + ' : réponse ' + r.status + ', ' + r.headers.get('content-type'));
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { if (essai === 3) throw e; }
  }
}
export async function lireSource(code) {
  const window = {};
  vm.runInNewContext(String(await lire(SOURCE + 'js/lib/map_' + code + '.js', /javascript/)), { window }, { timeout: 5000 });
  return window;
}

const estBase = e => /基地/.test(e.name), estObjectif = e => /^据点/.test(e.name);
const place = e => Number.isFinite(parseFloat(e.x)) && Number.isFinite(parseFloat(e.y));
const cinq = v => Math.round(v * 1e5) / 1e5;
export function versCarte(info, x, y) {
  const dx = (info.centerX - x) / (info.width / 128), dy = (info.centerY + y) / (info.height / 128);
  if (Number(info.rotate) === 90) return [(128 - dy) / 256, (128 - dx) / 256];
  if (info.rotate) throw Error('rotation de carte inconnue : ' + info.rotate);
  return [(128 - dx) / 256, (128 + dy) / 256];
}

// Condition d'apparition écrite par la source, en français. Présente dès le début (« 开局激活 ») ou vide : rien.
function condition(texte, pc) {
  const t = String(texte || '').replace(/\s/g, '').replace(/，/g, ',');
  if (!t || t === '-' || t === '开局激活') return '';
  let m;
  if ((m = t.match(/^进攻方攻占区域?([A-G])$/))) return 'Quand les attaquants ont pris la zone ' + m[1];
  if (t === '进攻方进入滩头') return 'Quand les attaquants ont atteint la plage';
  if (t === '开局激活,在区域A损毁后5s刷新') return 'Dès le début, puis 5 s après sa destruction dans la zone A';
  if ((m = t.match(/^低于(\d+)%票数时刷新$/))) return 'Quand il reste moins de ' + m[1] + ' % des tickets';
  if (t === '票数激活') return 'Selon les tickets restants';
  if ((m = t.match(/端游(\d+)票\/手游(\d+)票$/)) || (m = t.match(/(\d+)票端游\/(\d+)票手游时触发$/))) return 'Quand les attaquants ont moins de ' + m[pc ? 1 : 2] + ' tickets';
  if ((m = t.match(/^票数激活,进攻方(?:票数)?低于(\d+)票(?:时触发|激活)$/))) return 'Quand les attaquants ont moins de ' + m[1] + ' tickets';
  throw Error('condition inconnue : ' + texte);
}

function typeIcone(e) {
  if (e.name === '进攻方基地') return 'base_attaque';
  if (e.name === '防守方基地') return 'base_defense';
  if (estObjectif(e)) {
    const n = e.name.slice(2);
    if (!/^[A-G]\d?$/.test(n) || e.icon !== 'q_jd_' + n.toLowerCase()) throw Error('objectif inconnu : ' + e.name + ', ' + e.icon);
    return 'objectif_' + n.toLowerCase();
  }
  if (!Object.hasOwn(PAR_IMAGE, e.icon)) throw Error('icône inconnue : ' + e.name + ', ' + e.icon);
  return PAR_IMAGE[e.icon];
}

// Listes d'une phase (ou de l'occupation) réunies. « init » dessine la carte à l'ouverture : elle gagne quand
// « mapArticle » place ailleurs le même objectif ou la même base (même nom et même repère).
const repere = e => e.name + '|' + (estObjectif(e) ? '' : e['自定义区域'] || e['备注'] || '');
function points(init, article) {
  const visible = e => e.icon && !e.icon.startsWith('g_qy');
  const I = init.filter(e => visible(e) && e.isRegion === 'false'), connus = new Set(I.map(repere));
  return [...I, ...article.filter(e => visible(e) && !((estBase(e) || estObjectif(e)) && !repere(e).endsWith('基地|') && connus.has(repere(e))))];
}

// Véhicules que la source montre en touchant une base (ou un objectif en occupation) : même condition que son « initWarSwiper ».
function vehicules(liste, init, article, occupation, notes) {
  const touchables = [...init.filter(e => e.isRegion === 'false'), ...article]
    .filter(e => e.icon && (estBase(e) || (occupation && estObjectif(e))));
  return liste.flatMap(v => {
    const camp = v['阵营'], note = v['备注'];
    const vus = touchables.filter(e => {
      if (!occupation && e.name.includes(camp)) return camp === e.name || note === e['自定义区域'] || note === e['备注'];
      return note === e['自定义区域'] || (occupation && camp === e['备注']) || camp === e.name;
    });
    const cle = PAR_VEHICULE[v.name];
    if (!cle) throw Error('véhicule inconnu : ' + v.name);
    if (!vus.length) { notes.push('véhicule caché par la source : ' + VEHICULES[cle][1] + ' (' + camp + ', ' + note + ')'); return []; }
    const nombre = Number(v.num), delai = v.CD === '' ? undefined : Number(v.CD);
    if (!(nombre > 0) || (delai !== undefined && !(delai > 0))) throw Error('nombre ou délai invalide : ' + v.name);
    const lieux = [...new Set(vus.map(e => estObjectif(e) ? e.name.slice(2) : e.name === '进攻方基地' ? 'attaque' : 'defense'))];
    return lieux.map(l => ({ ...(/^[A-G]/.test(l) ? { objectif: l } : { camp: l }), type: cle, nombre, delai }));
  });
}

function zones(info, init) {
  const vues = new Set();
  return init.filter(e => e.border).flatMap(e => {
    const t = estObjectif(e) ? 'objectif' : /进攻|GTI/.test(e.region) ? 'verte' : /防守|HAAVK/.test(e.region) ? 'rouge' : 'grise';
    const p = e.border.map(q => {
      const m = q.match(/X=\s*(-?[\d.]+)\s*,\s*Y=\s*(-?[\d.]+)/);
      if (!m) throw Error('contour illisible : ' + q);
      return versCarte(info, Number(m[1]), Number(m[2])).map(cinq);
    });
    const zone = { t, n: estObjectif(e) ? e.name.slice(2) : '', p }, cle = JSON.stringify(zone);
    return vues.has(cle) ? [] : (vues.add(cle), [zone]);
  });
}

// Une icône n'est écrite qu'une fois, avec les numéros de ses phases.
function regrouper(parPhase) {
  const T = new Map();
  parPhase.forEach((liste, i) => liste.forEach(ic => {
    const cle = JSON.stringify(ic);
    if (!T.has(cle)) T.set(cle, { ...ic, phases: [] });
    const { phases } = T.get(cle);
    if (!phases.includes(i + 1)) phases.push(i + 1);
  }));
  return [...T.values()];
}

export function convertir(cle, W, notes = []) {
  const code = CARTES[cle], info = W[code].info, supplement = code === 'qhz' ? 90 : 180;
  const icone = (e, pc) => {
    const [x, y] = versCarte(info, Number(e.x), Number(e.y)).map(cinq), angle = e.rotate ? Number(e.rotate) : NaN;
    const r = Number.isFinite(angle) ? Math.round((((angle + supplement) % 360) + 360) % 360 * 10) / 10 % 360 : 0;
    const cond = condition(e['激活条件'], pc);
    return { type: typeIcone(e), x, y, ...(r && { r }), ...(cond && { cond }) };
  };
  // Une seule icône par type et par endroit dans une phase : la première, donc celle de « init », garde sa condition.
  const garder = (liste, ou, pc) => {
    const vues = new Set();
    return liste.flatMap(e => {
      if (!place(e)) { notes.push(ou + ' : ' + e.name + ' sans position'); return []; }
      const ic = icone(e, pc), cle = [ic.type, ic.x, ic.y].join();
      if ([ic.x, ic.y].some(c => c < 0 || c > 1)) { notes.push(ou + ' : ' + e.name + ' hors de la carte'); return []; }
      return vues.has(cle) ? [] : (vues.add(cle), [ic]);
    });
  };
  const donnees = { carte: cle, source: 'officiel', phases: info.sector };
  for (const plateforme of ['mobile', 'pc']) {
    const A = W[code + '_' + plateforme], O = W[code + '_' + plateforme + '_s'], pc = plateforme === 'pc', N = i => plateforme + ', phase ' + (i + 1);
    const rangs = [...Array(info.sector).keys()];
    const deployer = (ou, ...args) => { const n = [], v = vehicules(...args, n); notes.push(...n.map(x => ou + ' : ' + x)); return v; };
    donnees[plateforme] = {
      attaque: {
        icones: regrouper(rangs.map(i => garder(points(A.init[i].typeList, A.mapArticle[i]), N(i), pc))),
        vehicules: rangs.flatMap(i => deployer(N(i), A.deploy[i] || [], A.init[i].typeList, A.mapArticle[i], false).map(v => ({ phase: i + 1, ...v }))),
      },
      occupation: {
        icones: regrouper([garder(points(O.init, O.mapArticle), plateforme + ', occupation', pc)]).map(({ phases, ...ic }) => ic),
        vehicules: deployer(plateforme + ', occupation', O.deploy, O.init, O.mapArticle, true),
        zones: zones(info, O.init),
      },
    };
  }
  return donnees;
}

// Zenith Port : absente de la source, prise chez TacForce Hub, qui ne sépare pas Mobile et PC, ne donne pas le nombre
// de véhicules et n'a pas l'occupation.
export function convertirTfh(cle, s) {
  if (s.width !== 4096 || s.height !== 4096) throw Error('taille différente de 4096');
  const icones = regrouper(s.sectors.map(p => p.markers.map(m => {
    const type = typeIcone(m.type === 'objective' ? { name: '据点' + m.label, icon: m.icon } : m.type === 'base'
      ? { name: m.icon === 'g_jdbsd_g' ? '进攻方基地' : m.icon === 'f_jdbsd_r' ? '防守方基地' : '', icon: m.icon } : { name: m.name.en, icon: m.icon });
    const r = Math.round((((m.rotate || 0) % 360) + 360) % 360 * 10) / 10 % 360;
    return { type, x: cinq(m.x / 4096), y: cinq(m.y / 4096), ...(r && { r }) };
  })));
  const vehicules = s.sectors.flatMap((p, i) => p.vehicles.map(v => {
    if (!PAR_VEHICULE[v.name.en] || !['attack', 'defend'].includes(v.side)) throw Error('véhicule inconnu : ' + v.side + ', ' + v.name.en);
    return { phase: i + 1, camp: v.side === 'attack' ? 'attaque' : 'defense', type: PAR_VEHICULE[v.name.en], ...(v.cd && { delai: v.cd }) };
  }));
  const plateforme = { attaque: { icones, vehicules }, occupation: null };
  return { carte: cle, source: 'tfh', phases: s.sectors.length, mobile: plateforme, pc: plateforme };
}

const OBJECTIFS = ['a', 'a1', 'a2', 'b', 'b1', 'b2', 'b3', 'c', 'c1', 'c2', 'c3', 'd', 'd1', 'd2', 'd3', 'e', 'e1', 'e2', 'f', 'g'];
const TOUS_TYPES = { ...Object.fromEntries(OBJECTIFS.map(o => ['objectif_' + o, ['q_jd_' + o, 'Objectif ' + o.toUpperCase(), 'objectifs']])), ...TYPES };
// Fichier lisible : une icône, un véhicule ou une zone par ligne.
export const ecrire = d => JSON.stringify(d, null, 1).replace(/\{[^{}]*\}/g, m => { try { return JSON.stringify(JSON.parse(m)); } catch { return m; } }) + '\n';
function noms() {
  const image = i => 'icones/' + i + '.webp';
  return ecrire({ familles: FAMILLES,
    types: Object.fromEntries(Object.entries(TOUS_TYPES).map(([t, [i, nom, famille]]) => [t, { nom, famille, image: image(i) }])),
    vehicules: Object.fromEntries(Object.entries(VEHICULES).map(([v, [i, nom]]) => [v, { nom, image: i && image(i) }])) });
}
async function images() {
  const liste = [...new Set([...Object.values(TOUS_TYPES), ...Object.values(VEHICULES)]
    .map(t => t[0]).filter(Boolean))];
  const tmp = mkdtempSync(join(tmpdir(), 'dfmm-icones-')), sortie = join(DOSSIER, 'icones');
  try {
    mkdirSync(sortie, { recursive: true });
    for (const i of liste) writeFileSync(join(tmp, i + '.png'), await lire(SOURCE + 'img/dzc_i/' + i + '.png', /^image\/png/));
    // Icônes : image exacte (sans perte). Véhicules : 200 pixels de large au plus.
    execFileSync('python3', ['-I', '-c', `
import sys
from pathlib import Path
from PIL import Image
for f in sorted(Path(sys.argv[1]).glob('*.png')):
    im = Image.open(f).convert('RGBA'); v = f.stem.startswith('deploy_')
    if v: im.thumbnail((200, 200), Image.LANCZOS)
    im.save(Path(sys.argv[2]) / (f.stem + '.webp'), method=6, **({'quality': 80} if v else {'lossless': True}))
`, tmp, sortie]);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log(liste.length + ' images écrites');
}

async function traiter(cle, verifier) {
  if (!Object.hasOwn(CARTES, cle)) throw Error('carte inconnue');
  const notes = [], code = CARTES[cle];
  const d = code ? convertir(cle, await lireSource(code), notes) : convertirTfh(cle, JSON.parse(await lire(TFH + cle + '.json', /json/)));
  const texte = ecrire(d), f = join(DOSSIER, cle + '.json');
  if (!verifier) { mkdirSync(DOSSIER, { recursive: true }); writeFileSync(f, texte); }
  const pareil = existsSync(f) && readFileSync(f, 'utf8') === texte;
  const compte = p => d[p].attaque.icones.length + ' icônes et ' + d[p].attaque.vehicules.length + ' véhicules'
    + (d[p].occupation ? ', occupation ' + d[p].occupation.icones.length + ' icônes, ' + d[p].occupation.vehicules.length + ' véhicules et ' + d[p].occupation.zones.length + ' zones' : ', sans occupation');
  console.log(cle + ' (' + d.source + ', ' + d.phases + ' phases) : ' + (pareil ? 'identique à la source' : 'DIFFÉRENT de la source') + '\n  mobile : ' + compte('mobile') + '\n  pc : ' + compte('pc'));
  for (const n of new Set(notes)) console.log('  - ' + n + (notes.filter(x => x === n).length > 1 ? ' (x' + notes.filter(x => x === n).length + ')' : ''));
  return pareil;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), verifier = args[0] === '--verifier', choix = verifier ? args.slice(1) : args;
  for (const cle of choix.length ? choix : Object.keys(CARTES)) {
    try { if (!await traiter(cle, verifier)) process.exitCode = 1; }
    catch (e) { console.error(cle + ' : ARRÊT, ' + e.message); process.exitCode = 1; }
  }
  if (!choix.length) {
    const f = join(DOSSIER, 'noms.json');
    if (!verifier) { writeFileSync(f, noms()); await images(); }
    else if (readFileSync(f, 'utf8') !== noms()) { console.error('noms.json différent'); process.exitCode = 1; }
  }
}
