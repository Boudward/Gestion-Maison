// Choisir un produit du catalogue sans faire défiler une longue liste :
// suggestions d'après le nom, puis rayon, puis produits du rayon en grille. Un toucher suffit.
import { useMemo, useState } from 'react';
import { useFoyer } from '../foyer.jsx';
import { normaliser } from '../lib/analyse.js';
import { rayonPropose } from '../lib/produits.js';

// Produits dont un mot (ou un autre nom) rappelle le nom cherché
function suggestions(nom, produits) {
  const mots = normaliser(nom).split(' ').filter((m) => m.length > 2);
  if (!mots.length) return [];
  return produits
    .map((p) => {
      const noms = [p.nom, ...(p.alias ?? [])].map(normaliser);
      const score = Math.max(...noms.map((n) => mots.filter((m) => ` ${n} `.includes(` ${m} `) || n.startsWith(m)).length));
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.nom.length - b.p.nom.length)
    .slice(0, 6)
    .map((x) => x.p);
}

export default function ChoixProduit({ nom = '', actuel = null, onChoisir, onCreer, onHorsCourses }) {
  const { ingredients, categories, ordreMagasin, magasinParDefaut } = useFoyer();
  const [rayon, setRayon] = useState(() => (actuel ? ingredients.find((i) => i.id === actuel)?.categorie_id : rayonPropose(nom, categories)) ?? null);
  const [recherche, setRecherche] = useState('');

  // Rayons dans l'ordre du magasin, avec leur nombre de produits
  const ordre = ordreMagasin(magasinParDefaut?.id);
  const rayons = useMemo(() => categories
    .map((c) => ({ ...c, nb: ingredients.filter((i) => i.categorie_id === c.id).length }))
    .filter((c) => c.nb > 0)
    .sort((a, b) => (ordre.get(a.id) ?? 999) - (ordre.get(b.id) ?? 999)), [categories, ingredients, ordre]);

  const proposes = useMemo(() => suggestions(nom, ingredients), [nom, ingredients]);
  const t = normaliser(recherche);
  const affiches = t
    ? ingredients.filter((i) => [i.nom, ...(i.alias ?? [])].some((n) => normaliser(n).includes(t)))
    : ingredients.filter((i) => i.categorie_id === rayon);
  const tries = [...affiches].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

  const bouton = (p) => (
    <button key={p.id} type="button" className={`choix-produit ${p.id === actuel ? 'actif' : ''}`} onClick={() => onChoisir(p)}>
      {p.nom}
    </button>
  );

  return (
    <div className="pile choix-produit-panneau">
      {proposes.length > 0 && (
        <div className="pile">
          <h3>Suggestions pour « {nom} »</h3>
          <div className="grille-choix">{proposes.map(bouton)}</div>
        </div>
      )}

      <input type="search" placeholder="Chercher dans tout le catalogue…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />

      {!t && (
        <div className="pile">
          <h3>1. Rayon</h3>
          <div className="grille-rayons">
            {rayons.map((c) => (
              <button key={c.id} type="button" className={`choix-rayon ${rayon === c.id ? 'actif' : ''}`} onClick={() => setRayon(c.id)}>
                {c.nom} <span className="discret">{c.nb}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {(t || rayon) && (
        <div className="pile">
          <h3>{t ? `Résultats (${tries.length})` : `2. Produit · ${categories.find((c) => c.id === rayon)?.nom ?? ''}`}</h3>
          <div className="grille-choix">{tries.map(bouton)}</div>
          {!tries.length && <p className="discret">Aucun produit trouvé.</p>}
        </div>
      )}

      <div className="ligne actions-choix">
        {onCreer && <button type="button" onClick={() => onCreer(recherche || nom)}>＋ Créer « {recherche || nom} »</button>}
        {onHorsCourses && <button type="button" className="lien" onClick={onHorsCourses}>🚫 Pas dans les courses (sel, eau…)</button>}
      </div>
    </div>
  );
}
