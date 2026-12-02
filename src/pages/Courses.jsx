import { useCallback, useEffect, useMemo, useState } from 'react';
import ChoixStyle from '../components/ChoixStyle.jsx';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { aller } from '../routeur.js';
import { ajouterJours, depuisIso, iso, libelleCourt, libelleSemaines, lundi, nomSemaine, semaineParDefaut } from '../lib/dates.js';
import ChoixSemaine from '../components/ChoixSemaine.jsx';
import { calculerArticles, grouperParRayon } from '../lib/courses.js';
import { rapprocher } from '../lib/analyse.js';
import { pasAchat, texteAchat } from '../lib/quantites.js';

// Lundis des semaines d'une liste (les anciennes listes n'ont que semaine + nb_semaines)
export function semainesDe(liste) {
  if (liste?.semaines?.length) return [...liste.semaines].sort();
  return Array.from({ length: liste?.nb_semaines ?? 1 }, (_, n) => iso(ajouterJours(depuisIso(liste.semaine), 7 * n)));
}

// Calcule et enregistre la liste des semaines choisies (consécutives ou non)
// (garde les ajouts manuels, ce qui est déjà coché et les quantités modifiées à la main)
export async function genererListe({ foyer, ingredients, idAutres, semaines, magasinId, essentielsRetenus }) {
  const lundis = [...semaines].sort();
  const semaine = lundis[0];
  const fin = iso(ajouterJours(depuisIso(lundis.at(-1)), 6));
  const retenue = (date) => lundis.includes(iso(lundi(depuisIso(date))));
  const repasSemaine = verifier(await supabase.from('repas').select('*').eq('foyer_id', foyer.id).gte('date', semaine).lte('date', fin))
    .filter((r) => retenue(r.date));
  const avecRecettes = repasSemaine.filter((r) => r.etat === 'recette');
  const plats = avecRecettes.length
    ? verifier(await supabase.from('repas_recettes').select('*').in('repas_id', avecRecettes.map((r) => r.id)))
    : [];
  // Chaque recette d'un repas compte pour son propre nombre de personnes
  // « Cuisiné pour » compte : un gratin à table pour 2 mais cuisiné pour 6 s'achète pour 6
  const repas = plats.map((p) => ({ etat: 'recette', recette_id: p.recette_id, nb_personnes: p.portions_cuisinees ?? p.nb_personnes }));
  const ids = [...new Set(plats.map((p) => p.recette_id))];
  const recettes = new Map();
  if (ids.length) {
    const [rec, lignes] = await Promise.all([
      supabase.from('recettes').select('id, titre, portions, indivisible').in('id', ids),
      supabase.from('recette_ingredients').select('*').in('recette_id', ids),
    ]).then((x) => x.map(verifier));
    for (const r of rec) recettes.set(r.id, { ...r, ingredients: lignes.filter((l) => l.recette_id === r.id) });
  }

  const articles = calculerArticles({
    repas,
    recettes,
    ingredients: new Map(ingredients.map((i) => [i.id, i])),
    essentiels: ingredients.filter((i) => essentielsRetenus.has(i.id)),
    idAutres,
  });

  const liste = verifier(await supabase.from('listes')
    .upsert({ foyer_id: foyer.id, semaine, semaines: lundis, nb_semaines: lundis.length, magasin_id: magasinId, generee_le: new Date().toISOString() }, { onConflict: 'foyer_id,semaine' })
    .select().single());

  const anciens = verifier(await supabase.from('liste_articles').select('*').eq('liste_id', liste.id).in('source', ['menu', 'essentiel']));
  const cle = (a) => a.ingredient_id ?? a.libelle;
  const dejaCoche = new Set(anciens.filter((a) => a.coche).map(cle));
  const modifies = new Map(anciens.filter((a) => a.modifie).map((a) => [cle(a), a]));
  verifier(await supabase.from('liste_articles').delete().eq('liste_id', liste.id).in('source', ['menu', 'essentiel']));
  if (articles.length) {
    verifier(await supabase.from('liste_articles').insert(articles.map((a) => {
      const ancien = modifies.get(cle(a));
      return {
        ...a,
        ...(ancien ? { quantite_nb: ancien.quantite_nb, quantite_texte: ancien.quantite_texte, modifie: true } : {}),
        foyer_id: foyer.id,
        liste_id: liste.id,
        coche: dejaCoche.has(cle(a)),
      };
    })));
  }
  return liste;
}

