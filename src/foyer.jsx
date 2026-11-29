// Données partagées du foyer : réglages, rayons, magasins, catalogue d'ingrédients
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase, verifier } from './supabase.js';

const Contexte = createContext(null);

export function useFoyer() {
  return useContext(Contexte);
}

export function FoyerProvider({ session, children }) {
  const [etat, setEtat] = useState({ chargement: true });

  const charger = useCallback(async () => {
    const membres = verifier(await supabase.from('membres').select('foyer_id').eq('user_id', session.user.id));
    if (!membres.length) {
      setEtat({ chargement: false, foyer: null });
      return;
    }
    const foyerId = membres[0].foyer_id;
    const [foyer, categories, magasins, ordres, ingredients, tousMembres] = await Promise.all([
      supabase.from('foyers').select('*').eq('id', foyerId).single(),
      supabase.from('categories').select('*').eq('foyer_id', foyerId).order('nom'),
      supabase.from('magasins').select('*').eq('foyer_id', foyerId).order('nom'),
      supabase.from('magasin_categories').select('*').eq('foyer_id', foyerId),
      supabase.from('ingredients').select('*').eq('foyer_id', foyerId).order('nom'),
      supabase.from('membres').select('*').eq('foyer_id', foyerId),
    ]).then((r) => r.map(verifier));

    setEtat({
      chargement: false,
      foyer,
      categories,
      magasins,
      ordres,
      ingredients,
      membres: tousMembres,
    });
  }, [session.user.id]);

  useEffect(() => {
    charger().catch((e) => setEtat({ chargement: false, erreur: e.message }));
  }, [charger]);

  // Ordre des rayons d'un magasin : Map categorie_id -> rang
  const ordreMagasin = useCallback(
    (magasinId) => new Map((etat.ordres ?? []).filter((o) => o.magasin_id === magasinId).map((o) => [o.categorie_id, o.ordre])),
    [etat.ordres],
  );

  const magasinParDefaut = etat.magasins?.find((m) => m.par_defaut) ?? etat.magasins?.[0];
  const idAutres = etat.categories?.find((c) => c.nom === 'Autres')?.id ?? null;

  return (
    <Contexte.Provider value={{ ...etat, session, recharger: charger, ordreMagasin, magasinParDefaut, idAutres }}>
      {children}
    </Contexte.Provider>
  );
}
