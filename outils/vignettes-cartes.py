# Vignettes de l'onglet « Cartes et phases » : fond réduit à 320 x 320, sans autre changement.
#   python3 outils/vignettes-cartes.py        (Pillow requis ; à relancer après l'ajout d'un fond)
from pathlib import Path
from PIL import Image

dossier = Path(__file__).resolve().parent.parent / 'cartes' / 'tacforcehub'
for fond in sorted(dossier.glob('*.webp')):
    sortie = fond.with_name(fond.stem + '-vignette.webp')
    if fond.stem.endswith('-vignette') or sortie.exists():
        continue
    Image.open(fond).convert('RGB').resize((320, 320), Image.LANCZOS).save(sortie, quality=82, method=6)
    print(sortie.name, sortie.stat().st_size, 'octets')
