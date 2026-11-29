// Calcul de la liste de courses à partir du menu de la semaine.
import { achat, texteAchat, versBase } from './quantites.js';
import { LIBELLES_UNITES, analyserLigne } from './analyse.js';

// Recettes qui se cuisinent en entier : on ne fait pas une demi-quiche ni un demi-gâteau
const PLATS_ENTIERS = /\b(quiches?|tartes?|tartelettes?|tourtes?|g[âa]teaux?|cakes?|clafoutis|flans?|pizzas?|cheesecakes?|fondants?|moelleux|brownies?|bûches?|buches?|charlottes?|tiramisu|lasagnes?|terrines?|pâtés? en cro[ûu]te)\b/i;

export function estIndivisibleParDefaut(titre) {
  return PLATS_ENTIERS.test(String(titre ?? ''));
}

// Nombre de fois qu'on cuisine la recette pour nb personnes ; recette entière = arrondi au-dessus
export function facteurRecette(nbPersonnes, recette) {
  const parts = nbPersonnes / (recette.portions || 1);
  return recette.indivisible ? Math.max(1, Math.ceil(parts - 1e-9)) : parts;
}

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
  const libres = new Map(); // lignes non reliées au catalogue, additionnées si identiques

  for (const r of repas) {
    if (r.etat !== 'recette' || !r.recette_id) continue;
    const recette = recettes.get(r.recette_id);
    if (!recette) continue;
    const facteur = facteurRecette(r.nb_personnes, recette);

    for (const ri of recette.ingredients ?? []) {
      if (ri.hors_courses) continue; // sel, eau… jamais dans les courses
      const ing = ri.ingredient_id ? ingredients.get(ri.ingredient_id) : null;
      if (!ing) {
        const libelle = (ri.quantite != null && analyserLigne(ri.texte_original).nom) || ri.texte_original;
        const cle = `${libelle.toLowerCase()}|${ri.unite ?? ''}`;
        const ligne = libres.get(cle) ?? { libelle, unite: ri.unite, quantite: null, recettes: new Set() };
        if (ri.quantite != null) ligne.quantite = (ligne.quantite ?? 0) + ri.quantite * facteur;
        ligne.recettes.add(recette.titre);
        libres.set(cle, ligne);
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
    const a = { ...achat(base, ing), complement: autres.join(' + ') || null };
    articles.push({
      ingredient_id: ing.id,
      categorie_id: ing.categorie_id ?? idAutres,
      libelle: ing.nom,
      quantite_nb: a.nb,
      unite_achat: a.unite,
      mode_achat: a.mode,
      complement: a.complement,
      quantite_texte: texteAchat(a, ing),
      detail: [...titres].join(', '),
      source: 'menu',
    });
  }

  for (const ing of essentiels) {
    if (parIngredient.has(ing.id)) continue;
    const a = achat(0, ing);
    articles.push({
      ingredient_id: ing.id,
      categorie_id: ing.categorie_id ?? idAutres,
      libelle: ing.nom,
      quantite_nb: a.nb ?? 1,
      unite_achat: a.unite ?? '',
      mode_achat: a.mode ?? 'libre',
      complement: null,
      quantite_texte: a.nb == null ? '' : texteAchat(a, ing),
      detail: 'Essentiel',
      source: 'essentiel',
    });
  }

  for (const l of libres.values()) {
    const unite = l.unite ? LIBELLES_UNITES[l.unite] ?? l.unite : '';
    articles.push({
      ingredient_id: null,
      categorie_id: idAutres,
      libelle: l.libelle,
      quantite_nb: l.quantite != null ? Number(l.quantite.toFixed(2)) : null,
      unite_achat: unite,
      mode_achat: 'libre',
      complement: null,
      quantite_texte: l.quantite != null ? `${arrondir(l.quantite)} ${unite}`.trim() : '',
      detail: [...l.recettes].join(', '),
      source: 'menu',
    });
  }

  return articles;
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
