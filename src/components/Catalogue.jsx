// Catalogue des produits : rayon, conditionnement, saison, essentiels
import { useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import Feuille from './Feuille.jsx';
import FormIngredient from './FormIngredient.jsx';
import { aUneSaison, estDeSaison, libelleSaison } from '../lib/saisons.js';

export default function Catalogue() {
  const { ingredients, categories, recharger } = useFoyer();
  const [recherche, setRecherche] = useState('');
  const [edition, setEdition] = useState(null); // ingrédient, ou {} pour un nouveau
  const [essentielsSeuls, setEssentielsSeuls] = useState(false);

  const visibles = ingredients
    .filter((i) => i.nom.toLowerCase().includes(recherche.toLowerCase()))
    .filter((i) => !essentielsSeuls || i.essentiel);

  async function basculerEssentiel(i) {
    // Pas essentiel -> chaque semaine -> à vérifier -> pas essentiel
    const suivant = !i.essentiel
      ? { essentiel: true, essentiel_a_verifier: false }
      : !i.essentiel_a_verifier ? { essentiel: true, essentiel_a_verifier: true } : { essentiel: false, essentiel_a_verifier: false };
    verifier(await supabase.from('ingredients').update(suivant).eq('id', i.id));
    await recharger();
  }

  return (
    <section className="carte pile">
      <h2>Catalogue de produits</h2>
      <p className="discret">
        Le rayon et le conditionnement servent à ranger et arrondir la liste. Essentiels :
        <span className="etoile-ess oui"> ★</span> chaque semaine (coché d'office),
        <span className="etoile-ess verifier"> ★</span> à vérifier (proposé décoché). Touche l'étoile pour changer.
      </p>
      <div className="ligne">
        <input type="search" className="grandit" placeholder="Chercher…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        <button type="button" onClick={() => setEdition({})}>＋</button>
      </div>
      <label className="case"><input type="checkbox" checked={essentielsSeuls} onChange={(e) => setEssentielsSeuls(e.target.checked)} /> Essentiels seulement</label>
      <ul className="catalogue">
        {visibles.map((i) => (
          <li key={i.id}>
            <button type="button" className={`etoile-ess ${i.essentiel ? (i.essentiel_a_verifier ? 'verifier' : 'oui') : ''}`} onClick={() => basculerEssentiel(i)}
              aria-label={`${i.nom} : ${i.essentiel ? (i.essentiel_a_verifier ? 'essentiel à vérifier' : 'essentiel chaque semaine') : 'pas un essentiel'}`}>
              {i.essentiel ? '★' : '☆'}
            </button>
            <button type="button" className="grandit ligne-catalogue" onClick={() => setEdition(i)}>
              <span>{i.nom}</span>
              <span className="discret">
                {categories.find((c) => c.id === i.categorie_id)?.nom ?? '—'} · {i.format_libelle ?? 'vrac'}
                {aUneSaison(i) && <> · {estDeSaison(i, new Date().getMonth() + 1) ? '🌿' : '⏸'} {libelleSaison(i.saison)}</>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {edition && (
        <Feuille titre={edition.id ? edition.nom : 'Nouveau produit'} onFermer={() => setEdition(null)}>
          <FormIngredient ingredient={edition.id ? edition : null} nomInitial={recherche} onTermine={() => setEdition(null)} />
        </Feuille>
      )}
    </section>
  );
}
