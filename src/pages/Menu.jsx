import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { aller } from '../routeur.js';
import { ajouterJours, depuisIso, estWeekend, iso, joursDeLaSemaine, libelleCourt, lundi, nomJour, semaineParDefaut } from '../lib/dates.js';
import ChoixSemaine from '../components/ChoixSemaine.jsx';
import Feuille from '../components/Feuille.jsx';
import Etoiles from '../components/Etoiles.jsx';
import ImportJow from '../components/ImportJow.jsx';
import { aUneSaison, horsSaison } from '../lib/saisons.js';

const CRENEAUX = ['midi', 'soir'];
const ETATS = {
  vide: { libelle: 'À planifier', icone: '＋' },
  recette: { libelle: 'Recette', icone: '🍽️' },
  restes: { libelle: 'Restes', icone: '♻️' },
  saute: { libelle: 'Pas à la maison', icone: '🚪' },
  absent: { libelle: 'Absents', icone: '—' },
};

export default function Menu({ semaine }) {
  const { foyer, ingredients } = useFoyer();
  const debut = semaine ? lundi(depuisIso(semaine)) : semaineParDefaut();
  const debutIso = iso(debut);
  const jours = useMemo(() => joursDeLaSemaine(debut), [debutIso]); // eslint-disable-line react-hooks/exhaustive-deps

  const [repas, setRepas] = useState([]);
  const [recettes, setRecettes] = useState([]);
  const [compositions, setCompositions] = useState(new Map()); // recette -> produits
  const [ouvert, setOuvert] = useState(null); // { date, creneau }
  const [erreur, setErreur] = useState(null);
  const [info, setInfo] = useState(null);

  const charger = useCallback(async () => {
    const [r, rec, compo] = await Promise.all([
      supabase.from('repas').select('*').eq('foyer_id', foyer.id)
        .gte('date', debutIso).lte('date', iso(ajouterJours(debut, 6))),
      supabase.from('recettes').select('id, titre, image_url, portions, note, favori, nb_realisations, derniere_realisation')
        .eq('foyer_id', foyer.id),
      supabase.from('recette_ingredients').select('recette_id, ingredient_id').eq('foyer_id', foyer.id).not('ingredient_id', 'is', null),
    ]).then((x) => x.map(verifier));
    setRepas(r);
    setRecettes(rec);
    const m = new Map();
    for (const l of compo) m.set(l.recette_id, [...(m.get(l.recette_id) ?? []), l.ingredient_id]);
    setCompositions(m);
  }, [foyer.id, debutIso]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    charger().catch((e) => setErreur(e.message));
  }, [charger]);

  const recetteParId = useMemo(() => new Map(recettes.map((r) => [r.id, r])), [recettes]);
  const produitsParId = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  // Saisonnalité d'une recette pour un mois : produits hors saison, et si elle contient des produits de saison
  const saisonDe = useCallback((recetteId, mois) => {
    const ids = compositions.get(recetteId) ?? [];
    return {
      hors: horsSaison(ids, produitsParId, mois),
      saisonniere: ids.some((id) => aUneSaison(produitsParId.get(id))),
    };
  }, [compositions, produitsParId]);

  // Créneau tel qu'affiché : la ligne enregistrée, sinon la valeur par défaut
  function creneau(date, nom) {
    const d = iso(date);
    const ligne = repas.find((r) => r.date === d && r.creneau === nom);
    if (ligne) return ligne;
    const absentParDefaut = nom === 'midi' && !estWeekend(date) && foyer.midis_semaine_absents;
    return { date: d, creneau: nom, etat: absentParDefaut ? 'absent' : 'vide', nb_personnes: foyer.nb_personnes_defaut };
  }

  async function enregistrer(slot, changements) {
    const ligne = {
      foyer_id: foyer.id,
      date: slot.date,
      creneau: slot.creneau,
      etat: slot.etat,
      recette_id: slot.recette_id ?? null,
      nb_personnes: slot.nb_personnes,
      repas_source_id: slot.repas_source_id ?? null,
      cuisine: slot.cuisine ?? false,
      ...changements,
    };
    if (ligne.etat !== 'recette' && ligne.etat !== 'restes') ligne.recette_id = null;
    if (ligne.etat !== 'restes') ligne.repas_source_id = null;

    // Restes : le repas d'origine est cuisiné pour plus de personnes
    const ancienneSource = slot.etat === 'restes' ? slot.repas_source_id : null;
    const nouvelleSource = ligne.etat === 'restes' ? ligne.repas_source_id : null;
    if (ancienneSource && ancienneSource !== nouvelleSource) await ajusterSource(ancienneSource, -slot.nb_personnes);
    if (nouvelleSource && nouvelleSource !== ancienneSource) await ajusterSource(nouvelleSource, ligne.nb_personnes);
    if (nouvelleSource && nouvelleSource === ancienneSource && ligne.nb_personnes !== slot.nb_personnes) {
      await ajusterSource(nouvelleSource, ligne.nb_personnes - slot.nb_personnes);
    }

    verifier(await supabase.from('repas').upsert(ligne, { onConflict: 'foyer_id,date,creneau' }));
    await charger();
  }

  async function ajusterSource(id, delta) {
    const source = repas.find((r) => r.id === id);
    if (!source) return;
    const nb = Math.max(1, source.nb_personnes + delta);
    verifier(await supabase.from('repas').update({ nb_personnes: nb }).eq('id', id));
  }

  async function dupliquerSemainePrecedente() {
    const avant = verifier(await supabase.from('repas').select('*').eq('foyer_id', foyer.id)
      .gte('date', iso(ajouterJours(debut, -7))).lte('date', iso(ajouterJours(debut, -1))));
    if (!avant.length) {
      setErreur('La semaine précédente est vide.');
      return;
    }
    // Les restes ne sont pas recopiés : ils dépendent d'un repas précis
    const copies = avant.filter((r) => r.etat !== 'restes').map((r) => ({
      foyer_id: foyer.id,
      date: iso(ajouterJours(depuisIso(r.date), 7)),
      creneau: r.creneau,
      etat: r.etat,
      recette_id: r.recette_id,
      nb_personnes: r.etat === 'recette' ? foyer.nb_personnes_defaut : r.nb_personnes,
    }));
    verifier(await supabase.from('repas').upsert(copies, { onConflict: 'foyer_id,date,creneau' }));
    await charger();
  }

  const slotOuvert = ouvert ? creneau(depuisIso(ouvert.date), ouvert.creneau) : null;
  const nbPlanifies = repas.filter((r) => r.etat === 'recette' && r.recette_id).length;

  return (
    <>
      <header className="entete">
        <h1>Menu</h1>
      </header>
      <ChoixSemaine debut={debut} page="menu" />

      {erreur && <p className="erreur" onClick={() => setErreur(null)}>{erreur}</p>}
      {info && (
        <p className="info" onClick={() => setInfo(null)}>
          « {info.recette.titre} » ajoutée au menu.
          {info.nbARelier > 0 && <> {info.nbARelier} ingrédient{info.nbARelier > 1 ? 's' : ''} à relier à un produit du catalogue : <a href={`#/recette/${info.recette.id}`}>vérifier la recette</a>.</>}
        </p>
      )}

      <div className="grille-semaine">
        {jours.map((jour) => (
          <section key={iso(jour)} className={`jour ${iso(jour) === iso(new Date()) ? 'aujourdhui' : ''}`}>
            <h3>{nomJour(jour)} <span className="discret">{libelleCourt(jour)}</span></h3>
            {CRENEAUX.map((nom) => {
              const s = creneau(jour, nom);
              const rec = s.recette_id ? recetteParId.get(s.recette_id) : null;
              return (
                <button key={nom} type="button" className={`creneau etat-${s.etat}`} onClick={() => setOuvert({ date: s.date, creneau: nom })}>
                  <span className="creneau-nom">{nom}</span>
                  <span className="creneau-contenu">
                    {s.etat === 'recette' && rec ? rec.titre : s.etat === 'restes' ? `Restes${rec ? ` : ${rec.titre}` : ''}` : ETATS[s.etat].libelle}
                  </span>
                  {s.etat === 'recette' && rec && saisonDe(rec.id, jour.getMonth() + 1).hors.length > 0 && <span className="pastille hors">hors saison</span>}
                  {(s.etat === 'recette' || s.etat === 'restes') && <span className="pastille">{s.nb_personnes} p.</span>}
                  {s.cuisine && <span className="pastille ok">✓</span>}
                </button>
              );
            })}
          </section>
        ))}
      </div>

      <div className="actions">
        <button type="button" className="principal" onClick={() => aller(`courses?semaine=${debutIso}`)} disabled={!nbPlanifies}>
          🛒 Faire la liste de courses ({nbPlanifies} repas)
        </button>
        {!repas.length && <button type="button" onClick={dupliquerSemainePrecedente}>Reprendre la semaine précédente</button>}
      </div>

      {slotOuvert && (
        <EditionCreneau
          slot={slotOuvert}
          recettes={recettes}
          recetteParId={recetteParId}
          repasSemaine={repas}
          saisonDe={saisonDe}
          onEnregistrer={async (changements) => {
            try {
              await enregistrer(slotOuvert, changements);
            } catch (e) {
              setErreur(e.message);
            }
          }}
          onCuisine={async (note) => {
            try {
              if (!slotOuvert.cuisine) verifier(await supabase.rpc('marquer_cuisine', { repas_id: slotOuvert.id }));
              if (note !== undefined && slotOuvert.recette_id) {
                verifier(await supabase.from('recettes').update({ note }).eq('id', slotOuvert.recette_id));
              }
              await charger();
            } catch (e) {
              setErreur(e.message);
            }
          }}
          onFermer={() => setOuvert(null)}
          onInfo={setInfo}
        />
      )}
    </>
  );
}

