// Création ou modification d'un ingrédient du catalogue
import { useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';

const UNITES_BASE = [
  { id: 'g', libelle: 'au poids (g)' },
  { id: 'ml', libelle: 'au volume (ml)' },
  { id: 'piece', libelle: 'à la pièce' },
];

export default function FormIngredient({ ingredient, nomInitial = '', onTermine }) {
  const { foyer, categories, recharger } = useFoyer();
  const [v, setV] = useState(() => ({
    nom: ingredient?.nom ?? nomInitial.toLowerCase(),
    categorie_id: ingredient?.categorie_id ?? categories.find((c) => c.nom === 'Autres')?.id ?? '',
    unite_base: ingredient?.unite_base ?? 'g',
    format_qte: ingredient?.format_qte ?? '',
    format_libelle: ingredient?.format_libelle ?? '',
    poids_piece: ingredient?.poids_piece ?? '',
    alias: (ingredient?.alias ?? []).join(', '),
    essentiel: ingredient?.essentiel ?? false,
    perissable: ingredient?.perissable ?? false,
  }));
  const [erreur, setErreur] = useState(null);
  const maj = (cle) => (e) => setV({ ...v, [cle]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function valider(e) {
    e.preventDefault();
    const ligne = {
      foyer_id: foyer.id,
      nom: v.nom.trim(),
      categorie_id: v.categorie_id || null,
      unite_base: v.unite_base,
      format_qte: v.format_qte === '' ? null : Number(v.format_qte),
      format_libelle: v.format_libelle.trim() || null,
      poids_piece: v.poids_piece === '' ? null : Number(v.poids_piece),
      alias: v.alias.split(',').map((a) => a.trim()).filter(Boolean),
      essentiel: v.essentiel,
      perissable: v.perissable,
    };
    try {
      const res = ingredient
        ? verifier(await supabase.from('ingredients').update(ligne).eq('id', ingredient.id).select().single())
        : verifier(await supabase.from('ingredients').insert(ligne).select().single());
      await recharger();
      onTermine?.(res);
    } catch (err) {
      setErreur(err.message.includes('duplicate') ? 'Cet ingrédient existe déjà.' : err.message);
    }
  }

  const unite = { g: 'g', ml: 'ml', piece: 'pièces' }[v.unite_base];

  return (
    <form onSubmit={valider} className="pile">
      <label>Nom<input required value={v.nom} onChange={maj('nom')} /></label>
      <label>Rayon
        <select value={v.categorie_id} onChange={maj('categorie_id')}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
      </label>
      <label>Se compte
        <select value={v.unite_base} onChange={maj('unite_base')}>
          {UNITES_BASE.map((u) => <option key={u.id} value={u.id}>{u.libelle}</option>)}
        </select>
      </label>
      <fieldset className="pile">
        <legend>Conditionnement en magasin (laisser vide si vendu en vrac)</legend>
        <div className="ligne">
          <label className="grandit">Contenance ({unite})<input type="number" min="0" step="any" value={v.format_qte} onChange={maj('format_qte')} placeholder="ex. 1000" /></label>
          <label className="grandit">Libellé<input value={v.format_libelle} onChange={maj('format_libelle')} placeholder="ex. paquet de 1 kg" /></label>
        </div>
      </fieldset>
      {v.unite_base !== 'ml' && (
        <label>Poids d'une pièce (g, facultatif)<input type="number" min="0" step="any" value={v.poids_piece} onChange={maj('poids_piece')} placeholder="ex. 100 pour un oignon" /></label>
      )}
      <label>Autres noms (séparés par des virgules)<input value={v.alias} onChange={maj('alias')} placeholder="ex. oignon jaune, oignon rouge" /></label>
      <label className="case"><input type="checkbox" checked={v.essentiel} onChange={maj('essentiel')} /> Essentiel récurrent (proposé à chaque liste)</label>
      <label className="case"><input type="checkbox" checked={v.perissable} onChange={maj('perissable')} /> Frais périssable (ne sera pas suivi en stock)</label>
      {erreur && <p className="erreur">{erreur}</p>}
      <button className="principal">{ingredient ? 'Enregistrer' : 'Ajouter au catalogue'}</button>
    </form>
  );
}
