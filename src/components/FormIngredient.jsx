// Création ou modification d'un produit du catalogue (pré-remplissage possible depuis le lien d'une enseigne)
import { useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { lireProduitEnLigne } from '../recettes.js';
import { ficheProduit } from '../lib/produits.js';
import { MOIS_COURTS, libelleSaison } from '../lib/saisons.js';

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
    essentiel_a_verifier: ingredient?.essentiel_a_verifier ?? false,
    perissable: ingredient?.perissable ?? false,
    saison: ingredient?.saison ?? [],
    kcal_100: ingredient?.kcal_100 ?? '',
    proteines_100: ingredient?.proteines_100 ?? '',
    glucides_100: ingredient?.glucides_100 ?? '',
    lipides_100: ingredient?.lipides_100 ?? '',
  }));
  const [erreur, setErreur] = useState(null);
  const [lien, setLien] = useState('');
  const [lecture, setLecture] = useState({});
  const maj = (cle) => (e) => setV({ ...v, [cle]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function remplirDepuisLien(e) {
    e.preventDefault();
    setLecture({ enCours: true });
    try {
      const { produit, erreur: err } = await lireProduitEnLigne(lien);
      if (err) {
        setLecture({ erreur: err });
        return;
      }
      const fiche = ficheProduit(produit, categories);
      setV((avant) => ({
        ...avant,
        nom: fiche.nom || avant.nom,
        unite_base: fiche.unite_base,
        format_qte: fiche.format_qte,
        format_libelle: fiche.format_libelle,
        categorie_id: fiche.categorie_id ?? avant.categorie_id,
      }));
      setLecture({ ok: `Fiche remplie depuis « ${produit.nom} ». Vérifie et ajuste avant d'enregistrer.` });
    } catch (err) {
      setLecture({ erreur: err.message });
    }
  }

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
      essentiel_a_verifier: v.essentiel && v.essentiel_a_verifier,
      perissable: v.perissable,
      saison: v.saison.length && v.saison.length < 12 ? [...v.saison].sort((a, b) => a - b) : null,
      ...Object.fromEntries(['kcal_100', 'proteines_100', 'glucides_100', 'lipides_100']
        .map((k) => [k, v[k] === '' || v[k] == null ? null : Number(v[k])])),
    };
    try {
      const res = ingredient
        ? verifier(await supabase.from('ingredients').update(ligne).eq('id', ingredient.id).select().single())
        : verifier(await supabase.from('ingredients').insert(ligne).select().single());
      await recharger();
      onTermine?.(res);
    } catch (err) {
      setErreur(err.message.includes('duplicate') ? 'Ce produit existe déjà dans le catalogue.' : err.message);
    }
  }

  const unite = { g: 'g', ml: 'ml', piece: 'pièces' }[v.unite_base];

  return (
    <div className="pile">
    <form onSubmit={remplirDepuisLien} className="import-jow pile">
      <label>Remplir depuis le site d'une enseigne
        <input placeholder="Colle le lien de la page du produit" value={lien} onChange={(e) => setLien(e.target.value)} />
      </label>
      <button disabled={lecture.enCours || !lien.trim()}>{lecture.enCours ? 'Lecture…' : '🔗 Remplir la fiche'}</button>
      {lecture.erreur && <p className="erreur">{lecture.erreur}</p>}
      {lecture.ok && <p className="info">{lecture.ok}</p>}
    </form>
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
      <fieldset className="pile">
        <legend>Saison : {libelleSaison(v.saison)}</legend>
        <div className="mois-saison">
          {MOIS_COURTS.map((m, i) => (
            <button key={m} type="button" className={v.saison.includes(i + 1) ? 'puce active' : 'puce'}
              onClick={() => setV({ ...v, saison: v.saison.includes(i + 1) ? v.saison.filter((x) => x !== i + 1) : [...v.saison, i + 1] })}>
              {m}
            </button>
          ))}
        </div>
        <p className="discret">Aucun mois sélectionné = disponible toute l'année.</p>
      </fieldset>
      <fieldset className="pile">
        <legend>Valeurs nutritionnelles pour 100 {v.unite_base === 'ml' ? 'ml' : 'g'} (pour le calcul des recettes)</legend>
        <div className="grille-nutrition">
          <label>Calories (kcal)<input type="number" min="0" step="any" value={v.kcal_100} onChange={maj('kcal_100')} /></label>
          <label>Protéines (g)<input type="number" min="0" step="any" value={v.proteines_100} onChange={maj('proteines_100')} /></label>
          <label>Glucides (g)<input type="number" min="0" step="any" value={v.glucides_100} onChange={maj('glucides_100')} /></label>
          <label>Lipides (g)<input type="number" min="0" step="any" value={v.lipides_100} onChange={maj('lipides_100')} /></label>
        </div>
        {v.unite_base === 'piece' && !v.poids_piece && <p className="discret">Renseigne aussi le poids d'une pièce pour que le calcul fonctionne.</p>}
      </fieldset>
      <label>Autres noms (séparés par des virgules)<input value={v.alias} onChange={maj('alias')} placeholder="ex. oignon jaune, oignon rouge" /></label>
      <label>Essentiel récurrent
        <select value={!v.essentiel ? 'non' : v.essentiel_a_verifier ? 'verifier' : 'hebdo'}
          onChange={(e) => setV({ ...v, essentiel: e.target.value !== 'non', essentiel_a_verifier: e.target.value === 'verifier' })}>
          <option value="non">Non</option>
          <option value="hebdo">Oui, chaque semaine (coché d'office dans la liste)</option>
          <option value="verifier">Oui, à vérifier (proposé décoché : sel, épices…)</option>
        </select>
      </label>
      <label className="case"><input type="checkbox" checked={v.perissable} onChange={maj('perissable')} /> Frais périssable (ne sera pas suivi en stock)</label>
      {erreur && <p className="erreur">{erreur}</p>}
      <button className="principal">{ingredient ? 'Enregistrer' : 'Ajouter au catalogue'}</button>
    </form>
    </div>
  );
}
