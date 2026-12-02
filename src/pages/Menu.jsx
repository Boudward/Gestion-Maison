import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ChoixStyle from '../components/ChoixStyle.jsx';
import PhotoRecette from '../components/PhotoRecette.jsx';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { aller } from '../routeur.js';
import { ajouterJours, depuisIso, estWeekend, iso, joursDeLaSemaine, libelleCourt, lundi, nomJour, semaineParDefaut } from '../lib/dates.js';
import ChoixSemaine from '../components/ChoixSemaine.jsx';
import Feuille from '../components/Feuille.jsx';
import Etoiles from '../components/Etoiles.jsx';
import ImportJow from '../components/ImportJow.jsx';
import { aUneSaison, horsSaison, produitsSaisonniersDe } from '../lib/saisons.js';
import { facteurRecette } from '../lib/courses.js';
import { categorie } from '../lib/categories.js';

const CRENEAUX = ['midi', 'soir'];
const ETATS = {
  vide: { libelle: 'À planifier', icone: '＋' },
  recette: { libelle: 'Recettes', icone: '🍽️' },
  restes: { libelle: 'Restes', icone: '♻️' },
  saute: { libelle: 'Absent / livraison', icone: '🚪' },
  absent: { libelle: 'Absents', icone: '—' },
};
// Rôle d'une recette dans un repas, dans l'ordre du repas
export const ROLES = [
  { id: 'entree', libelle: 'Entrée' },
  { id: 'plat', libelle: 'Plat' },
  { id: 'enfants', libelle: 'Enfants' },
  { id: 'dessert', libelle: 'Dessert' },
];
const rangRole = (r) => ROLES.findIndex((x) => x.id === r);
const libelleRole = (r) => ROLES.find((x) => x.id === r)?.libelle ?? r;

