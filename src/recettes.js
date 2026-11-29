// Import d'une recette depuis une adresse web, puis enregistrement
import { supabase, verifier } from './supabase.js';
import { analyserLigne, rapprocher } from './lib/analyse.js';

// Appelle la fonction serveur "import-recette"
export async function lireRecetteEnLigne(url) {
  const { data, error } = await supabase.functions.invoke('import-recette', { body: { url } });
  if (!error) return { recette: data };
  let corps = null;
  try {
    corps = await error.context?.json();
  } catch {
    // pas de corps JSON
  }
  return { erreur: corps?.erreur ?? error.message, partiel: corps };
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
  }).select().single());
  if (lignes.length) {
    verifier(await supabase.from('recette_ingredients').insert(
      lignes.map((l) => ({ ...l, foyer_id: foyerId, recette_id: cree.id })),
    ));
  }
  return cree;
}
