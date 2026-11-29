// Transforme les informations d'une page produit (enseigne) en fiche produit du catalogue
import { normaliser } from './analyse.js';

// Mots-clés -> début du nom du rayon (rayons créés par défaut)
const RAYONS = [
  ['surgel', 'surgelés'],
  ['lessive entretien hygiene papier toilette essuie shampo savon dentifrice vaisselle', 'droguerie'],
  ['boisson eau jus vin biere soda sirop', 'boissons'],
  ['poisson poissonnerie saumon cabillaud crevette moule thon frais', 'poissonnerie'],
  ['jambon charcuterie traiteur lardon saucisson pate feuillete pate brise chorizo', 'charcuterie'],
  ['boucherie viande boeuf poulet porc volaille agneau veau dinde steak', 'boucherie'],
  ['cremerie fromage lait yaourt beurre creme oeuf dessert lactee', 'crèmerie'],
  ['boulangerie pain viennoiserie brioche', 'boulangerie'],
  ['epice condiment sauce huile vinaigre moutarde sel poivre herbe', 'épices'],
  ['sucre chocolat biscuit confiture cafe the cereale miel gateau bonbon', 'épicerie sucrée'],
  ['monde asiatique oriental mexicain italien', 'épicerie du monde'],
  ['pates riz conserve farine semoule legumineuse lentille epicerie sale', 'épicerie salée'],
  ['fruit legume salade herbe aromatique', 'fruits'],
];

export function rayonPropose(texte, categories) {
  const mots = ` ${normaliser(texte)} `;
  for (const [cles, debut] of RAYONS) {
    if (cles.split(' ').some((c) => mots.includes(` ${normaliser(c)} `))) {
      const cat = categories.find((c) => normaliser(c.nom).startsWith(normaliser(debut)));
      if (cat) return cat.id;
    }
  }
  return null;
}

const UNITES = { g: ['g', 1], gr: ['g', 1], kg: ['g', 1000], mg: ['g', 0.001], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000] };

// "Farine de blé T45 1kg" -> { qte: 1000, base: 'g', libelle: '1 kg' } ; "x6" -> pièces
export function lireTaille(texte) {
  const t = String(texte ?? '').replace(/ /g, ' ');
  const lot = t.match(/(\d+)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(kg|gr|g|mg|cl|ml|dl|l)\b/i);
  if (lot) {
    const [base, mult] = UNITES[lot[3].toLowerCase()];
    const n = Number(lot[1]);
    const q = Number(lot[2].replace(',', '.'));
    return { qte: n * q * mult, base, libelle: `lot de ${n} × ${lot[2]} ${lot[3].toLowerCase()}` };
  }
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(kg|gr|g|mg|cl|ml|dl|l)\b/i);
  if (m) {
    const [base, mult] = UNITES[m[2].toLowerCase()];
    return { qte: Number(m[1].replace(',', '.')) * mult, base, libelle: `${m[1]} ${m[2].toLowerCase() === 'l' ? 'L' : m[2].toLowerCase()}` };
  }
  const pieces = t.match(/(?:x\s*|lot de\s*|boîte de\s*|boite de\s*)(\d+)\b|\b(\d+)\s*(?:pièces|pieces|unités|oeufs|œufs|tranches|rouleaux)\b/i);
  if (pieces) {
    const n = Number(pieces[1] ?? pieces[2]);
    return { qte: n, base: 'piece', libelle: `lot de ${n}` };
  }
  return null;
}

function nettoyerNom(nom, marque) {
  let n = String(nom ?? '')
    .replace(/\s*[|–-]\s*(grand frais|carrefour|leclerc|auchan|intermarch[ée]|monoprix|lidl|super u|courses u|drive).*$/i, '')
    .replace(/(\d+)\s*[x×]\s*\d+(?:[.,]\d+)?\s*(kg|gr|g|mg|cl|ml|dl|l)\b/gi, '')
    .replace(/\d+(?:[.,]\d+)?\s*(kg|gr|g|mg|cl|ml|dl|l)\b/gi, '')
    .replace(/\b(x\s*\d+|lot de \d+)\b/gi, '');
  if (marque) n = n.replace(new RegExp(marque.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), '');
  return n.replace(/\s{2,}/g, ' ').replace(/^[\s,–-]+|[\s,–-]+$/g, '').toLowerCase();
}

export function ficheProduit(page, categories) {
  const taille = lireTaille(page.taille) ?? lireTaille(page.nom) ?? lireTaille(page.description);
  return {
    nom: nettoyerNom(page.nom, page.marque),
    unite_base: taille?.base ?? 'g',
    format_qte: taille ? Math.round(taille.qte * 1000) / 1000 : '',
    format_libelle: taille?.libelle ?? '',
    categorie_id: rayonPropose(`${page.fil_ariane ?? ''} ${page.nom ?? ''}`, categories),
  };
}