export default function Menu({ semaine }) {
  const { foyer, ingredients } = useFoyer();
  const debut = semaine ? lundi(depuisIso(semaine)) : semaineParDefaut();
  const debutIso = iso(debut);
  const jours = useMemo(() => joursDeLaSemaine(debut), [debutIso]); // eslint-disable-line react-hooks/exhaustive-deps

  const [repas, setRepas] = useState([]);
  const [plats, setPlats] = useState([]); // recettes des repas de la semaine (table repas_recettes)
  const [recettes, setRecettes] = useState([]);
  const [compositions, setCompositions] = useState(new Map()); // recette -> produits
  const [ouvert, setOuvert] = useState(null); // { date, creneau }
  const [erreur, setErreur] = useState(null);
  const [info, setInfo] = useState(null);

  const charger = useCallback(async () => {
    const [r, rec, compo] = await Promise.all([
      supabase.from('repas').select('*').eq('foyer_id', foyer.id)
        .gte('date', debutIso).lte('date', iso(ajouterJours(debut, 6))),
      supabase.from('recettes').select('id, titre, image_url, cadrage, portions, indivisible, categories, note, favori, nb_realisations, derniere_realisation')
        .eq('foyer_id', foyer.id),
      supabase.from('recette_ingredients').select('recette_id, ingredient_id, texte_original').eq('foyer_id', foyer.id).not('ingredient_id', 'is', null),
    ]).then((x) => x.map(verifier));
    // Plats de la semaine, plus ceux d'où viennent des restes
    const ids = [...new Set(r.map((x) => x.id))];
    const p = ids.length ? verifier(await supabase.from('repas_recettes').select('*').in('repas_id', ids)) : [];
    setRepas(r);
    setPlats(p);
    setRecettes(rec);
    const m = new Map();
    // Les lignes en conserve, surgelées… ne comptent pas pour la saison
    for (const l of compo) m.set(l.recette_id, [...(m.get(l.recette_id) ?? []), ...produitsSaisonniersDe([l])]);
    setCompositions(m);
  }, [foyer.id, debutIso]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    charger().catch((e) => setErreur(e.message));
  }, [charger]);

  const recetteParId = useMemo(() => new Map(recettes.map((r) => [r.id, r])), [recettes]);
  const produitsParId = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const saisonDe = useCallback((recetteId, mois) => {
    const ids = compositions.get(recetteId) ?? [];
    return { hors: horsSaison(ids, produitsParId, mois), saisonniere: ids.some((id) => aUneSaison(produitsParId.get(id))) };
  }, [compositions, produitsParId]);

  const platsDe = (repasId) => plats
    .filter((p) => p.repas_id === repasId)
    .sort((a, b) => rangRole(a.role) - rangRole(b.role) || a.position - b.position);

  const etatParDefaut = (date, nom) => (nom === 'midi' && !estWeekend(date) && foyer.midis_semaine_absents ? 'absent' : 'vide');

  // Créneau tel qu'affiché : la ligne enregistrée (avec ses recettes), sinon la valeur par défaut
  function creneau(date, nom) {
    const d = iso(date);
    const ligne = repas.find((r) => r.date === d && r.creneau === nom);
    if (ligne) {
      const sesPlats = platsDe(ligne.id);
      return { ...ligne, plats: sesPlats, etat: ligne.etat === 'recette' && !sesPlats.length ? 'vide' : ligne.etat };
    }
    return { date: d, creneau: nom, etat: etatParDefaut(date, nom), nb_personnes: foyer.nb_personnes_defaut, plats: [] };
  }

  // ---------- Déplacer un repas par cliquer-glisser (souris) ou appui long puis glisser (tactile)
  const deplacable = (s) => ['recette', 'restes', 'saute'].includes(s.etat);
  const [glisse, setGlisse] = useState(null); // { source, plat?, x, y, cible } ; plat = une seule brique déplacée
  const geste = useRef(null);
  const ignorerClic = useRef(false);

  async function deplacer(src, dst) {
    if (src.date === dst.date && src.creneau === dst.creneau) return;
    const contenu = (s) => ({ etat: s.etat, nb_personnes: s.nb_personnes, restes_de: s.restes_de ?? null, cuisine: s.cuisine ?? false });
    const cle = (s) => ({ foyer_id: foyer.id, date: s.date, creneau: s.creneau });
    const cibleOccupee = deplacable(dst); // occupée : on échange les deux repas
    const ligneDst = verifier(await supabase.from('repas').upsert({ ...cle(dst), ...contenu(src) }, { onConflict: 'foyer_id,date,creneau' }).select().single());
    const ligneSrc = verifier(await supabase.from('repas').upsert({
      ...cle(src),
      ...(cibleOccupee ? contenu(dst) : { etat: etatParDefaut(depuisIso(src.date), src.creneau), nb_personnes: foyer.nb_personnes_defaut, restes_de: null, cuisine: false }),
    }, { onConflict: 'foyer_id,date,creneau' }).select().single());
    if (src.plats.length) verifier(await supabase.from('repas_recettes').update({ repas_id: ligneDst.id }).in('id', src.plats.map((p) => p.id)));
    if (cibleOccupee && dst.plats.length) verifier(await supabase.from('repas_recettes').update({ repas_id: ligneSrc.id }).in('id', dst.plats.map((p) => p.id)));
  }

  // Déplace une seule recette (brique) vers un autre repas, où elle s'ajoute aux recettes déjà prévues
  async function deplacerPlat(plat, src, dst) {
    if (src.date === dst.date && src.creneau === dst.creneau) return;
    const cible = dst.etat === 'recette' && dst.id ? dst : await enregistrerRepas(dst, { etat: 'recette', cuisine: false });
    verifier(await supabase.from('repas_recettes').update({ repas_id: cible.id, position: dst.plats.length }).eq('id', plat.id));
    if (src.plats.length === 1) verifier(await supabase.from('repas').update({ etat: 'vide', cuisine: false }).eq('id', src.id));
  }

  function cibleSous(x, y) {
    const el = document.elementFromPoint(x, y)?.closest('[data-date]');
    return el ? { date: el.dataset.date, creneau: el.dataset.creneau } : null;
  }

  function demarrerGlisse(g, x, y) {
    g.actif = true;
    navigator.vibrate?.(30);
    setGlisse({ source: g.slot, plat: g.plat, reste: g.reste, x, y, cible: null });
  }

  function debutGeste(e, slot, plat = null, reste = null) {
    if ((!plat && !reste && !deplacable(slot)) || e.button > 0 || e.target.closest('.croix')) return;
    if (plat) e.stopPropagation(); // la brique part seule, pas tout le repas
    const g = { slot, plat, reste, x0: e.clientX, y0: e.clientY, souris: e.pointerType === 'mouse', actif: false };
    if (!g.souris) g.minuteur = setTimeout(() => demarrerGlisse(g, g.x0, g.y0), 400);
    geste.current = g;
  }

  useEffect(() => {
    const bouger = (e) => {
      const g = geste.current;
      if (!g) return;
      const distance = Math.hypot(e.clientX - g.x0, e.clientY - g.y0);
      if (!g.actif) {
        if (g.souris && distance > 6) demarrerGlisse(g, e.clientX, e.clientY);
        else if (!g.souris && distance > 10) { clearTimeout(g.minuteur); geste.current = null; } // c'est un défilement
        return;
      }
      setGlisse((avant) => avant && { ...avant, x: e.clientX, y: e.clientY, cible: cibleSous(e.clientX, e.clientY) });
      // Défilement automatique près des bords de l'écran
      if (e.clientY < 70) window.scrollBy(0, -12);
      else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 12);
    };
    const finir = async (e) => {
      const g = geste.current;
      geste.current = null;
      if (!g) return;
      clearTimeout(g.minuteur);
      if (!g.actif) return;
      ignorerClic.current = true;
      setTimeout(() => { ignorerClic.current = false; }, 50);
      setGlisse(null);
      const cible = e.type === 'pointerup' ? cibleSous(e.clientX, e.clientY) : null;
      if (cible) {
        try {
          const dst = creneau(depuisIso(cible.date), cible.creneau);
          if (g.reste) await placerReste(g.reste, dst);
          else if (g.plat) await deplacerPlat(g.plat, g.slot, dst);
          else await deplacer(g.slot, dst);
          await charger();
        } catch (err) {
          setErreur(err.message);
        }
      }
    };
    // Empêche la page de défiler pendant qu'on glisse un repas au doigt
    const bloquerDefilement = (e) => { if (geste.current?.actif) e.preventDefault(); };
    window.addEventListener('pointermove', bouger);
    window.addEventListener('pointerup', finir);
    window.addEventListener('pointercancel', finir);
    document.addEventListener('touchmove', bloquerDefilement, { passive: false });
    return () => {
      window.removeEventListener('pointermove', bouger);
      window.removeEventListener('pointerup', finir);
      window.removeEventListener('pointercancel', finir);
      document.removeEventListener('touchmove', bloquerDefilement);
    };
  });

  // ---------- Restes : une recette est mangée par « nb_personnes » et cuisinée pour « portions_cuisinees »
  const cuisinees = (p) => p.portions_cuisinees ?? p.nb_personnes;
  const rang = (date, nom) => `${date}-${nom === 'midi' ? 0 : 1}`;
  // Portions de restes déjà placées sur d'autres repas (sauf un créneau donné)
  const restesPlaces = (platId, sauf = null) => repas
    .filter((r) => r.etat === 'restes' && r.restes_de === platId && !(sauf && r.date === sauf.date && r.creneau === sauf.creneau))
    .reduce((n, r) => n + r.nb_personnes, 0);
  const restesDisponibles = (p) => cuisinees(p) - p.nb_personnes - restesPlaces(p.id);

  // Si les restes prévus dépassent ce qui est cuisiné, on cuisine davantage
  async function assurerPortions(platId, restesVoulus) {
    const p = plats.find((x) => x.id === platId);
    if (!p) return;
    const besoin = p.nb_personnes + restesVoulus;
    if (cuisinees(p) < besoin) verifier(await supabase.from('repas_recettes').update({ portions_cuisinees: besoin }).eq('id', platId));
  }

  // Glisser une brique « restes à placer » sur un repas libre
  async function placerReste(plat, dst) {
    const source = repas.find((r) => r.id === plat.repas_id);
    if (deplacable(dst)) throw new Error('Ce repas est déjà prévu : dépose les restes sur une case libre.');
    if (source && rang(dst.date, dst.creneau) <= rang(source.date, source.creneau)) {
      throw new Error('Les restes se placent après le repas où le plat est cuisiné.');
    }
    const nb = Math.max(1, Math.min(restesDisponibles(plat), plat.nb_personnes));
    await enregistrerRepas(dst, { etat: 'restes', restes_de: plat.id, nb_personnes: nb });
  }

  // Enregistre l'état du créneau (et répercute les restes sur la recette d'origine)
  async function enregistrerRepas(slot, changements) {
    const ligne = {
      foyer_id: foyer.id,
      date: slot.date,
      creneau: slot.creneau,
      etat: slot.etat,
      nb_personnes: slot.nb_personnes,
      restes_de: slot.restes_de ?? null,
      cuisine: slot.cuisine ?? false,
      ...changements,
    };
    if (ligne.etat !== 'restes') ligne.restes_de = null;

    if (ligne.restes_de) await assurerPortions(ligne.restes_de, restesPlaces(ligne.restes_de, slot) + ligne.nb_personnes);

    const enregistre = verifier(await supabase.from('repas').upsert(ligne, { onConflict: 'foyer_id,date,creneau' }).select().single());
    // Un créneau qui n'est plus « recettes » perd ses recettes
    if (ligne.etat !== 'recette' && slot.plats?.length) {
      verifier(await supabase.from('repas_recettes').delete().eq('repas_id', enregistre.id));
    }
    return enregistre;
  }

  async function ajouterPlat(slot, recetteId, role) {
    const r = slot.etat === 'recette' && slot.id
      ? slot
      : await enregistrerRepas(slot, { etat: 'recette', cuisine: false });
    verifier(await supabase.from('repas_recettes').insert({
      foyer_id: foyer.id,
      repas_id: r.id,
      recette_id: recetteId,
      role,
      nb_personnes: slot.nb_personnes,
      position: slot.plats.length,
    }));
  }

  async function modifierPlat(plat, changements) {
    verifier(await supabase.from('repas_recettes').update(changements).eq('id', plat.id));
  }

  async function retirerPlat(slot, plat) {
    verifier(await supabase.from('repas_recettes').delete().eq('id', plat.id));
    if (slot.plats.length === 1) verifier(await supabase.from('repas').update({ etat: 'vide', cuisine: false }).eq('id', slot.id));
  }

  async function dupliquerSemainePrecedente() {
    const avant = verifier(await supabase.from('repas').select('*').eq('foyer_id', foyer.id)
      .gte('date', iso(ajouterJours(debut, -7))).lte('date', iso(ajouterJours(debut, -1))));
    if (!avant.length) {
      setErreur('La semaine précédente est vide.');
      return;
    }
    const platsAvant = verifier(await supabase.from('repas_recettes').select('*').in('repas_id', avant.map((r) => r.id)));
    // Les restes ne sont pas recopiés : ils dépendent d'un repas précis
    for (const r of avant.filter((x) => x.etat !== 'restes')) {
      const copie = verifier(await supabase.from('repas').upsert({
        foyer_id: foyer.id,
        date: iso(ajouterJours(depuisIso(r.date), 7)),
        creneau: r.creneau,
        etat: r.etat,
        nb_personnes: foyer.nb_personnes_defaut,
      }, { onConflict: 'foyer_id,date,creneau' }).select().single());
      const sesPlats = platsAvant.filter((p) => p.repas_id === r.id);
      if (sesPlats.length) {
        verifier(await supabase.from('repas_recettes').insert(sesPlats.map((p) => ({
          foyer_id: foyer.id, repas_id: copie.id, recette_id: p.recette_id, role: p.role, nb_personnes: p.nb_personnes, portions_cuisinees: p.portions_cuisinees, position: p.position,
        }))));
      }
    }
    await charger();
  }

  // Exécute une action puis recharge, en affichant l'erreur éventuelle
  const agir = (action) => async (...args) => {
    try {
      await action(...args);
      await charger();
    } catch (e) {
      setErreur(e.message);
    }
  };

  const slotOuvert = ouvert ? creneau(depuisIso(ouvert.date), ouvert.creneau) : null;
  const nbPlanifies = repas.filter((r) => r.etat === 'recette' && platsDe(r.id).length).length;
  const platParId = new Map(plats.map((p) => [p.id, p]));

  return (
    <>
      <header className="entete">
        <h1>Menu</h1>
        <ChoixStyle />
      </header>
      <ChoixSemaine debut={debut} page="menu" />
      <div className="legende">
        {ROLES.map((r) => <span key={r.id} className={`brique role-${r.id}`}>{r.libelle}</span>)}
      </div>

      {plats.some((p) => restesDisponibles(p) > 0) && (
        <section className="restes-a-placer">
          <h3>♻️ Restes à placer</h3>
          <div className="ligne">
            {plats.filter((p) => restesDisponibles(p) > 0).map((p) => (
              <span key={p.id} className={`brique reste ${glisse?.reste?.id === p.id ? 'en-deplacement' : ''}`} onPointerDown={(e) => debutGeste(e, null, null, p)}>
                <span className="brique-titre">{recetteParId.get(p.recette_id)?.titre}</span>
                <span className="brique-nb">{restesDisponibles(p)} portion{restesDisponibles(p) > 1 ? 's' : ''}</span>
              </span>
            ))}
          </div>
          <p className="discret">Fais glisser une brique sur un repas libre pour y manger les restes.</p>
        </section>
      )}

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
              const source = s.etat === 'restes' ? platParId.get(s.restes_de) : null;
              const horsSaisonRepas = s.plats.some((p) => saisonDe(p.recette_id, jour.getMonth() + 1).hors.length > 0);
              return (
                <div
                  key={nom}
                  role="button"
                  tabIndex={0}
                  data-date={s.date}
                  data-creneau={nom}
                  className={`creneau etat-${s.etat} ${deplacable(s) ? 'deplacable' : ''} ${glisse?.cible?.date === s.date && glisse?.cible?.creneau === nom ? 'cible' : ''} ${!glisse?.plat && !glisse?.reste && glisse?.source?.date === s.date && glisse?.source.creneau === nom ? 'en-deplacement' : ''}`}
                  onPointerDown={(e) => debutGeste(e, s)}
                  onClick={() => { if (!ignorerClic.current) setOuvert({ date: s.date, creneau: nom }); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') setOuvert({ date: s.date, creneau: nom }); }}
                >
                  <span className="creneau-nom">{nom}</span>
                  <span className="creneau-contenu">
                    {s.etat === 'recette' && s.plats.map((p) => (
                      <span
                        key={p.id}
                        className={`brique role-${p.role} ${glisse?.plat?.id === p.id ? 'en-deplacement' : ''}`}
                        onPointerDown={(e) => debutGeste(e, s, p)}
                      >
                        <span className="brique-haut">
                          <Personnes nb={p.nb_personnes} role={libelleRole(p.role)} />
                          {cuisinees(p) > p.nb_personnes && <span className="brique-cuisine" title={`Cuisiné pour ${cuisinees(p)}`}>🍳{cuisinees(p)}</span>}
                        </span>
                        <span className="brique-titre">{recetteParId.get(p.recette_id)?.titre}</span>
                        <button type="button" className="croix" aria-label={`Retirer ${recetteParId.get(p.recette_id)?.titre ?? 'la recette'}`}
                          onClick={(e) => { e.stopPropagation(); agir(retirerPlat)(s, p); }}>✕</button>
                      </span>
                    ))}
                    {s.etat === 'restes' && (
                      <span className="ligne-plat">
                        Restes{source ? ` : ${recetteParId.get(source.recette_id)?.titre ?? ''}` : ''}
                        <button type="button" className="croix" aria-label="Retirer les restes"
                          onClick={(e) => { e.stopPropagation(); agir(enregistrerRepas)(s, { etat: 'vide' }); }}>✕</button>
                      </span>
                    )}
                    {s.etat !== 'recette' && s.etat !== 'restes' && ETATS[s.etat].libelle}
                  </span>
                  {horsSaisonRepas && <span className="pastille hors">hors saison</span>}
                  {s.etat === 'restes' && <span className="pastille">{s.nb_personnes} p.</span>}
                  {s.cuisine && <span className="pastille ok">✓</span>}
                </div>
              );
            })}
          </section>
        ))}
      </div>

      <p className="discret centre astuce">
        Fais glisser une brique vers un autre repas pour la déplacer, ou le fond de la case pour déplacer tout le repas
        (au doigt : appui long puis glisser).
      </p>

      {glisse && (
        <div className={`fantome ${glisse.plat ? `brique role-${glisse.plat.role}` : ''} ${glisse.reste ? 'brique reste' : ''}`} style={{ left: glisse.x + 14, top: glisse.y + 14 }}>
          {glisse.reste
            ? `♻️ ${recetteParId.get(glisse.reste.recette_id)?.titre}`
            : glisse.plat
            ? recetteParId.get(glisse.plat.recette_id)?.titre
            : glisse.source.plats.length
              ? glisse.source.plats.map((p) => recetteParId.get(p.recette_id)?.titre).join(' + ')
              : ETATS[glisse.source.etat].libelle}
        </div>
      )}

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
          sourcesRestes={repas
            .filter((r) => r.etat === 'recette' && `${r.date}-${r.creneau === 'midi' ? 0 : 1}` < `${slotOuvert.date}-${slotOuvert.creneau === 'midi' ? 0 : 1}`)
            .flatMap((r) => platsDe(r.id).map((p) => ({ ...p, date: r.date, creneau: r.creneau, disponibles: restesDisponibles(p) })))}
          infoRestes={(p) => ({ cuisinees: cuisinees(p), places: restesPlaces(p.id), disponibles: restesDisponibles(p) })}
          saisonDe={saisonDe}
          onEtat={agir((changements) => enregistrerRepas(slotOuvert, changements))}
          onAjouterPlat={agir((recetteId, role) => ajouterPlat(slotOuvert, recetteId, role))}
          onModifierPlat={agir(modifierPlat)}
          onRetirerPlat={agir((plat) => retirerPlat(slotOuvert, plat))}
          onCuisine={agir(async () => verifier(await supabase.rpc('marquer_cuisine', { repas_id: slotOuvert.id })))}
          onNoter={agir(async (recetteId, note) => verifier(await supabase.from('recettes').update({ note }).eq('id', recetteId)))}
          onFermer={() => setOuvert(null)}
          onInfo={setInfo}
        />
      )}
    </>
  );
}

