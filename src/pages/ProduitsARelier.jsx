// Ingrédients de recettes qui ne sont reliés à aucun produit du catalogue.
// Regroupés par nom : on relie un groupe en une fois, et le nom est retenu pour les prochains imports.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { analyserLigne, normaliser } from '../lib/analyse.js';
import Feuille from '../components/Feuille.jsx';
import FormIngredient from '../components/FormIngredient.jsx';

export default function ProduitsARelier() {
  const { foyer, ingredients, categories, recharger } = useFoyer();
  const [lignes, setLignes] = useState(null);
  const [exclues, setExclues] = useState([]);
  const [titres, setTitres] = useState(new Map());
  const [choix, setChoix] = useState({}); // groupe -> produit choisi
  const [creation, setCreation] = useState(null); // groupe pour lequel on crée un produit
  const [message, setMessage] = useState(null);

  const charger = useCallback(async () => {
    const [l, x, r] = await Promise.all([
      supabase.from('recette_ingredients').select('*').eq('foyer_id', foyer.id).is('ingredient_id', null).eq('hors_courses', false),
      supabase.from('recette_ingredients').select('*').eq('foyer_id', foyer.id).eq('hors_courses', true),
      supabase.from('recettes').select('id, titre').eq('foyer_id', foyer.id),
    ]).then((res) => res.map(verifier));
    setLignes(l);
    setExclues(x);
    setTitres(new Map(r.map((t) => [t.id, t.titre])));
  }, [foyer.id]);

  useEffect(() => {
    charger().catch((e) => setMessage({ erreur: e.message }));
  }, [charger]);

  // Regroupement par nom d'ingrédient (« 50 cl de lait » et « 1 l de lait » -> lait)
  const regrouper = (ls) => {
    const g = new Map();
    for (const l of ls) {
      const nom = analyserLigne(l.texte_original).nom || l.texte_original;
      const cle = normaliser(nom);
      if (!g.has(cle)) g.set(cle, { cle, nom: nom.toLowerCase(), lignes: [] });
      g.get(cle).lignes.push(l);
    }
    return [...g.values()].sort((a, b) => b.lignes.length - a.lignes.length || a.nom.localeCompare(b.nom, 'fr'));
  };
  const groupes = useMemo(() => regrouper(lignes ?? []), [lignes]);
  const groupesExclus = useMemo(() => regrouper(exclues), [exclues]);

  const parRayon = useMemo(() => categories.map((c) => ({ ...c, items: ingredients.filter((i) => i.categorie_id === c.id) }))
    .filter((c) => c.items.length), [categories, ingredients]);

  async function relier(groupe, produit) {
    verifier(await supabase.from('recette_ingredients').update({ ingredient_id: produit.id }).in('id', groupe.lignes.map((l) => l.id)));
    // Le nom est retenu : les prochaines recettes avec cet ingrédient seront reliées d'office
    const connus = [produit.nom, ...(produit.alias ?? [])].map(normaliser);
    if (!connus.includes(groupe.cle)) {
      verifier(await supabase.from('ingredients').update({ alias: [...(produit.alias ?? []), groupe.nom] }).eq('id', produit.id));
    }
    setMessage({ ok: `« ${groupe.nom} » relié à ${produit.nom} dans ${groupe.lignes.length} recette${groupe.lignes.length > 1 ? 's' : ''}.` });
    await recharger();
    await charger();
  }

  async function exclure(groupe, valeur) {
    verifier(await supabase.from('recette_ingredients').update({ hors_courses: valeur }).in('id', groupe.lignes.map((l) => l.id)));
    await charger();
  }

  const recettesDe = (groupe) => [...new Set(groupe.lignes.map((l) => titres.get(l.recette_id)).filter(Boolean))];

  if (!lignes) return <p>Chargement…</p>;

  return (
    <>
      <header className="entete">
        <a href="#/reglages" className="bouton discret" aria-label="Retour aux réglages">‹</a>
        <h1 className="grandit">Produits à relier</h1>
      </header>
      <p className="discret">
        Ces ingrédients de recettes ne sont reliés à aucun produit : ils arrivent dans « Autres » sur la liste de courses,
        sans rayon ni conditionnement. Relie-les une fois : l'appli retient le nom pour les prochaines recettes.
      </p>
      {message && <p className={message.erreur ? 'erreur' : 'info'} onClick={() => setMessage(null)}>{message.erreur ?? message.ok}</p>}
      {!groupes.length && <p className="info">Tout est relié 👍</p>}

      <ul className="groupes-a-relier">
        {groupes.map((g) => {
          const produitId = choix[g.cle] ?? '';
          const produit = ingredients.find((i) => i.id === produitId);
          return (
            <li key={g.cle} className="carte pile">
              <div className="ligne">
                <strong className="grandit">{g.nom}</strong>
                <span className="pastille">{g.lignes.length} recette{g.lignes.length > 1 ? 's' : ''}</span>
              </div>
              <p className="discret">{recettesDe(g).join(' · ')}</p>
              <p className="discret">ex. « {g.lignes[0].texte_original} »</p>
              <div className="ligne">
                <select className="grandit" value={produitId} onChange={(e) => setChoix({ ...choix, [g.cle]: e.target.value })} aria-label={`Produit pour ${g.nom}`}>
                  <option value="">— choisir un produit —</option>
                  {parRayon.map((c) => (
                    <optgroup key={c.id} label={c.nom}>
                      {c.items.map((i) => <option key={i.id} value={i.id}>{i.nom}</option>)}
                    </optgroup>
                  ))}
                </select>
                <button type="button" className="principal" disabled={!produit} onClick={() => relier(g, produit)}>Relier</button>
              </div>
              <div className="ligne">
                <button type="button" onClick={() => setCreation(g)}>＋ Créer le produit « {g.nom} »</button>
                <button type="button" className="lien" onClick={() => exclure(g, true)}>Pas dans les courses (sel, eau…)</button>
              </div>
            </li>
          );
        })}
      </ul>

      {groupesExclus.length > 0 && (
        <details className="carte">
          <summary>Jamais dans les courses ({groupesExclus.length})</summary>
          <ul className="liste-simple">
            {groupesExclus.map((g) => (
              <li key={g.cle} className="ligne">
                <span className="grandit">{g.nom} <span className="discret">({g.lignes.length})</span></span>
                <button type="button" className="lien" onClick={() => exclure(g, false)}>Remettre</button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {creation && (
        <Feuille titre="Nouveau produit" onFermer={() => setCreation(null)}>
          <FormIngredient
            nomInitial={creation.nom}
            onTermine={async (produit) => {
              const g = creation;
              setCreation(null);
              await relier(g, produit);
            }}
          />
        </Feuille>
      )}
    </>
  );
}
