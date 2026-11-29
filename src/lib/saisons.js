// Saisonnalité : un produit a une liste de mois (1 = janvier) ; vide ou absente = toute l'année.
// Une recette est de saison si tous ses produits saisonniers le sont pour le mois du repas.

export const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function aUneSaison(produit) {
  return Array.isArray(produit?.saison) && produit.saison.length > 0 && produit.saison.length < 12;
}

export function estDeSaison(produit, mois) {
  return !aUneSaison(produit) || produit.saison.includes(mois);
}

// Produits de la recette hors saison pour ce mois (noms), sans doublon
export function horsSaison(idsProduits, produitsParId, mois) {
  const noms = new Set();
  for (const id of idsProduits) {
    const p = produitsParId.get(id);
    if (p && !estDeSaison(p, mois)) noms.add(p.nom);
  }
  return [...noms];
}

// "juin à sept." ; "nov. à mars" ; "mars, mai" ; "toute l'année"
export function libelleSaison(saison) {
  if (!saison?.length || saison.length >= 12) return "toute l'année";
  const mois = [...saison].sort((a, b) => a - b);
  // Plage continue, éventuellement à cheval sur la fin d'année
  for (let debut = 0; debut < mois.length; debut++) {
    const tour = [...mois.slice(debut), ...mois.slice(0, debut)];
    const continu = tour.every((m, i) => i === 0 || m === (tour[i - 1] % 12) + 1);
    if (continu) return tour.length === 1 ? MOIS_COURTS[tour[0] - 1] : `${MOIS_COURTS[tour[0] - 1]} à ${MOIS_COURTS[tour.at(-1) - 1]}`;
  }
  return mois.map((m) => MOIS_COURTS[m - 1]).join(', ');
}

// Forme conservée d'un produit (conserve, surgelé, séché…) : disponible toute l'année.
// "chair de tomate", "tomates pelées en boîte", "petits pois surgelés" -> vrai
const MOTS_CONSERVE = ['conserve', 'boite', 'bocal', 'concasse', 'pele', 'pulpe', 'chair', 'coulis', 'passata',
  'puree', 'concentre', 'surgele', 'congele', 'seche', 'sec', 'confit', 'en poudre', 'deshydrate', 'jus'];

const racine = (m) => m.replace(/[es]+$/, '');
const RACINES = MOTS_CONSERVE.map((m) => ` ${m.split(' ').map(racine).join(' ')} `);

export function estFormeConservee(texte) {
  const mots = String(texte ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean).map(racine);
  const joint = ` ${mots.join(' ')} `;
  return RACINES.some((r) => joint.includes(r));
}

// Produits d'une recette concernés par la saison : on écarte les lignes en conserve, surgelées…
export function produitsSaisonniersDe(lignes) {
  return lignes.filter((l) => l.ingredient_id && !estFormeConservee(l.texte_original)).map((l) => l.ingredient_id);
}