function EditionCreneau({
  slot, recettes, recetteParId, sourcesRestes, infoRestes, saisonDe,
  onEtat, onAjouterPlat, onModifierPlat, onRetirerPlat, onCuisine, onNoter, onFermer, onInfo,
}) {
  const [vue, setVue] = useState(slot.etat === 'vide' ? 'ajouter' : 'resume');
  const [role, setRole] = useState(slot.plats.some((p) => p.role === 'plat') ? 'dessert' : 'plat');
  const [recherche, setRecherche] = useState('');
  const date = depuisIso(slot.date);
  const titre = `${nomJour(date)} ${libelleCourt(date)} · ${slot.creneau}`;
  const mois = date.getMonth() + 1;

  // Recettes de saison d'abord, puis favoris, puis les mieux notées
  const liste = recettes
    .filter((r) => r.titre.toLowerCase().includes(recherche.toLowerCase())
      || (r.categories ?? []).some((c) => categorie(c)?.libelle.toLowerCase().includes(recherche.toLowerCase())))
    .map((r) => ({ ...r, ...saisonDe(r.id, mois) }))
    .sort((a, b) => Number(a.hors.length > 0) - Number(b.hors.length > 0) || Number(b.favori) - Number(a.favori)
      || (b.note ?? 0) - (a.note ?? 0) || a.titre.localeCompare(b.titre, 'fr'));

  async function ajouter(recetteId) {
    await onAjouterPlat(recetteId, role);
    setRecherche('');
    setVue('resume');
  }

  async function etat(changements) {
    await onEtat(changements);
    onFermer();
  }

  const source = slot.etat === 'restes' ? sourcesRestes.find((p) => p.id === slot.restes_de) : null;

  return (
    <Feuille titre={titre} onFermer={onFermer} large>
      {vue === 'resume' && (
        <div className="pile">
          {slot.etat === 'recette' && (
            <>
              <ul className="plats">
                {slot.plats.map((p) => {
                  const rec = recetteParId.get(p.recette_id);
                  return (
                    <li key={p.id} className={`carte pile plat-carte role-${p.role}`}>
                      <div className="ligne">
                        <select className="role-select" value={p.role} onChange={(e) => onModifierPlat(p, { role: e.target.value })} aria-label="Rôle dans le repas">
                          {ROLES.map((r) => <option key={r.id} value={r.id}>{r.libelle}</option>)}
                        </select>
                        <a className="grandit" href={`#/recette/${p.recette_id}`}>{rec?.titre}</a>
                        <button type="button" className="discret retirer croix-rouge" onClick={() => onRetirerPlat(p)} aria-label={`Retirer ${rec?.titre}`} title="Retirer cette recette du repas">✕</button>
                      </div>
                      <div className="ligne compteurs-plat">
                        <span className="discret">À table</span>
                        <Compteur valeur={p.nb_personnes} onChange={(n) => onModifierPlat(p, {
                          nb_personnes: n,
                          ...(p.portions_cuisinees != null && n > p.portions_cuisinees ? { portions_cuisinees: n } : {}),
                        })} />
                      </div>
                      {infoRestes(p).cuisinees > p.nb_personnes ? (
                        <>
                          <div className="ligne compteurs-plat">
                            <span className="discret">Cuisiné pour</span>
                            <Compteur valeur={infoRestes(p).cuisinees} unite="portion"
                              onChange={(n) => onModifierPlat(p, { portions_cuisinees: Math.max(n, p.nb_personnes + infoRestes(p).places) })} />
                          </div>
                          <p className="info-restes">
                            ♻️ {infoRestes(p).cuisinees - p.nb_personnes} portion{infoRestes(p).cuisinees - p.nb_personnes > 1 ? 's' : ''} de restes
                            {infoRestes(p).places > 0 && ` · ${infoRestes(p).places} placée${infoRestes(p).places > 1 ? 's' : ''}`}
                            {infoRestes(p).disponibles > 0 && ` · ${infoRestes(p).disponibles} à placer : glisse-les depuis « Restes à placer »`}
                          </p>
                        </>
                      ) : (
                        <button type="button" className="lien" onClick={() => onModifierPlat(p, { portions_cuisinees: p.nb_personnes * 2 })}>
                          ♻️ Cuisiner plus pour avoir des restes
                        </button>
                      )}
                      {rec?.indivisible && (
                        <p className="discret">
                          Se cuisine en entier : {facteurRecette(p.nb_personnes, rec)} recette{facteurRecette(p.nb_personnes, rec) > 1 ? 's' : ''} complète{facteurRecette(p.nb_personnes, rec) > 1 ? 's' : ''} (prévue{facteurRecette(p.nb_personnes, rec) > 1 ? 's' : ''} pour {rec.portions}) dans la liste de courses.
                        </p>
                      )}
                      {slot.cuisine && rec && <Etoiles note={rec.note} onChange={(n) => onNoter(rec.id, n)} taille="1.5rem" />}
                    </li>
                  );
                })}
              </ul>
              <button type="button" onClick={() => setVue('ajouter')}>＋ Ajouter une recette (entrée, dessert, enfants…)</button>
              {slot.cuisine
                ? <span className="pastille ok">Cuisiné ✓ · note les recettes ci-dessus</span>
                : <button type="button" onClick={() => onCuisine()}>Marquer cuisiné</button>}
            </>
          )}
          {slot.etat === 'restes' && (
            <>
              <p className="gros">♻️ Restes {source ? `: ${recetteParId.get(source.recette_id)?.titre ?? ''}` : ''}</p>
              <Compteur valeur={slot.nb_personnes} onChange={(n) => onEtat({ nb_personnes: n })} />
            </>
          )}
          {(slot.etat === 'saute' || slot.etat === 'absent') && <p className="gros">{ETATS[slot.etat].icone} {ETATS[slot.etat].libelle}</p>}
          <div className="ligne choix-rapides">
            {slot.etat !== 'recette' && <button type="button" onClick={() => setVue('ajouter')}>🍽️ Recettes</button>}
            <button type="button" onClick={() => setVue('restes')} disabled={!sourcesRestes.length}>♻️ Restes</button>
            <button type="button" onClick={() => etat({ etat: 'saute' })}>🚪 Absent / livraison</button>
          </div>
          <button type="button" className="principal bouton-ok" onClick={onFermer}>OK</button>
        </div>
      )}

      {vue === 'ajouter' && (
        <div className="pile">
          {slot.etat === 'vide' && (
            <div className="ligne choix-rapides">
              <button type="button" onClick={() => setVue('restes')} disabled={!sourcesRestes.length}>♻️ Restes</button>
              <button type="button" onClick={() => etat({ etat: 'saute' })}>🚪 Absent / livraison</button>
            </div>
          )}
          <div className="pile">
            <h3>Ajouter</h3>
            <div className="ligne filtres">
              {ROLES.map((r) => (
                <button key={r.id} type="button" className={role === r.id ? 'puce active' : 'puce'} onClick={() => setRole(r.id)}>{r.libelle}</button>
              ))}
            </div>
          </div>
          <ImportJow onImportee={async (recette, nbARelier) => {
            await ajouter(recette.id);
            onInfo({ recette, nbARelier });
          }} />
          <h3>Ou dans nos recettes</h3>
          <input type="search" placeholder="Chercher une recette ou une catégorie (soupe, végétarien…)" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
          <ul className="liste-choix">
            {liste.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => ajouter(r.id)}>
                  {r.image_url ? <PhotoRecette url={r.image_url} cadrage={r.cadrage} className="vignette" /> : <span className="vignette" />}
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
          {slot.etat !== 'vide' && <button type="button" className="lien" onClick={() => setVue('resume')}>Retour</button>}
        </div>
      )}

      {vue === 'restes' && (
        <div className="pile">
          <p className="discret">Choisis la recette dont tu manges les restes. S'il n'en reste pas assez, elle sera cuisinée pour davantage de portions.</p>
          <ul className="liste-choix">
            {sourcesRestes.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => etat({ etat: 'restes', restes_de: p.id })}>
                  <span className="grandit">{recetteParId.get(p.recette_id)?.titre}</span>
                  <span className="discret">
                    {nomJour(depuisIso(p.date))} {p.creneau}
                    {p.disponibles > 0 && ` · ${p.disponibles} portion${p.disponibles > 1 ? 's' : ''} restante${p.disponibles > 1 ? 's' : ''}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="lien" onClick={() => setVue(slot.etat === 'vide' ? 'ajouter' : 'resume')}>Retour</button>
        </div>
      )}
    </Feuille>
  );
}

// Une petite silhouette par personne à table (au-delà de 8 : silhouette + nombre)
const SILHOUETTE = (
  <svg viewBox="0 0 10 12" aria-hidden="true">
    <circle cx="5" cy="3" r="2.6" />
    <path d="M0.4 12c0-3.1 2.1-5.2 4.6-5.2S9.6 8.9 9.6 12z" />
  </svg>
);

function Personnes({ nb, role }) {
  const libelle = `${role} · ${nb} personne${nb > 1 ? 's' : ''}`;
  return (
    <span className="personnes" role="img" aria-label={libelle} title={libelle}>
      {nb <= 8 ? Array.from({ length: nb }, (_, i) => <span key={i}>{SILHOUETTE}</span>) : <>{SILHOUETTE}<span className="nb">×{nb}</span></>}
    </span>
  );
}

function Compteur({ valeur, onChange, unite = 'personne' }) {
  return (
    <div className="compteur">
      <button type="button" onClick={() => onChange(Math.max(1, valeur - 1))} aria-label="Une personne de moins">−</button>
      <span>{valeur} {unite}{valeur > 1 ? 's' : ''}</span>
      <button type="button" onClick={() => onChange(valeur + 1)} aria-label="Une personne de plus">＋</button>
    </div>
  );
}
