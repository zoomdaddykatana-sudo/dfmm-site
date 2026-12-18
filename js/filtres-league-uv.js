'use strict';
const grand = document.querySelector('#grand');
const nom = document.querySelector('#nom');
const original = document.querySelector('#original');
const grille = document.querySelector('#grille');
const etat = document.querySelector('#etat');
let actif, fichier;

function afficher(bouton, brut) {
  actif = bouton;
  grand.className = brut ? 'vue' : bouton.querySelector('.vue').className;
  grand.replaceChildren(...Array.from(bouton.querySelectorAll('img'), img => img.cloneNode()));
  if (brut) grand.replaceChildren(grand.firstChild);
  grand.firstChild.alt = 'Photo agrandie';
  nom.textContent = brut ? 'Original' : bouton.textContent;
  original.textContent = brut ? 'Revoir le filtre' : 'Voir l’original';
  original.setAttribute('aria-pressed', brut);
  for (const choix of grille.children) choix.setAttribute('aria-pressed', !brut && choix === bouton);
}

for (const [classe, titre] of Object.entries({
  cinema:'Cinématique', tactical:'Tactical Green', dark:'Dark Premium',
  cold:'Cold Warfare', battle:'Battlefield', mada:'Madagascar'
})) {
  const bouton = document.createElement('button');
  const vue = document.createElement('div');
  vue.className = 'vue ' + classe;
  const img = grand.firstChild.cloneNode();
  img.alt = '';
  vue.append(img);
  // Le drapeau de la bannière occupe la partie haute.
  if (classe === 'mada') vue.append(img.cloneNode());
  const texte = document.createElement('span');
  texte.textContent = titre;
  bouton.append(vue, texte);
  bouton.onclick = () => afficher(bouton, false);
  grille.append(bouton);
}
afficher(grille.firstChild, false);
original.onclick = () => afficher(actif, original.getAttribute('aria-pressed') !== 'true');

document.querySelector('input').onchange = async ({target}) => {
  const photo = target.files[0];
  if (!photo) return;
  target.value = '';
  target.disabled = true;
  const essai = new Image();
  essai.src = URL.createObjectURL(photo);
  try {
    await essai.decode();
    for (const img of document.querySelectorAll('.vue img')) img.src = essai.src;
    if (fichier) URL.revokeObjectURL(fichier);
    fichier = essai.src;
    etat.textContent = 'Sélectionne un rendu pour l’agrandir.';
  } catch {
    URL.revokeObjectURL(essai.src);
    etat.textContent = 'Photo illisible. Essaie un fichier JPEG, PNG ou WebP.';
  } finally {
    target.disabled = false;
  }
};
