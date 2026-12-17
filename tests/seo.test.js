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
    } else {
      assert.equal(page.breadcrumb['@type'], 'BreadcrumbList');
      assert.deepEqual(page.breadcrumb.itemListElement.map(i => [i.position, i.name, i.item]),
        [[1, 'DFMM Community', accueil], [2, titre, url]]);
    }
  });
}
