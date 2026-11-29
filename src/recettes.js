// Import d'une recette depuis une adresse web, puis enregistrement
import { supabase, verifier } from './supabase.js';
import { analyserLigne, extraireUrl, rapprocher } from './lib/analyse.js';
import { estIndivisibleParDefaut } from './lib/courses.js';

// Appelle la fonction serveur "import-recette" (recette, ou produit avec mode: 'produit')
async function appelerImport(corpsRequete) {
  const { data, error } = await supabase.functions.invoke('import-recette', { body: corpsRequete });
  if (!error) return { donnees: data };
  if (error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') {
    return {
      erreur: "La fonction d'import ne répond pas. Dans Supabase > Edge Functions, vérifie qu'elle existe sous le nom « import-recette » et que « Verify JWT » est désactivé.",
    };
  }
  let corps = null;
  try {
    corps = await error.context?.json();
  } catch {
    // pas de corps JSON
  }
  return { erreur: corps?.erreur ?? error.message, partiel: corps };
}

export async function lireRecetteEnLigne(url) {
  const { donnees, ...reste } = await appelerImport({ url });
  return donnees ? { recette: donnees } : reste;
}

// Lit une page produit d'enseigne : { produit } ou { erreur }
export async function lireProduitEnLigne(texteOuUrl) {
  const url = extraireUrl(texteOuUrl);
  if (!url) return { erreur: 'Aucune adresse web trouvée dans le texte collé.' };
  const { donnees, erreur } = await appelerImport({ url, mode: 'produit' });
  return donnees ? { produit: donnees } : { erreur };
}

// Transforme les lignes de texte en ingrédients rapprochés du catalogue
export function lignesIngredients(textes, catalogue) {
  return textes.map((texte, position) => {
    const { quantite, unite, nom } = analyserLigne(texte);
    const ing = rapprocher(nom || texte, catalogue);
    return { texte_original: texte, quantite, unite, ingredient_id: ing?.id ?? null, position };
  });
}

export async function creerRecette(foyerId, recette, lignes) {
  const cree = verifier(await supabase.from('recettes').insert({
    foyer_id: foyerId,
    titre: recette.titre || 'Nouvelle recette',
    url_source: recette.url_source ?? null,
    image_url: recette.image_url ?? null,
    portions: recette.portions ?? 4,
    temps_total: recette.temps_total ?? null,
    etapes: recette.etapes ?? [],
    indivisible: estIndivisibleParDefaut(recette.titre),
  }).select().single());
  if (lignes.length) {
    verifier(await supabase.from('recette_ingredients').insert(
      lignes.map((l) => ({ ...l, foyer_id: foyerId, recette_id: cree.id })),
    ));
  }
  return cree;
}

// Importe une recette depuis son adresse, sans doublon si elle est déjà dans la bibliothèque.
// Renvoie { recette, existante, nbARelier } ou { erreur, partiel }
export async function importerDepuisUrl(foyerId, texteOuUrl, catalogue) {
  const url = extraireUrl(texteOuUrl);
  if (!url) return { erreur: "Aucune adresse web trouvée dans le texte collé." };

  const deja = verifier(await supabase.from('recettes').select('*').eq('foyer_id', foyerId).eq('url_source', url).limit(1));
  if (deja.length) return { recette: deja[0], existante: true, nbARelier: 0 };

  const { recette, erreur, partiel } = await lireRecetteEnLigne(url);
  if (erreur) return { erreur, partiel: partiel ?? { url_source: url } };
  const lignes = lignesIngredients(recette.ingredients ?? [], catalogue);
  // L'adresse collée sert de référence pour éviter les doublons
  const cree = await creerRecette(foyerId, { ...recette, url_source: url }, lignes);
  return { recette: cree, existante: false, nbARelier: lignes.filter((l) => !l.ingredient_id).length };
}
