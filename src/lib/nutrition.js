// Macronutriments d'une recette, calculés à partir des valeurs pour 100 g (ou 100 ml) des produits.
import { versBase } from './quantites.js';

// Quantités trop petites pour compter (une pincée de sel, un brin de thym)
const NEGLIGEABLES = ['pincee', 'brin', 'feuille', 'poignee'];

// Quantité de la ligne en grammes (ou ml pour un produit au volume), null si impossible à convertir
export function quantitePour100(ligne, ing) {
  const base = versBase(ligne.quantite, ligne.unite, ing);
  if (base == null) return null;
  if (ing.unite_base === 'piece') return ing.poids_piece ? base * Number(ing.poids_piece) : null;
  return base;
}

/**
 * @returns { parPortion: { kcal, proteines, glucides, lipides }, prisEnCompte, aCompter, manquants: [texte] }
 */
export function macrosRecette(lignes, produitsParId, portions = 1) {
  const total = { kcal: 0, proteines: 0, glucides: 0, lipides: 0 };
  const manquants = [];
  let prisEnCompte = 0;
  let aCompter = 0;
  for (const l of lignes) {
    if (l.hors_courses || l.quantite == null || NEGLIGEABLES.includes(l.unite)) continue; // « sel, poivre », « 1 pincée »…
    aCompter += 1;
    const ing = l.ingredient_id ? produitsParId.get(l.ingredient_id) : null;
    const q = ing && ing.kcal_100 != null ? quantitePour100(l, ing) : null;
    if (q == null) {
      manquants.push(l.texte_original);
      continue;
    }
    prisEnCompte += 1;
    total.kcal += (q / 100) * Number(ing.kcal_100);
    total.proteines += (q / 100) * Number(ing.proteines_100 ?? 0);
    total.glucides += (q / 100) * Number(ing.glucides_100 ?? 0);
    total.lipides += (q / 100) * Number(ing.lipides_100 ?? 0);
  }
  const n = portions || 1;
  const parPortion = Object.fromEntries(Object.entries(total).map(([k, v]) => [k, Math.round(v / n)]));
  return { parPortion, prisEnCompte, aCompter, manquants };
}

// Assez d'ingrédients pris en compte pour que le chiffre ait du sens (70 %)
export function calculFiable(m) {
  return m.aCompter > 0 && m.prisEnCompte / m.aCompter >= 0.7;
}
