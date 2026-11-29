// Calcul de la liste de courses à partir du menu de la semaine.
import { versBase, quantiteAchat } from './quantites.js';
import { LIBELLES_UNITES, analyserLigne } from './analyse.js';

function arrondir(n) {
  return Number(n.toFixed(2)).toLocaleString('fr-FR');
}

/**
 * @param repas        créneaux de la semaine ({ etat, recette_id, nb_personnes })
 * @param recettes     Map id -> { titre, portions, ingredients: [{ ingredient_id, quantite, unite, texte_original }] }
 * @param ingredients  Map id -> ingrédient du catalogue
 * @param essentiels   ingrédients essentiels retenus pour cette liste
 * @param idAutres     catégorie des lignes non reconnues
 * @returns articles à insérer (sans liste_id ni foyer_id)
 */
export function calculerArticles({ repas, recettes, ingredients, essentiels = [], idAutres = null }) {
  const parIngredient = new Map();
  const libres = [];

  for (const r of repas) {
    if (r.etat !== 'recette' || !r.recette_id) continue;
    const recette = recettes.get(r.recette_id);
    if (!recette) continue;
    const facteur = r.nb_personnes / (recette.portions || 1);

    for (const ri of recette.ingredients ?? []) {
      const ing = ri.ingredient_id ? ingredients.get(ri.ingredient_id) : null;
      if (!ing) {
        const q = ri.quantite != null ? `${arrondir(ri.quantite * facteur)} ${ri.unite ? LIBELLES_UNITES[ri.unite] ?? ri.unite : ''}`.trim() : '';
        libres.push({
          ingredient_id: null,
          categorie_id: idAutres,
          libelle: (ri.quantite != null && analyserLigne(ri.texte_original).nom) || ri.texte_original,
          quantite_texte: q,
          detail: recette.titre,
          source: 'menu',
        });
        continue;
      }
      const ligne = parIngredient.get(ing.id) ?? { ing, base: 0, autres: [], recettes: new Set() };
      const base = versBase(ri.quantite != null ? ri.quantite * facteur : null, ri.unite, ing);
      if (base != null) ligne.base += base;
      else if (ri.quantite != null) {
        ligne.autres.push(`${arrondir(ri.quantite * facteur)} ${LIBELLES_UNITES[ri.unite] ?? ri.unite ?? ''}`.trim());
      }
      ligne.recettes.add(recette.titre);
      parIngredient.set(ing.id, ligne);
    }
  }

  const articles = [];
  for (const { ing, base, autres, recettes: titres } of parIngredient.values()) {
    let quantite = quantiteAchat(base, ing);
    if (autres.length) quantite = [quantite, ...autres].filter(Boolean).join(' + ');
    articles.push({
      ingredient_id: ing.id,
      categorie_id: ing.categorie_id ?? idAutres,
      libelle: ing.nom,
      quantite_texte: quantite,
      detail: [...titres].join(', '),
      source: 'menu',
    });
  }

  for (const ing of essentiels) {
    if (parIngredient.has(ing.id)) continue;
    articles.push({
      ingredient_id: ing.id,
      categorie_id: ing.categorie_id ?? idAutres,
      libelle: ing.nom,
      quantite_texte: quantiteAchat(0, ing),
      detail: 'Essentiel',
      source: 'essentiel',
    });
  }

  return [...articles, ...libres];
}

// Regroupe les articles par rayon, dans l'ordre du magasin
export function grouperParRayon(articles, categories, ordre) {
  const rang = (id) => ordre.get(id) ?? 999;
  const groupes = new Map();
  for (const a of articles) {
    const cle = a.categorie_id ?? 'sans';
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle).push(a);
  }
  return [...groupes.entries()]
    .map(([id, items]) => ({
      id,
      nom: categories.find((c) => c.id === id)?.nom ?? 'Autres',
      items: items.sort((a, b) => Number(a.coche) - Number(b.coche) || a.libelle.localeCompare(b.libelle, 'fr')),
    }))
    .sort((a, b) => rang(a.id) - rang(b.id));
}
