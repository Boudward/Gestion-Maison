// Ajouter une recette Jow (ou d'un autre site) directement sur un repas :
// 1. ouvrir Jow, 2. copier le lien de la recette, 3. revenir et toucher « Coller et ajouter »
import { useState } from 'react';
import { useFoyer } from '../foyer.jsx';
import { importerDepuisUrl } from '../recettes.js';

export default function ImportJow({ onImportee }) {
  const { foyer, ingredients } = useFoyer();
  const [lien, setLien] = useState('');
  const [etat, setEtat] = useState({});
  const [deroule, setDeroule] = useState(false); // section repliée : seul le titre est visible

  async function importer(texte) {
    setEtat({ enCours: true });
    try {
      const res = await importerDepuisUrl(foyer.id, texte, ingredients);
      if (res.erreur) setEtat({ erreur: res.erreur });
      else await onImportee(res.recette, res.nbARelier);
    } catch (e) {
      setEtat({ erreur: e.message });
    }
  }

  async function collerEtAjouter() {
    try {
      const texte = await navigator.clipboard.readText();
      if (!texte) throw new Error('vide');
      setLien(texte);
      await importer(texte);
    } catch {
      setEtat({ erreur: 'Collage automatique impossible : colle le lien dans le champ ci-dessous.' });
    }
  }

  return (
    <div className="import-jow pile">
      <button type="button" className="titre-repliable" aria-expanded={deroule} onClick={() => setDeroule(!deroule)}>
        <span>{deroule ? '▾' : '▸'} Une recette Jow…</span>
      </button>
      {deroule && (
      <>
      <ol className="etapes-jow">
        <li><a className="bouton" href="https://jow.fr" target="_blank" rel="noreferrer">🔎 Ouvrir Jow</a></li>
        <li>Sur la recette choisie : <strong>Partager › Copier le lien</strong></li>
        <li>
          <button type="button" className="principal" onClick={collerEtAjouter} disabled={etat.enCours}>
            {etat.enCours ? 'Import…' : '📋 Coller et ajouter au repas'}
          </button>
        </li>
      </ol>
      <form className="ligne" onSubmit={(e) => { e.preventDefault(); importer(lien); }}>
        <input className="grandit" placeholder="ou colle le lien ici" value={lien} onChange={(e) => setLien(e.target.value)} />
        <button disabled={etat.enCours || !lien.trim()}>Ajouter</button>
      </form>
      {etat.erreur && <p className="erreur">{etat.erreur}</p>}
      </>
      )}
    </div>
  );
}
