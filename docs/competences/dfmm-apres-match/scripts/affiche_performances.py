#!/usr/bin/env python3
"""Affiche des performances remarquables d'un match de la LEAGUE UV (1080 x 1350).

Usage : python3 affiche_performances.py donnees.json sortie.png
donnees.json :
{"date": "02/12/2026", "jour": "Mercredi", "carte": "Ascension",
 "joueurs": [{"pseudo": "...", "titre": "TOP FRAGGER"}, ...]}
("jour" et "carte" sont facultatifs ; de 1 à 8 joueurs.)

Couleurs : fond noir ; grands titres en vert ; seconds titres en rouge ;
petits textes en blanc. Le script vérifie le contraste de chaque couleur.
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1350
NOIR = (8, 10, 10)
CASE = (17, 24, 21)
BORD = (44, 59, 52)
VERT = (53, 214, 111)    # #35D66F, grands titres
ROUGE = (255, 82, 77)    # #FF524D, seconds titres (rouge DFMM éclairci pour rester lisible sur le noir)
BLANC = (255, 255, 255)  # petits textes
GRIS = (170, 181, 175)

DOSSIERS = ["/usr/share/fonts/opentype/inter/", "/usr/share/fonts/truetype/dejavu/",
            "/usr/share/fonts/truetype/", "/usr/share/fonts/", ""]
NOIRE = ["InterDisplay-Black.otf", "Inter-Black.otf", "DejaVuSans-Bold.ttf"]
GRASSE = ["Inter-Bold.otf", "DejaVuSans-Bold.ttf"]
SECOURS = ["wqy/wqy-zenhei.ttc", "noto/NotoSansCJK-Bold.ttc", "opentype/noto/NotoSansCJK-Bold.ttc",
           "truetype/droid/DroidSansFallbackFull.ttf", "DejaVuSans.ttf"]


def police(noms, taille):
    for n in noms:
        for d in DOSSIERS:
            p = os.path.join(d, n)
            if os.path.exists(p):
                return ImageFont.truetype(p, taille)
    return ImageFont.load_default(taille)


def luminance(c):
    def v(x):
        x = x / 255
        return x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4
    r, g, b = (v(x) for x in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contraste(a, b):
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def a_le_signe(fo, ch):
    """Vrai si la police dessine ce caractère (sinon elle dessinerait une case vide)."""
    if ch.isspace():
        return True
    try:
        m = fo.getmask(ch)
        vide = fo.getmask("￿")
        return not (m.size == vide.size and bytes(m) == bytes(vide))
    except Exception:
        return False


class Texte:
    def __init__(self, d):
        self.d = d

    def morceaux(self, t, fo, taille):
        """Coupe le texte en morceaux : police principale, ou police de secours pour les signes absents."""
        sec = None
        out = []
        for ch in t:
            f = fo
            if not a_le_signe(fo, ch):
                if sec is None:
                    sec = police(SECOURS, taille)
                f = sec
            if out and out[-1][1] is f:
                out[-1][0] += ch
            else:
                out.append([ch, f])
        return out

    def largeur(self, t, fo, taille):
        return sum(self.d.textlength(s, font=f) for s, f in self.morceaux(t, fo, taille))

    def ajuste(self, t, noms, taille, maxi, mini=20):
        while taille > mini:
            fo = police(noms, taille)
            if self.largeur(t, fo, taille) <= maxi:
                return fo, taille
            taille -= 2
        return police(noms, mini), mini

    def ecrire(self, x, y, t, fo, taille, couleur, centre=False):
        if centre:
            x = x - self.largeur(t, fo, taille) / 2
        for s, f in self.morceaux(t, fo, taille):
            self.d.text((x, y), s, font=f, fill=couleur)
            x += self.d.textlength(s, font=f)


def affiche(donnees, sortie):
    joueurs = donnees["joueurs"][:8]
    if not joueurs:
        raise SystemExit("Aucun joueur : pas d'affiche.")
    for nom, c in (("vert", VERT), ("rouge", ROUGE), ("blanc", BLANC)):
        for fond in (NOIR, CASE):
            r = contraste(c, fond)
            if r < 4.5:
                raise SystemExit(f"Contraste trop faible pour le {nom} ({r:.1f})")
    im = Image.new("RGB", (W, H), NOIR)
    d = ImageDraw.Draw(im)
    T = Texte(d)

    # En-tête
    d.rectangle((0, 0, W, 10), fill=VERT)
    fo, t = T.ajuste("LEAGUE UV", NOIRE, 132, W - 120)
    T.ecrire(W / 2, 60, "LEAGUE UV", fo, t, VERT, centre=True)
    fo, t = T.ajuste("PERFORMANCES DU MATCH", NOIRE, 60, W - 120)
    T.ecrire(W / 2, 215, "PERFORMANCES DU MATCH", fo, t, ROUGE, centre=True)
    ligne = " · ".join(x for x in (donnees.get("jour"), donnees["date"], donnees.get("carte")) if x)
    fo, t = T.ajuste(ligne, GRASSE, 40, W - 160)
    T.ecrire(W / 2, 298, ligne, fo, t, BLANC, centre=True)
    d.line((140, 375, W - 140, 375), fill=BORD, width=3)

    # Cases des joueurs
    haut, bas, marge, ecart = 410, 1190, 70, 18
    n = len(joueurs)
    h = min(170, (bas - haut - ecart * (n - 1)) / n)
    y0 = haut + ((bas - haut) - (h * n + ecart * (n - 1))) / 2
    for i, j in enumerate(joueurs):
        y = y0 + i * (h + ecart)
        d.rounded_rectangle((marge, y, W - marge, y + h), radius=18, fill=CASE, outline=BORD, width=2)
        d.rounded_rectangle((marge, y, marge + 12, y + h), radius=6, fill=VERT)
        x = marge + 50
        larg = W - marge - 40 - x
        titre = str(j["titre"]).upper()
        tt = int(min(58, h * 0.36))
        fo1, t1 = T.ajuste(titre, NOIRE, tt, larg)
        tp = int(min(40, h * 0.25))
        fo2, t2 = T.ajuste(str(j["pseudo"]), GRASSE, tp, larg)
        bloc = t1 + 12 + t2
        ytxt = y + (h - bloc) / 2 - 6
        T.ecrire(x, ytxt, titre, fo1, t1, ROUGE)
        T.ecrire(x, ytxt + t1 + 12, str(j["pseudo"]), fo2, t2, BLANC)

    # Pied
    fo, t = T.ajuste("DFMM Community  ·  #LeagueUV", GRASSE, 38, W - 160)
    T.ecrire(W / 2, 1240, "DFMM Community  ·  #LeagueUV", fo, t, BLANC, centre=True)
    d.rectangle((0, H - 10, W, H), fill=VERT)
    im.save(sortie, optimize=True)
    return sortie


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as f:
        print(affiche(json.load(f), sys.argv[2]))