export default function Courses({ semaine: semaineParam }) {
  const { foyer, ingredients, categories, magasins, magasinParDefaut, ordreMagasin, idAutres, session } = useFoyer();
  const semaine = iso(semaineParam ? lundi(depuisIso(semaineParam)) : semaineParDefaut());
  const [liste, setListe] = useState(undefined);
  const [articles, setArticles] = useState([]);
  const [preparation, setPreparation] = useState(false);
  const [ajout, setAjout] = useState('');
  const [message, setMessage] = useState(null);
  const [couverte, setCouverte] = useState(null); // liste de plusieurs semaines qui inclut cette semaine

  const charger = useCallback(async () => {
    const l = verifier(await supabase.from('listes').select('*').eq('foyer_id', foyer.id).eq('semaine', semaine).maybeSingle());
    const avant = verifier(await supabase.from('listes').select('*').eq('foyer_id', foyer.id)
      .gte('semaine', iso(ajouterJours(depuisIso(semaine), -21))).lte('semaine', iso(ajouterJours(depuisIso(semaine), -7))));
    setCouverte(avant.find((x) => semainesDe(x).includes(semaine)) ?? null);
    setListe(l);
    setArticles(l ? verifier(await supabase.from('liste_articles').select('*').eq('liste_id', l.id)) : []);
    if (!l) setPreparation(true);
  }, [foyer.id, semaine]);

  useEffect(() => {
    charger().catch((e) => setMessage({ erreur: e.message }));
  }, [charger]);

  // Synchronisation en direct avec les autres téléphones
  useEffect(() => {
    if (!liste?.id) return undefined;
    const canal = supabase.channel(`liste-${liste.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'liste_articles', filter: `liste_id=eq.${liste.id}` }, (p) => {
        setArticles((avant) => {
          if (p.eventType === 'DELETE') return avant.filter((a) => a.id !== p.old.id);
          const autres = avant.filter((a) => a.id !== p.new.id);
          return [...autres, p.new];
        });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, [liste?.id]);

  const magasinId = liste?.magasin_id ?? magasinParDefaut?.id;
  const groupes = useMemo(() => grouperParRayon(articles, categories, ordreMagasin(magasinId)), [articles, categories, ordreMagasin, magasinId]);
  const restants = articles.filter((a) => !a.coche).length;
  const produitParId = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  // Le texte est recalculé à chaque + / -, et à la génération de la liste
  const texteQuantite = (a) => a.quantite_texte;

  // + / - : un conditionnement, une pièce, ou 50 g en vrac
  async function changerQuantite(a, sens) {
    const base = a.quantite_nb != null ? a : { ...a, quantite_nb: 1, mode_achat: 'libre', unite_achat: a.unite_achat ?? '' };
    const achatActuel = { nb: Number(base.quantite_nb), unite: base.unite_achat, mode: base.mode_achat };
    const pas = pasAchat(achatActuel);
    const minimum = base.mode_achat === 'vrac' ? pas : 1;
    const nb = a.quantite_nb == null ? (sens > 0 ? 2 : 1) : Math.max(minimum, Number((achatActuel.nb + sens * pas).toFixed(2)));
    const maj = {
      quantite_nb: nb,
      mode_achat: base.mode_achat,
      unite_achat: base.unite_achat,
      quantite_texte: texteAchat({ nb, unite: base.unite_achat, mode: base.mode_achat, complement: a.complement }, produitParId.get(a.ingredient_id)),
      modifie: true,
    };
    setArticles((liste_) => liste_.map((x) => (x.id === a.id ? { ...x, ...maj } : x)));
    verifier(await supabase.from('liste_articles').update(maj).eq('id', a.id));
  }

  async function cocher(a) {
    const coche = !a.coche;
    setArticles(articles.map((x) => (x.id === a.id ? { ...x, coche } : x)));
    verifier(await supabase.from('liste_articles').update({ coche, coche_par: coche ? session.user.id : null }).eq('id', a.id));
  }

  async function retirer(a) {
    setArticles(articles.filter((x) => x.id !== a.id));
    verifier(await supabase.from('liste_articles').delete().eq('id', a.id));
  }

  async function ajouter(e) {
    e.preventDefault();
    const texte = ajout.trim();
    if (!texte || !liste) return;
    const ing = rapprocher(texte, ingredients);
    const cree = verifier(await supabase.from('liste_articles').insert({
      foyer_id: foyer.id,
      liste_id: liste.id,
      ingredient_id: ing?.id ?? null,
      categorie_id: ing?.categorie_id ?? idAutres,
      libelle: texte,
      quantite_nb: 1,
      unite_achat: '',
      mode_achat: 'libre',
      quantite_texte: '1',
      source: 'manuel',
    }).select().single());
    setArticles([...articles, cree]);
    setAjout('');
  }

  async function changerMagasin(id) {
    setListe({ ...liste, magasin_id: id });
    verifier(await supabase.from('listes').update({ magasin_id: id }).eq('id', liste.id));
  }

  async function toutDecocher() {
    setArticles(articles.map((a) => ({ ...a, coche: false })));
    verifier(await supabase.from('liste_articles').update({ coche: false, coche_par: null }).eq('liste_id', liste.id));
  }

  async function copier() {
    const texte = groupes.map((g) => `${g.nom}\n${g.items.filter((a) => !a.coche).map((a) => `- ${a.libelle}${texteQuantite(a) ? ` : ${texteQuantite(a)}` : ''}`).join('\n')}`)
      .filter((t) => t.includes('\n- ')).join('\n\n');
    await navigator.clipboard.writeText(texte);
    setMessage({ ok: 'Liste copiée : colle-la sur le site du drive ou dans un message.' });
  }

  if (liste === undefined) return <p>Chargement…</p>;

  return (
    <>
      <header className="entete">
        <h1>Courses</h1>
        <ChoixStyle />
      </header>
      {/* Pendant la préparation, les semaines se choisissent avec les boutons de la liste */}
      {!preparation && <ChoixSemaine debut={depuisIso(semaine)} page="courses" />}

      {message && <p className={message.erreur ? 'erreur' : 'info'} onClick={() => setMessage(null)}>{message.erreur ?? message.ok}</p>}

      {!liste && couverte && (
        <div className="info pile">
          <p>Cette semaine est déjà comprise dans la liste {libelleSemaines(semainesDe(couverte))}</p>
          <button type="button" onClick={() => aller(`courses?semaine=${couverte.semaine}`)}>Ouvrir cette liste</button>
        </div>
      )}
      {liste && semainesDe(liste).length > 1 && <p className="info">Liste pour {semainesDe(liste).length} semaines : {libelleSemaines(semainesDe(liste))}</p>}

      {preparation ? (
        <Preparation
          semainesActuelles={liste ? semainesDe(liste) : null}
          magasinId={magasinId}
          aDejaUneListe={Boolean(liste)}
          onAnnuler={liste ? () => setPreparation(false) : null}
          onGeneree={async (premiere) => {
            setPreparation(false);
            // La liste est rangée sous sa première semaine
            if (premiere !== semaine) aller(`courses?semaine=${premiere}`);
            else await charger();
          }}
        />
      ) : (
        <>
          <div className="ligne barre-outils">
            <select value={magasinId ?? ''} onChange={(e) => changerMagasin(e.target.value)} aria-label="Magasin">
              {magasins.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
            </select>
            <button type="button" className="grandit" onClick={() => setPreparation(true)}>↻ Mettre à jour depuis le menu</button>
          </div>
          <p className="discret">{restants} article{restants > 1 ? 's' : ''} restant{restants > 1 ? 's' : ''} sur {articles.length}</p>

          <form onSubmit={ajouter} className="ligne">
            <input className="grandit" placeholder="Ajouter un article (ex. piles)" value={ajout} onChange={(e) => setAjout(e.target.value)} />
            <button>Ajouter</button>
          </form>

          {groupes.map((g) => (
            <section key={g.id} className="rayon">
              <h3>{g.nom}</h3>
              <ul>
                {g.items.map((a) => (
                  <li key={a.id} className={a.coche ? 'coche' : ''}>
                    <button type="button" className="article" onClick={() => cocher(a)}>
                      <span className="case-a-cocher" aria-hidden="true">{a.coche ? '✓' : ''}</span>
                      <span className="grandit">
                        <span className="libelle">{a.libelle}</span>
                        {texteQuantite(a) && <span className={`quantite ${a.modifie ? 'modifiee' : ''}`}>{texteQuantite(a)}</span>}
                        {a.detail && <span className="detail">{a.detail}</span>}
                      </span>
                    </button>
                    <div className="pas-a-pas">
                      <button type="button" onClick={() => changerQuantite(a, -1)} aria-label={`Moins de ${a.libelle}`}>−</button>
                      <button type="button" onClick={() => changerQuantite(a, 1)} aria-label={`Plus de ${a.libelle}`}>＋</button>
                    </div>
                    <button type="button" className="discret retirer" onClick={() => retirer(a)} aria-label={`Retirer ${a.libelle}`}>✕</button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!articles.length && <p className="discret centre">Liste vide.</p>}

          <div className="actions">
            <button type="button" onClick={() => aller(`imprimer/${semaine}`)}>🖨️ Imprimer (A4)</button>
            <button type="button" onClick={copier}>📋 Copier pour le drive</button>
            <button type="button" className="lien" onClick={toutDecocher}>Tout décocher</button>
          </div>
        </>
      )}
    </>
  );
}

function Preparation({ semainesActuelles, magasinId, aDejaUneListe, onAnnuler, onGeneree }) {
  const { foyer, ingredients, idAutres } = useFoyer();
  // Les 4 semaines à venir ; par défaut, seule la semaine prochaine est comptée
  const proposees = [0, 1, 2, 3].map((n) => iso(ajouterJours(lundi(), 7 * n)));
  const [semaines, setSemaines] = useState(() => semainesActuelles ?? [proposees[1]]);
  const basculerSemaine = (s) => setSemaines((avant) => (avant.includes(s) ? avant.filter((x) => x !== s) : [...avant, s].sort()));
  const essentiels = ingredients.filter((i) => i.essentiel);
  const hebdo = essentiels.filter((i) => !i.essentiel_a_verifier);
  const aVerifier = essentiels.filter((i) => i.essentiel_a_verifier);
  // Les essentiels de chaque semaine sont cochés d'office, ceux « à vérifier » non
  const [retenus, setRetenus] = useState(() => new Set(hebdo.map((i) => i.id)));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(null);

  const basculer = (id) => {
    const s = new Set(retenus);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    setRetenus(s);
  };

  async function generer() {
    setEnCours(true);
    try {
      await genererListe({ foyer, ingredients, idAutres, semaines, magasinId, essentielsRetenus: retenus });
      await onGeneree([...semaines].sort()[0]);
    } catch (e) {
      setErreur(e.message);
      setEnCours(false);
    }
  }

  return (
    <section className="carte pile">
      <h2>{aDejaUneListe ? 'Mettre à jour la liste' : 'Préparer la liste'}</h2>
      <p className="discret">Les ingrédients des recettes du menu sont ajoutés automatiquement, au format vendu en magasin.
        {aDejaUneListe && ' Tes ajouts manuels, les articles déjà cochés et les quantités modifiées sont conservés.'}</p>
      <div className="pile">
        <h3>Semaines à compter dans les courses</h3>
        <div className="grille-semaines-courses">
          {proposees.map((s) => (
            <button key={s} type="button" className={semaines.includes(s) ? 'puce active' : 'puce'} aria-pressed={semaines.includes(s)} onClick={() => basculerSemaine(s)}>
              {semaines.includes(s) ? '✓ ' : ''}{nomSemaine(s)}
            </button>
          ))}
        </div>
        {semaines.filter((s) => !proposees.includes(s)).length > 0 && (
          <p className="discret">Comprend aussi : {libelleSemaines(semaines.filter((s) => !proposees.includes(s)))}</p>
        )}
        <p className="discret">{semaines.length ? `Menus ${libelleSemaines(semaines)}` : 'Choisis au moins une semaine.'}</p>
      </div>
      {hebdo.length > 0 && (
        <>
          <h3>Essentiels de la semaine : décoche ce qu'il reste à la maison</h3>
          <ul className="essentiels">
            {hebdo.map((i) => (
              <li key={i.id}>
                <label className="case">
                  <input type="checkbox" checked={retenus.has(i.id)} onChange={() => basculer(i.id)} /> {i.nom}
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {aVerifier.length > 0 && (
        <>
          <h3>À vérifier : coche ce qui manque</h3>
          <ul className="essentiels a-verifier">
            {aVerifier.map((i) => (
              <li key={i.id}>
                <label className="case">
                  <input type="checkbox" checked={retenus.has(i.id)} onChange={() => basculer(i.id)} /> {i.nom}
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {erreur && <p className="erreur">{erreur}</p>}
      <div className="ligne">
        <button type="button" className="principal" onClick={generer} disabled={enCours || !semaines.length}>{enCours ? 'Calcul…' : 'Générer la liste'}</button>
        {onAnnuler && <button type="button" className="lien" onClick={onAnnuler}>Annuler</button>}
      </div>
    </section>
  );
}
