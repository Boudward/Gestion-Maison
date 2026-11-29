import { useEffect, useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { aller } from '../routeur.js';
import { creerRecette, lignesIngredients, lireRecetteEnLigne } from '../recettes.js';
import Etoiles from '../components/Etoiles.jsx';

const FILTRES = [
  { id: 'toutes', libelle: 'Toutes' },
  { id: 'favoris', libelle: '♥ Favoris' },
  { id: 'notees', libelle: '★ 4 et plus' },
  { id: 'oubliees', libelle: 'Pas faites depuis 1 mois' },
];

export default function Recettes() {
  const { foyer, ingredients } = useFoyer();
  const [recettes, setRecettes] = useState([]);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState('toutes');
  const [url, setUrl] = useState('');
  const [import_, setImport] = useState({ enCours: false });

  useEffect(() => {
    supabase.from('recettes').select('*').eq('foyer_id', foyer.id).order('titre')
      .then((r) => setRecettes(verifier(r)));
  }, [foyer.id]);

  async function importer(e) {
    e.preventDefault();
    setImport({ enCours: true });
    try {
      const { recette, erreur, partiel } = await lireRecetteEnLigne(url.trim());
      if (erreur) {
        setImport({ erreur, partiel: partiel ?? { url_source: url.trim() } });
        return;
      }
      const cree = await creerRecette(foyer.id, recette, lignesIngredients(recette.ingredients, ingredients));
      aller(`recette/${cree.id}?import=1`);
    } catch (err) {
      setImport({ erreur: err.message });
    }
  }

  async function creerManuelle(base = {}) {
    const cree = await creerRecette(foyer.id, { titre: base.titre || 'Nouvelle recette', url_source: base.url_source, image_url: base.image_url, portions: foyer.nb_personnes_defaut }, []);
    aller(`recette/${cree.id}`);
  }

  const ilYAUnMois = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const visibles = recettes
    .filter((r) => r.titre.toLowerCase().includes(recherche.toLowerCase()))
    .filter((r) => filtre !== 'favoris' || r.favori)
    .filter((r) => filtre !== 'notees' || (r.note ?? 0) >= 4)
    .filter((r) => filtre !== 'oubliees' || (r.nb_realisations > 0 && r.derniere_realisation < ilYAUnMois));

  return (
    <>
      <header className="entete"><h1>Recettes</h1></header>

      <form onSubmit={importer} className="carte pile">
        <label>Importer depuis Jow, Marmiton…
          <input type="url" required placeholder="Colle l'adresse de la recette" value={url} onChange={(e) => setUrl(e.target.value)} />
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

      <input type="search" placeholder="Chercher…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
      <div className="ligne filtres">
        {FILTRES.map((f) => (
          <button key={f.id} type="button" className={filtre === f.id ? 'puce active' : 'puce'} onClick={() => setFiltre(f.id)}>{f.libelle}</button>
        ))}
      </div>

      <ul className="grille-recettes">
        {visibles.map((r) => (
          <li key={r.id}>
            <a href={`#/recette/${r.id}`} className="carte-recette">
              {r.image_url ? <img src={r.image_url} alt="" loading="lazy" /> : <span className="vignette" />}
              <span className="titre">{r.favori ? '♥ ' : ''}{r.titre}</span>
              <span className="meta">
                <Etoiles note={r.note} taille="0.8rem" />
                {r.nb_realisations > 0 && <span className="discret"> · faite {r.nb_realisations}×</span>}
              </span>
            </a>
          </li>
        ))}
      </ul>
      {!visibles.length && <p className="discret centre">Aucune recette ici pour l'instant.</p>}
    </>
  );
}
