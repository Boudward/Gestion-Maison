import { useEffect, useMemo, useState } from 'react';
import PhotoRecette, { CADRAGE_DEFAUT } from '../components/PhotoRecette.jsx';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { aller } from '../routeur.js';
import { LIBELLES_UNITES, analyserLigne, extraireUrl } from '../lib/analyse.js';
import { classerRecette, lignesIngredients } from '../recettes.js';
import { CATEGORIES } from '../lib/categories.js';
import { calculFiable, macrosRecette } from '../lib/nutrition.js';
import Etoiles from '../components/Etoiles.jsx';
import Feuille from '../components/Feuille.jsx';
import FormIngredient from '../components/FormIngredient.jsx';
import ChoixProduit from '../components/ChoixProduit.jsx';
import { aUneSaison, estDeSaison, estFormeConservee, horsSaison, libelleSaison, produitsSaisonniersDe } from '../lib/saisons.js';

export default function RecetteEdition({ id }) {
  const { foyer, ingredients, categories } = useFoyer();
  const [recette, setRecette] = useState(null);
  const [lignes, setLignes] = useState([]);
  const [nouvelleLigne, setNouvelleLigne] = useState('');
  const [etapesTexte, setEtapesTexte] = useState('');
  const [creation, setCreation] = useState(null); // index de la ligne qui attend un nouvel ingrédient
  const [choixLigne, setChoixLigne] = useState(null); // index de la ligne dont on choisit le produit
  const [image, setImage] = useState(null); // remplacement de la photo : { lien, erreur }
  const [recadrage, setRecadrage] = useState(null); // cadrage en cours de réglage
  const [etat, setEtat] = useState(null);
  const [modifie, setModifie] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase.from('recettes').select('*').eq('id', id).single(),
      supabase.from('recette_ingredients').select('*').eq('recette_id', id).order('position'),
    ]).then(([r, l]) => {
      const rec = verifier(r);
      setRecette(rec);
      setEtapesTexte((rec.etapes ?? []).join('\n\n'));
      setLignes(verifier(l));
    }).catch((e) => setEtat({ erreur: e.message }));
  }, [id]);

  if (etat?.erreur && !recette) return <p className="erreur">{etat.erreur}</p>;
  if (!recette) return <p>Chargement…</p>;

  const champ = (cle) => ({
    value: recette[cle] ?? '',
    onChange: (e) => {
      setRecette({ ...recette, [cle]: e.target.value });
      setModifie(true);
    },
  });
  const majLigne = (i, changements) => {
    setLignes(lignes.map((l, j) => (j === i ? { ...l, ...changements } : l)));
    setModifie(true);
  };
  const aRelier = lignes.filter((l) => !l.ingredient_id && !l.hors_courses).length;

  // Mois où tous les produits saisonniers de la recette sont de saison
  const produitsParId = new Map(ingredients.map((i) => [i.id, i]));
  const ids = produitsSaisonniersDe(lignes);

  // Macronutriments par portion, recalculés à chaque modification
  const lignesNum = lignes.map((l) => ({ ...l, quantite: l.quantite === '' || l.quantite == null ? null : Number(l.quantite) }));
  const macros = macrosRecette(lignesNum, produitsParId, Number(recette.portions) || 1);
  const totalMacrosKcal = macros.parPortion.proteines * 4 + macros.parPortion.glucides * 4 + macros.parPortion.lipides * 9 || 1;
  const recalculerCategories = () => classerRecette({ ...recette, portions: Number(recette.portions) || 1 }, lignesNum, ingredients);
  const basculerCategorie = (id) => {
    const actuelles = recette.categories ?? [];
    setRecette({ ...recette, categories: actuelles.includes(id) ? actuelles.filter((c) => c !== id) : [...actuelles, id] });
    setModifie(true);
  };
  const saisonniere = ids.some((i) => aUneSaison(produitsParId.get(i)));
  const moisOk = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => horsSaison(ids, produitsParId, m).length === 0);
  const moisCourant = new Date().getMonth() + 1;
  const horsMaintenant = horsSaison(ids, produitsParId, moisCourant);
  // Ligne à mettre en surbrillance : produit frais hors saison ce mois-ci
  const ligneHorsSaison = (l) => l.ingredient_id && !estFormeConservee(l.texte_original)
    && !estDeSaison(produitsParId.get(l.ingredient_id), moisCourant);

  function ajouterLigne(e) {
    e.preventDefault();
    if (!nouvelleLigne.trim()) return;
    const [l] = lignesIngredients([nouvelleLigne.trim()], ingredients);
    setLignes([...lignes, { ...l, position: lignes.length }]);
    setNouvelleLigne('');
    setModifie(true);
  }

  async function enregistrer() {
    setEtat({ enCours: true });
    try {
      verifier(await supabase.from('recettes').update({
        titre: recette.titre,
        url_source: recette.url_source || null,
        image_url: recette.image_url || null,
        portions: Number(recette.portions) || 1,
        temps_total: recette.temps_total ? Number(recette.temps_total) : null,
        etapes: etapesTexte.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean),
        note: recette.note,
        favori: recette.favori,
        indivisible: recette.indivisible,
        // Sans catégorie choisie : classement automatique
        categories: recette.categories?.length ? recette.categories : recalculerCategories(),
      }).eq('id', id));
      verifier(await supabase.from('recette_ingredients').delete().eq('recette_id', id));
      if (lignes.length) {
        verifier(await supabase.from('recette_ingredients').insert(lignes.map((l, position) => ({
          foyer_id: foyer.id,
          recette_id: id,
          ingredient_id: l.ingredient_id || null,
          hors_courses: Boolean(l.hors_courses),
          quantite: l.quantite === '' || l.quantite == null ? null : Number(l.quantite),
          unite: l.unite || null,
          texte_original: l.texte_original,
          position,
        }))));
      }
      setModifie(false);
      setEtat({ ok: 'Recette enregistrée' });
    } catch (e) {
      setEtat({ erreur: e.message });
    }
  }

  async function supprimer() {
    if (!window.confirm(`Supprimer « ${recette.titre} » ? Elle sera retirée des menus.`)) return;
    verifier(await supabase.from('recettes').delete().eq('id', id));
    aller('recettes');
  }

  async function enregistrer(champs) {
    setRecette((r) => ({ ...r, ...champs }));
    verifier(await supabase.from('recettes').update(champs).eq('id', id));
  }

  const basculer = (cle, valeur) => enregistrer({ [cle]: valeur });

  return (
    <>
      <header className="entete">
        <a href="#/recettes" className="bouton discret" aria-label="Retour aux recettes">‹</a>
        <h1 className="grandit">{recette.titre}</h1>
        <button type="button" className="discret coeur" onClick={() => basculer('favori', !recette.favori)} aria-label="Favori">
          {recette.favori ? '♥' : '♡'}
        </button>
      </header>

      <div className={recadrage ? 'cadre-photo en-recadrage' : 'cadre-photo'}>
        {recette.image_url
          ? <PhotoRecette url={recette.image_url} cadrage={recadrage ?? recette.cadrage} className="photo" chargement="eager"
              onCadrage={recadrage ? setRecadrage : undefined} />
          : <div className="photo photo-vide">Pas de photo</div>}
        {!recadrage && (
          <div className="boutons-photo">
            {recette.image_url && (
              <button type="button" className="bouton-photo" onClick={() => { setImage(null); setRecadrage({ ...CADRAGE_DEFAUT, ...(recette.cadrage ?? {}) }); }}
                aria-label="Recadrer la photo" title="Recadrer la photo">
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M18 22V8a2 2 0 0 0-2-2H2" />
                </svg>
              </button>
            )}
            <button type="button" className="bouton-photo" onClick={() => { setRecadrage(null); setImage({ lien: '' }); }}
              aria-label="Remplacer la photo" title="Remplacer la photo">⟳</button>
          </div>
        )}
      </div>
      {recadrage && (
        <div className="carte pile recadrage">
          <p className="discret">{recadrage.entier ? 'La photo est affichée en entier, sans rien couper.' : 'Fais glisser la photo pour choisir la partie visible.'}</p>
          <label className={recadrage.entier ? 'zoom inactif' : 'zoom'}>Zoom
            <input type="range" min="1" max="2.5" step="0.05" value={recadrage.zoom} disabled={recadrage.entier}
              onChange={(e) => setRecadrage({ ...recadrage, zoom: Number(e.target.value) })} />
            <span className="discret">{Math.round(recadrage.zoom * 100)} %</span>
          </label>
          <div className="ligne">
            <button type="button" className={recadrage.entier ? 'puce active' : 'puce'} onClick={() => setRecadrage({ ...recadrage, entier: !recadrage.entier })}>Photo entière</button>
            <button type="button" className="lien" onClick={() => setRecadrage({ ...CADRAGE_DEFAUT })}>Recentrer</button>
          </div>
          <div className="ligne">
            <button type="button" className="principal" onClick={async () => {
              const c = recadrage;
              const defaut = !c.entier && c.zoom === 1 && c.x === 50 && c.y === 50;
              setRecadrage(null);
              await basculer('cadrage', defaut ? null : c);
            }}>OK</button>
            <button type="button" className="lien" onClick={() => setRecadrage(null)}>Annuler</button>
          </div>
        </div>
      )}
      {image && (
        <form className="carte pile" onSubmit={async (e) => {
          e.preventDefault();
          const lien = extraireUrl(image.lien);
          if (!lien) { setImage({ ...image, erreur: "Colle l'adresse d'une image (elle commence par https://)." }); return; }
          // On vérifie que l'image s'affiche avant de l'enregistrer
          const ok = await new Promise((fin) => { const img = new Image(); img.onload = () => fin(true); img.onerror = () => fin(false); img.src = lien; });
          if (!ok) { setImage({ ...image, erreur: "Cette adresse ne mène pas à une image. Sur la page de l'image : appui long (ou clic droit) › Copier l'adresse de l'image." }); return; }
          await enregistrer({ image_url: lien, cadrage: null });
          setImage(null);
        }}>
          <label>Nouvelle photo
            <input autoFocus placeholder="Colle le lien de l'image" value={image.lien} onChange={(e) => setImage({ lien: e.target.value })} />
          </label>
          <p className="discret">Sur un site ou dans une recherche d'images : appui long sur l'image (ou clic droit) › « Copier l'adresse de l'image ».</p>
          {image.erreur && <p className="erreur">{image.erreur}</p>}
          <div className="ligne">
            <button className="principal">Remplacer</button>
            <button type="button" className="lien" onClick={() => setImage(null)}>Annuler</button>
            {recette.image_url && <button type="button" className="lien danger" onClick={async () => { await enregistrer({ image_url: null, cadrage: null }); setImage(null); }}>Retirer la photo</button>}
          </div>
        </form>
      )}
      <div className="ligne">
        <Etoiles note={recette.note} onChange={(n) => basculer('note', n)} taille="1.6rem" />
        {recette.nb_realisations > 0 && <span className="discret">Faite {recette.nb_realisations}× · dernière fois le {new Date(recette.derniere_realisation).toLocaleDateString('fr-FR')}</span>}
      </div>

      {saisonniere && (
        <p className={horsMaintenant.length ? 'saison hors' : 'saison'}>
          🌿 De saison : {moisOk.length ? libelleSaison(moisOk) : 'jamais tous ensemble'}
          {horsMaintenant.length > 0 && <> · hors saison ce mois-ci : {horsMaintenant.join(', ')}</>}
        </p>
      )}

      <section className="pile">
        <div className="ligne categories-recette">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" className={(recette.categories ?? []).includes(c.id) ? 'puce active' : 'puce'} onClick={() => basculerCategorie(c.id)}>
              {c.icone} {c.libelle}
            </button>
          ))}
        </div>
        <button type="button" className="lien" onClick={() => { setRecette({ ...recette, categories: recalculerCategories() }); setModifie(true); }}>
          ↻ Recalculer les catégories automatiquement
        </button>
      </section>

      <section className="carte pile">
        <label>Titre<input {...champ('titre')} /></label>
        <div className="ligne">
          <label className="grandit">Pour (personnes)<input type="number" min="1" {...champ('portions')} /></label>
          <label className="grandit">Temps total (min)<input type="number" min="0" {...champ('temps_total')} /></label>
        </div>
        <label className="case">
          <input type="checkbox" checked={Boolean(recette.indivisible)}
            onChange={(e) => { setRecette({ ...recette, indivisible: e.target.checked }); setModifie(true); }} />
          Se cuisine en entier (quiche, gâteau…) : la liste de courses compte toujours une recette complète
        </label>
        <label>Adresse d'origine<input type="url" {...champ('url_source')} /></label>
        {recette.url_source && <a href={recette.url_source} target="_blank" rel="noreferrer">Ouvrir la recette d'origine ↗</a>}
      </section>

      <section className="carte pile">
        <h2>Ingrédients <span className="discret">pour {recette.portions} personnes</span></h2>
        {aRelier > 0 && <p className="info">{aRelier} ingrédient{aRelier > 1 ? 's' : ''} à relier à un produit du catalogue pour bien tomber dans le bon rayon.</p>}
        <ul className="lignes-ingredients">
          {lignes.map((l, i) => (
            <li key={i} className={`${l.ingredient_id || l.hors_courses ? '' : 'a-relier'} ${ligneHorsSaison(l) ? 'ligne-hors-saison' : ''}`}>
              <p className="discret">
                {l.texte_original}
                {ligneHorsSaison(l) && <span className="saison hors"> · hors saison ({libelleSaison(produitsParId.get(l.ingredient_id).saison)})</span>}
              </p>
              <div className="ligne">
                <input className="qte" type="number" min="0" step="any" aria-label="Quantité" value={l.quantite ?? ''} onChange={(e) => majLigne(i, { quantite: e.target.value })} />
                <select className="unite" aria-label="Unité" value={l.unite ?? ''} onChange={(e) => majLigne(i, { unite: e.target.value || null })}>
                  <option value="">pièce(s)</option>
                  {Object.entries(LIBELLES_UNITES).map(([code, lib]) => <option key={code} value={code}>{lib}</option>)}
                </select>
                <button type="button" className={`grandit bouton-produit ${l.ingredient_id || l.hors_courses ? '' : 'vide'}`} onClick={() => setChoixLigne(i)}>
                  <span>{l.hors_courses ? '🚫 Pas dans les courses' : produitsParId.get(l.ingredient_id)?.nom ?? '— à relier —'}</span>
                  <span aria-hidden="true">›</span>
                </button>
                <button type="button" className="discret" aria-label="Retirer" onClick={() => { setLignes(lignes.filter((_, j) => j !== i)); setModifie(true); }}>✕</button>
              </div>
            </li>
          ))}
        </ul>
        <form onSubmit={ajouterLigne} className="ligne">
          <input className="grandit" placeholder="ex. 200 g de farine" value={nouvelleLigne} onChange={(e) => setNouvelleLigne(e.target.value)} />
          <button>Ajouter</button>
        </form>
      </section>

      <section className="carte pile">
        <h2>Valeurs nutritionnelles <span className="discret">par portion</span></h2>
        {macros.prisEnCompte === 0 ? (
          <p className="discret">Relie les ingrédients à des produits du catalogue pour obtenir le calcul.</p>
        ) : (
          <>
            <div className="tuiles-nutrition">
              <div className="tuile kcal"><strong>{macros.parPortion.kcal}</strong><span>kcal</span></div>
              <div className="tuile proteines"><strong>{macros.parPortion.proteines} g</strong><span>protéines</span></div>
              <div className="tuile glucides"><strong>{macros.parPortion.glucides} g</strong><span>glucides</span></div>
              <div className="tuile lipides"><strong>{macros.parPortion.lipides} g</strong><span>lipides</span></div>
            </div>
            <div className="barre-macros" aria-label="Répartition des calories">
              <span className="proteines" style={{ flex: macros.parPortion.proteines * 4 / totalMacrosKcal }} />
              <span className="glucides" style={{ flex: macros.parPortion.glucides * 4 / totalMacrosKcal }} />
              <span className="lipides" style={{ flex: macros.parPortion.lipides * 9 / totalMacrosKcal }} />
            </div>
            <p className="discret">
              Calcul indicatif à partir de valeurs moyennes, sur {macros.prisEnCompte} ingrédient{macros.prisEnCompte > 1 ? 's' : ''} sur {macros.aCompter}.
              {!calculFiable(macros) && ' Trop d\'ingrédients manquent pour que le chiffre soit fiable.'}
            </p>
            {macros.manquants.length > 0 && (
              <p className="discret">Non comptés : {macros.manquants.join(' · ')}. Relie-les à un produit, ou complète ses valeurs dans le catalogue.</p>
            )}
          </>
        )}
      </section>

      <section className="carte pile">
        <h2>Étapes</h2>
        <textarea rows={8} value={etapesTexte} onChange={(e) => { setEtapesTexte(e.target.value); setModifie(true); }}
          placeholder="Une étape par paragraphe (laisser une ligne vide entre deux étapes)" />
      </section>

      <div className="actions collant">
        <button type="button" className="principal" onClick={enregistrer} disabled={etat?.enCours}>
          {modifie ? 'Enregistrer les modifications' : 'Enregistré'}
        </button>
        {etat?.ok && !modifie && <span className="info">{etat.ok}</span>}
        {etat?.erreur && <span className="erreur">{etat.erreur}</span>}
      </div>
      <button type="button" className="lien danger" onClick={supprimer}>Supprimer cette recette</button>

      {choixLigne !== null && (
        <Feuille titre={`Produit pour « ${lignes[choixLigne]?.texte_original ?? ''} »`} onFermer={() => setChoixLigne(null)}>
          <ChoixProduit
            nom={analyserLigne(lignes[choixLigne]?.texte_original).nom}
            actuel={lignes[choixLigne]?.ingredient_id}
            onChoisir={(p) => { majLigne(choixLigne, { ingredient_id: p.id, hors_courses: false }); setChoixLigne(null); }}
            onCreer={() => { setCreation(choixLigne); setChoixLigne(null); }}
            onHorsCourses={() => { majLigne(choixLigne, { ingredient_id: null, hors_courses: true }); setChoixLigne(null); }}
          />
        </Feuille>
      )}

      {creation !== null && (
        <Feuille titre="Nouveau produit" onFermer={() => setCreation(null)}>
          <FormIngredient
            nomInitial={analyserLigne(lignes[creation]?.texte_original).nom}
            onTermine={(ing) => { majLigne(creation, { ingredient_id: ing.id }); setCreation(null); }}
          />
        </Feuille>
      )}
    </>
  );
}
