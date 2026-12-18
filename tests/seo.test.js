'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lire = fichier => fs.readFileSync(path.join(__dirname, '..', fichier), 'utf8');
const urls = [...lire('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
const accueil = urls.find(url => url.endsWith('/'));

for (const url of urls) {
  const fichier = url === accueil ? 'index.html' : path.basename(url);
  test('JSON-LD conforme au contenu public de ' + fichier, () => {
    const html = lire(fichier);
    const donnees = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(donnees['@context'], 'https://schema.org');
    const graphe = donnees['@graph'] || [donnees];
    const page = graphe.find(entite => entite['@type'] === 'WebPage');
    assert.equal(page.url, url);
    assert.equal(page.url, html.match(/rel="canonical" href="([^"]+)"/)[1]);
    assert.equal(page.name, html.match(/<title>(.*?)<\/title>/)[1]);
    assert.equal(page.description, html.match(/name="description" content="([^"]+)"/)[1]);
    assert.equal(page.isPartOf['@id'], accueil + '#site');
    const titre = html.match(/<h1>(.*?)<\/h1>/)[1];
    if (url === accueil) {
      const site = graphe.find(entite => entite['@type'] === 'WebSite');
      const org = graphe.find(entite => entite['@type'] === 'Organization');
      assert.equal(site['@id'], page.isPartOf['@id']);
      assert.equal(site.publisher['@id'], org['@id']);
      assert.equal(page.mainEntity['@id'], org['@id']);
      assert.equal(org.name, titre);
      assert.equal(site.name, titre);
      assert.ok(org.logo.startsWith(accueil));
      assert.ok(fs.existsSync(path.join(__dirname, '..', org.logo.slice(accueil.length))));
      // Liens Facebook officiels de DFMM (page et groupe), les mêmes que ceux montrés aux joueurs.
      assert.deepEqual(org.sameAs, ['https://www.facebook.com/share/1HwLd6ddVX/', 'https://www.facebook.com/share/g/18yZyifZL9/']);
      for (const lien of org.sameAs) assert.ok(lire('CLAUDE.md').includes(lien));
    } else {
      assert.equal(page.publisher['@id'], accueil + '#organisation');
      assert.equal(page.breadcrumb['@type'], 'BreadcrumbList');
      assert.deepEqual(page.breadcrumb.itemListElement.map(i => [i.position, i.name, i.item]),
        [[1, 'DFMM Community', accueil], [2, titre, url]]);
    }
  });
}

test('Pages des événements : données Event lisibles par Google, sans adresse exacte', async () => {
  const { pageEvenement } = await import('../outils/pages-evenements.mjs');
  const extraire = html => JSON.parse(html.match(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/)[1]);
  const enLigne = { id: 12, activite: 'detonation', titre: 'Tournoi </script><b>test', debut: '2026-12-20T13:00:00+00:00', vignette: null };
  const html = pageEvenement(enLigne, 'https://exemple.invalid');
  assert.ok(!html.includes('</script><b>'));
  const d = extraire(html);
  assert.equal(d['@type'], 'Event');
  assert.equal(d.name, enLigne.titre);
  assert.equal(d.startDate, enLigne.debut);
  assert.equal(d.url, accueil + 'e/12.html');
  assert.equal(d.eventAttendanceMode, 'https://schema.org/OnlineEventAttendanceMode');
  assert.equal(d.location.url, accueil + '#agenda-e-12');
  assert.equal(d.organizer['@id'], accueil + '#organisation');
  assert.equal(d.description, html.match(/name="description" content="([^"]+)"/)[1]);
  const rencontre = { id: 13, activite: 'rencontre', titre: 'Rencontre', debut: '2026-12-27T08:00:00+00:00', lieu: 'Analakely', adresse: 'SECRET', vignette: 'v-13.jpg' };
  const h2 = pageEvenement(rencontre, 'https://exemple.invalid');
  const r = extraire(h2);
  assert.equal(r.eventAttendanceMode, 'https://schema.org/OfflineEventAttendanceMode');
  assert.equal(r.location.name, 'Analakely');
  assert.equal(r.location.address.addressCountry, 'MG');
  assert.equal(r.image[0], 'https://exemple.invalid/storage/v1/object/public/affiches/v-13.jpg');
  assert.ok(!h2.includes('SECRET'));
});
