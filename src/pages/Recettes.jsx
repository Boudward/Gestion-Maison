import { useEffect, useState } from 'react';
import ChoixStyle from '../components/ChoixStyle.jsx';
import PhotoRecette from '../components/PhotoRecette.jsx';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { aller } from '../routeur.js';
import { classerRecette, creerRecette, importerDepuisUrl } from '../recettes.js';
import { CATEGORIES, categorie } from '../lib/categories.js';
import Etoiles from '../components/Etoiles.jsx';
import Catalogue from '../components/Catalogue.jsx';
import { aUneSaison, horsSaison, produitsSaisonniersDe } from '../lib/saisons.js';

const FILTRES = [
  { id: 'toutes', libelle: 'Toutes' },
  { id: 'saison', libelle: '🌿 De saison' },
  { id: 'favoris', libelle: '♥ Favoris' },
  { id: 'notees', libelle: '★ 4 et plus' },
  { id: 'oubliees', libelle: 'Pas faites depuis 1 mois' },
];

export default function Recettes() {
  const { foyer, ingredients } = useFoyer();
  const [recettes, setRecettes] = useState([]);
  const [compositions, setCompositions] = useState(new Map());
  const [aRelier, setARelier] = useState(0);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState('toutes');
  const [url, setUrl] = useState('');
  const [import_, setImport] = useState({ enCours: false });
  const [filtreCategorie, setFiltreCategorie] = useState(null);
  const [info, setInfo] = useState(null);

  useEffect(() => {
    (async () => {
      const [rec, lignes] = await Promise.all([
        supabase.from('recettes').select('*').eq('foyer_id', foyer.id).order('titre'),
        supabase.from('recette_ingredients').select('*').eq('foyer_id', foyer.id),
      ]).then((x) => x.map(verifier));
      const parRecette = new Map();
      for (const l of lignes) parRecette.set(l.recette_id, [...(parRecette.get(l.recette_id) ?? []), l]);
      const m = new Map();
      for (const [id, ls] of parRecette) m.set(id, produitsSaisonniersDe(ls));
      setCompositions(m);
      setARelier(lignes.filter((l) => !l.ingredient_id && !l.hors_courses).length);

      // Classement rétroactif : les recettes jamais classées reçoivent leurs catégories automatiquement
      const aClasser = rec.filter((r) => r.categories == null);
      if (aClasser.length) {
        await Promise.all(aClasser.map(async (r) => {
          r.categories = classerRecette(r, parRecette.get(r.id) ?? [], ingredients);
          verifier(await supabase.from('recettes').update({ categories: r.categories }).eq('id', r.id));
        }));
        setInfo(`${aClasser.length} recette${aClasser.length > 1 ? 's classées' : ' classée'} automatiquement par catégorie. Tu peux ajuster sur chaque recette.`);
      }
      setRecettes(rec);
    })().catch((e) => setInfo(`Erreur : ${e.message}`));
  }, [foyer.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function importer(e) {
    e.preventDefault();
    setImport({ enCours: true });
    try {
      const { recette, erreur, partiel } = await importerDepuisUrl(foyer.id, url, ingredients);
      if (erreur) {
        setImport({ erreur, partiel });
        return;
      }
      aller(`recette/${recette.id}`);
    } catch (err) {
      setImport({ erreur: err.message });
    }
  }

  async function creerManuelle(base = {}) {
    const cree = await creerRecette(foyer.id, { titre: base.titre || 'Nouvelle recette', url_source: base.url_source, image_url: base.image_url, portions: foyer.nb_personnes_defaut }, [], ingredients);
    aller(`recette/${cree.id}`);
  }

  const nbARelier = aRelier;
  const moisCourant = new Date().getMonth() + 1;
  const produitsParId = new Map(ingredients.map((i) => [i.id, i]));
  const saison = (r) => {
    const ids = compositions.get(r.id) ?? [];
    return { hors: horsSaison(ids, produitsParId, moisCourant), saisonniere: ids.some((id) => aUneSaison(produitsParId.get(id))) };
  };
  const ilYAUnMois = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const correspond = (r) => {
    const t = recherche.toLowerCase();
    return r.titre.toLowerCase().includes(t) || (r.categories ?? []).some((c) => categorie(c)?.libelle.toLowerCase().includes(t));
  };
  // Catégories présentes dans la bibliothèque, avec leur nombre de recettes
  const categoriesPresentes = CATEGORIES
    .map((c) => ({ ...c, nb: recettes.filter((r) => (r.categories ?? []).includes(c.id)).length }))
    .filter((c) => c.nb > 0);
  const visibles = recettes
    .filter(correspond)
    .filter((r) => !filtreCategorie || (r.categories ?? []).includes(filtreCategorie))
    .filter((r) => filtre !== 'saison' || saison(r).hors.length === 0)
    .filter((r) => filtre !== 'favoris' || r.favori)
    .filter((r) => filtre !== 'notees' || (r.note ?? 0) >= 4)
    .filter((r) => filtre !== 'oubliees' || (r.nb_realisations > 0 && r.derniere_realisation < ilYAUnMois));

  return (
    <>
      <header className="entete"><h1>Recettes</h1><ChoixStyle /></header>

      <form onSubmit={importer} className="carte pile">
        <label>Importer depuis Jow, Marmiton…
          <input required placeholder="Colle l'adresse de la recette" value={url} onChange={(e) => setUrl(e.target.value)} />
        </label>
        <div className="ligne">
          <button className="principal" disabled={import_.enCours}>{import_.enCours ? 'Import…' : 'Importer'}</button>
          <button type="button" onClick={() => creerManuelle()}>＋ Saisir à la main</button>
        </div>
        {import_.erreur && (
          <div className="erreur">
            <p>{import_.erreur}</p>
            {import_.partiel && <button type="button" onClick={() => creerManuelle(import_.partiel)}>Créer la recette à la main</button>}
          </div>
        )}
      </form>

      {nbARelier > 0 && (
        <a href="#/a-relier" className="info lien-carte">
          <span className="grandit">{nbARelier} ingrédient{nbARelier > 1 ? 's' : ''} de recettes à relier à un produit</span>
          <span aria-hidden="true">›</span>
        </a>
      )}

      {info && <p className="info" onClick={() => setInfo(null)}>{info}</p>}

      <input type="search" placeholder="Chercher une recette ou une catégorie…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
      <div className="ligne filtres">
        {FILTRES.map((f) => (
          <button key={f.id} type="button" className={filtre === f.id ? 'puce active' : 'puce'} onClick={() => setFiltre(f.id)}>{f.libelle}</button>
        ))}
      </div>
      {categoriesPresentes.length > 0 && (
        <div className="ligne filtres-categories">
          <button type="button" className={!filtreCategorie ? 'puce active' : 'puce'} onClick={() => setFiltreCategorie(null)}>Toutes catégories</button>
          {categoriesPresentes.map((c) => (
            <button key={c.id} type="button" className={filtreCategorie === c.id ? 'puce active' : 'puce'} onClick={() => setFiltreCategorie(filtreCategorie === c.id ? null : c.id)}>
              {c.icone} {c.libelle} <span className="discret">{c.nb}</span>
            </button>
          ))}
        </div>
      )}

      <ul className="grille-recettes">
        {visibles.map((r) => (
          <li key={r.id}>
            <a href={`#/recette/${r.id}`} className="carte-recette">
              {r.image_url ? <PhotoRecette url={r.image_url} cadrage={r.cadrage} className="image-carte" /> : <span className="vignette" />}
              <span className="titre">{r.favori ? '♥ ' : ''}{r.titre}</span>
              {(r.categories ?? []).length > 0 && (
                <span className="icones-categories" title={(r.categories ?? []).map((c) => categorie(c)?.libelle).join(', ')}>
                  {(r.categories ?? []).map((c) => categorie(c)?.icone).join(' ')}
                </span>
              )}
              <span className="meta">
                <Etoiles note={r.note} taille="0.8rem" />
                {r.nb_realisations > 0 && <span className="discret"> · faite {r.nb_realisations}×</span>}
                {saison(r).hors.length > 0 && <span className="saison hors" style={{ display: 'block' }}>Hors saison : {saison(r).hors.join(', ')}</span>}
                {saison(r).hors.length === 0 && saison(r).saisonniere && <span className="saison" style={{ display: 'block' }}>🌿 De saison</span>}
              </span>
            </a>
          </li>
        ))}
      </ul>
      {!visibles.length && <p className="discret centre">Aucune recette ici pour l'instant.</p>}

      <Catalogue />
    </>
  );
}
