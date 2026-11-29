// Analyse d'une ligne d'ingrédient ("200 g de farine", "2 oignons", "Crème liquide 20 cl")
// et rapprochement avec le catalogue d'ingrédients du foyer.

const FIN = '(?=[\\s.,;:)]|$)';

// [motif, code d'unité]
const UNITES = [
  ['kg|kilos?|kilogrammes?', 'kg'],
  ['mg|milligrammes?', 'mg'],
  ['g|gr|grammes?', 'g'],
  ['cl|centilitres?', 'cl'],
  ['dl|décilitres?', 'dl'],
  ['ml|millilitres?', 'ml'],
  ['l|litres?', 'l'],
  ['c\\.?\\s?à\\s?s\\.?|c\\.?\\s?a\\s?s\\.?|cuill?[èe]res?\\s+à\\s+soupe|cs|cas', 'cs'],
  ['c\\.?\\s?à\\s?c\\.?|c\\.?\\s?a\\s?c\\.?|cuill?[èe]res?\\s+à\\s+café|cc|cac', 'cc'],
  ['pincées?', 'pincee'],
  ['gousses?', 'gousse'],
  ['tranches?', 'tranche'],
  ['sachets?', 'sachet'],
  ['bo[îi]tes?', 'boite'],
  ['bottes?', 'botte'],
  ['brins?', 'brin'],
  ['feuilles?', 'feuille'],
  ['pots?', 'pot'],
  ['verres?', 'verre'],
  ['poignées?', 'poignee'],
  ['morceaux?', 'morceau'],
];

export const LIBELLES_UNITES = {
  g: 'g', kg: 'kg', mg: 'mg', ml: 'ml', cl: 'cl', dl: 'dl', l: 'L',
  cs: 'c. à s.', cc: 'c. à c.', pincee: 'pincée', gousse: 'gousse', tranche: 'tranche',
  sachet: 'sachet', boite: 'boîte', botte: 'botte', brin: 'brin', feuille: 'feuille',
  pot: 'pot', verre: 'verre', poignee: 'poignée', morceau: 'morceau',
};

const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const NOMBRE = '(\\d+\\s?[½¼¾⅓⅔]|\\d+(?:[.,]\\d+)?(?:\\s?/\\s?\\d+)?|[½¼¾⅓⅔])';
const MOTIF_UNITES = UNITES.map(([m]) => `(?:${m})`).join('|');

function lireNombre(t) {
  t = t.replace(/\s/g, '');
  const mixte = t.match(/^(\d+)([½¼¾⅓⅔])$/);
  if (mixte) return Number(mixte[1]) + FRACTIONS[mixte[2]];
  if (FRACTIONS[t] !== undefined) return FRACTIONS[t];
  if (t.includes('/')) {
    const [a, b] = t.split('/').map(Number);
    return b ? a / b : null;
  }
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function codeUnite(t) {
  if (!t) return null;
  for (const [m, code] of UNITES) {
    if (new RegExp(`^(?:${m})$`, 'i').test(t.trim())) return code;
  }
  return null;
}

function nettoyerNom(nom) {
  return nom
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^\s*(?:de la\s|de l['’]|des\s|du\s|de\s|d['’])\s*/i, '')
    .replace(/^\s*[-–:,]\s*/, '')
    .replace(/\s+/g, ' ')
    .replace(/[\s,.;:]+$/, '')
    .trim();
}

// Renvoie { quantite, unite, nom } ; unite = null pour des pièces
export function analyserLigne(ligne) {
  const brut = String(ligne ?? '').replace(/\s+/g, ' ').trim();
  // 1. quantité (+ unité) en tête : "200 g de farine", "2 oignons", "1 à 2 c. à s. d'huile"
  const tete = brut.match(new RegExp(`^${NOMBRE}(?:\\s?(?:à|-)\\s?${NOMBRE})?\\s*(?:(${MOTIF_UNITES})${FIN})?\\s*(.*)$`, 'i'));
  if (tete) {
    const q = lireNombre(tete[2] ?? tete[1]);
    return { quantite: q, unite: codeUnite(tete[3]), nom: nettoyerNom(tete[4]) };
  }
  // 2. quantité + unité ailleurs : "Crème liquide 20 cl", "Farine (150 g)"
  const milieu = brut.match(new RegExp(`${NOMBRE}\\s*(${MOTIF_UNITES})${FIN}`, 'i'));
  if (milieu) {
    return {
      quantite: lireNombre(milieu[1]),
      unite: codeUnite(milieu[2]),
      nom: nettoyerNom(brut.replace(milieu[0], ' ')),
    };
  }
  // 3. nombre seul en fin : "Oignon x2", "Œufs 3"
  const fin = brut.match(new RegExp(`^(.*?)\\s*x?\\s?${NOMBRE}$`, 'i'));
  if (fin && fin[1]) return { quantite: lireNombre(fin[2]), unite: null, nom: nettoyerNom(fin[1]) };
  return { quantite: null, unite: null, nom: nettoyerNom(brut) };
}

// Minuscules, sans accents ni ponctuation, mots au singulier
export function normaliser(t) {
  return String(t ?? '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((m) => (m.length > 3 ? m.replace(/(s|x)$/, '') : m))
    .join(' ');
}

// Trouve l'ingrédient du catalogue dont le nom (ou un alias) apparaît dans le texte.
// Le nom le plus long gagne ("huile d'olive" avant "huile").
export function rapprocher(texte, ingredients) {
  const cible = ` ${normaliser(texte)} `;
  let meilleur = null;
  let longueur = 0;
  for (const ing of ingredients) {
    for (const nom of [ing.nom, ...(ing.alias ?? [])]) {
      const n = normaliser(nom);
      if (n && cible.includes(` ${n} `) && n.length > longueur) {
        meilleur = ing;
        longueur = n.length;
      }
    }
  }
  return meilleur;
}

// Extrait la première adresse web d'un texte collé ("Découvre cette recette… https://jow.fr/…")
export function extraireUrl(texte) {
  return String(texte ?? '').match(/https?:\/\/[^\s"'<>]+/i)?.[0] ?? null;
}