function EditionCreneau({ slot, recettes, recetteParId, repasSemaine, saisonDe, onEnregistrer, onCuisine, onFermer, onInfo }) {
  const [vue, setVue] = useState(slot.etat === 'vide' ? 'choisir' : 'resume');
  const [recherche, setRecherche] = useState('');
  const rec = slot.recette_id ? recetteParId.get(slot.recette_id) : null;
  const date = depuisIso(slot.date);
  const titre = `${nomJour(date)} ${libelleCourt(date)} · ${slot.creneau}`;

  const mois = date.getMonth() + 1;
  // Recettes de saison d'abord, puis favoris, puis les mieux notées
  const liste = recettes
    .filter((r) => r.titre.toLowerCase().includes(recherche.toLowerCase()))
    .map((r) => ({ ...r, ...saisonDe(r.id, mois) }))
    .sort((a, b) => Number(a.hors.length > 0) - Number(b.hors.length > 0) || Number(b.favori) - Number(a.favori)
      || (b.note ?? 0) - (a.note ?? 0) || a.titre.localeCompare(b.titre, 'fr'));

  // Repas cuisinés plus tôt dans la semaine, qui peuvent donner des restes
  const rang = (r) => `${r.date}-${r.creneau === 'midi' ? 0 : 1}`;
  const sources = repasSemaine.filter((r) => r.etat === 'recette' && r.recette_id && rang(r) < rang(slot));

  async function choisir(changements) {
    await onEnregistrer(changements);
    onFermer();
  }

  return (
    <Feuille titre={titre} onFermer={onFermer}>
      {vue === 'resume' && (
        <div className="pile">
          {(slot.etat === 'recette' || slot.etat === 'restes') && (
            <>
              <p className="gros">{slot.etat === 'restes' ? '♻️ Restes' : '🍽️'} {rec?.titre ?? ''}</p>
              <Compteur valeur={slot.nb_personnes} onChange={(n) => onEnregistrer({ nb_personnes: n })} />
              {slot.etat === 'recette' && rec && (
                <div className="ligne">
                  <a className="bouton" href={`#/recette/${rec.id}`}>Voir la recette</a>
                  {slot.cuisine
                    ? <span className="pastille ok">Cuisiné ✓</span>
                    : <button type="button" onClick={() => onCuisine()}>Marquer cuisiné</button>}
                </div>
              )}
              {slot.etat === 'recette' && rec && slot.cuisine && (
                <label className="pile">Ta note
                  <Etoiles note={rec.note} onChange={(n) => onCuisine(n)} taille="1.8rem" />
                </label>
              )}
            </>
          )}
          {(slot.etat === 'saute' || slot.etat === 'absent') && <p className="gros">{ETATS[slot.etat].icone} {ETATS[slot.etat].libelle}</p>}
          <button type="button" onClick={() => setVue('choisir')}>Changer</button>
        </div>
      )}

      {vue === 'choisir' && (
        <div className="pile">
          <div className="ligne choix-rapides">
            <button type="button" onClick={() => setVue('restes')} disabled={!sources.length}>♻️ Restes</button>
            <button type="button" onClick={() => choisir({ etat: 'saute' })}>🚪 Pas à la maison</button>
            <button type="button" onClick={() => choisir({ etat: 'absent' })}>— Absents</button>
            {slot.etat !== 'vide' && <button type="button" onClick={() => choisir({ etat: 'vide' })}>Vider</button>}
          </div>
          <ImportJow onImportee={async (recette, nbARelier) => {
            await choisir({ etat: 'recette', recette_id: recette.id, cuisine: false });
            onInfo({ recette, nbARelier });
          }} />
          <h3>Ou dans nos recettes</h3>
          <input type="search" placeholder="Chercher une recette…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
          <ul className="liste-choix">
            {liste.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => choisir({ etat: 'recette', recette_id: r.id, cuisine: false })}>
                  {r.image_url ? <img src={r.image_url} alt="" /> : <span className="vignette" />}
                  <span className="grandit">
                    {r.favori ? '♥ ' : ''}{r.titre}
                    {(r.hors.length > 0 || r.saisonniere) && (
                      <span className={r.hors.length ? 'saison hors' : 'saison'} style={{ display: 'block' }}>
                        {r.hors.length ? `Hors saison : ${r.hors.join(', ')}` : '🌿 De saison'}
                      </span>
                    )}
                  </span>
                  <Etoiles note={r.note} taille="0.8rem" />
                </button>
              </li>
            ))}
          </ul>
          {!recettes.length && <p className="discret">Aucune recette pour l'instant.</p>}
          <a className="bouton" href="#/recettes">＋ Importer ou créer une recette</a>
        </div>
      )}

      {vue === 'restes' && (
        <div className="pile">
          <p className="discret">Choisis le repas dont tu manges les restes : il sera cuisiné pour {slot.nb_personnes} personnes de plus.</p>
          <ul className="liste-choix">
            {sources.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => choisir({ etat: 'restes', repas_source_id: s.id, recette_id: s.recette_id })}>
                  <span className="grandit">{recetteParId.get(s.recette_id)?.titre}</span>
                  <span className="discret">{nomJour(depuisIso(s.date))} {s.creneau}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="lien" onClick={() => setVue('choisir')}>Retour</button>
        </div>
      )}
    </Feuille>
  );
}

function Compteur({ valeur, onChange }) {
  return (
    <div className="compteur">
      <button type="button" onClick={() => onChange(Math.max(1, valeur - 1))} aria-label="Une personne de moins">−</button>
      <span>{valeur} personne{valeur > 1 ? 's' : ''}</span>
      <button type="button" onClick={() => onChange(valeur + 1)} aria-label="Une personne de plus">＋</button>
    </div>
  );
}
