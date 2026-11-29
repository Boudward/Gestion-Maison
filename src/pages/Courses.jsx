import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { aller } from '../routeur.js';
import { ajouterJours, depuisIso, iso, lundi, semaineParDefaut } from '../lib/dates.js';
import ChoixSemaine from '../components/ChoixSemaine.jsx';
import { calculerArticles, grouperParRayon } from '../lib/courses.js';
import { rapprocher } from '../lib/analyse.js';

// Calcule et enregistre la liste d'une semaine (garde les ajouts manuels et ce qui est déjà coché)
export async function genererListe({ foyer, ingredients, idAutres, semaine, magasinId, essentielsRetenus }) {
  const fin = iso(ajouterJours(depuisIso(semaine), 6));
  const repasSemaine = verifier(await supabase.from('repas').select('*').eq('foyer_id', foyer.id).gte('date', semaine).lte('date', fin));
  const avecRecettes = repasSemaine.filter((r) => r.etat === 'recette');
  const plats = avecRecettes.length
    ? verifier(await supabase.from('repas_recettes').select('*').in('repas_id', avecRecettes.map((r) => r.id)))
    : [];
  // Chaque recette d'un repas compte pour son propre nombre de personnes
  const repas = plats.map((p) => ({ etat: 'recette', recette_id: p.recette_id, nb_personnes: p.nb_personnes }));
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
    .upsert({ foyer_id: foyer.id, semaine, magasin_id: magasinId, generee_le: new Date().toISOString() }, { onConflict: 'foyer_id,semaine' })
    .select().single());

  const anciens = verifier(await supabase.from('liste_articles').select('*').eq('liste_id', liste.id).in('source', ['menu', 'essentiel']));
  const dejaCoche = new Set(anciens.filter((a) => a.coche).map((a) => a.ingredient_id ?? a.libelle));
  verifier(await supabase.from('liste_articles').delete().eq('liste_id', liste.id).in('source', ['menu', 'essentiel']));
  if (articles.length) {
    verifier(await supabase.from('liste_articles').insert(articles.map((a) => ({
      ...a,
      foyer_id: foyer.id,
      liste_id: liste.id,
      coche: dejaCoche.has(a.ingredient_id ?? a.libelle),
    }))));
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

  const charger = useCallback(async () => {
    const l = verifier(await supabase.from('listes').select('*').eq('foyer_id', foyer.id).eq('semaine', semaine).maybeSingle());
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
    const texte = groupes.map((g) => `${g.nom}\n${g.items.filter((a) => !a.coche).map((a) => `- ${a.libelle}${a.quantite_texte ? ` : ${a.quantite_texte}` : ''}`).join('\n')}`)
      .filter((t) => t.includes('\n- ')).join('\n\n');
    await navigator.clipboard.writeText(texte);
    setMessage({ ok: 'Liste copiée : colle-la sur le site du drive ou dans un message.' });
  }

  if (liste === undefined) return <p>Chargement…</p>;

  return (
    <>
      <header className="entete">
        <h1>Courses</h1>
      </header>
      <ChoixSemaine debut={depuisIso(semaine)} page="courses" />

      {message && <p className={message.erreur ? 'erreur' : 'info'} onClick={() => setMessage(null)}>{message.erreur ?? message.ok}</p>}

      {preparation ? (
        <Preparation
          semaine={semaine}
          magasinId={magasinId}
          aDejaUneListe={Boolean(liste)}
          onAnnuler={liste ? () => setPreparation(false) : null}
          onGeneree={async () => {
            setPreparation(false);
            await charger();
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
                        {a.detail && <span className="detail">{a.detail}</span>}
                      </span>
                      {a.quantite_texte && <span className="quantite">{a.quantite_texte}</span>}
                    </button>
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

function Preparation({ semaine, magasinId, aDejaUneListe, onAnnuler, onGeneree }) {
  const { foyer, ingredients, idAutres } = useFoyer();
  const essentiels = ingredients.filter((i) => i.essentiel);
  const [retenus, setRetenus] = useState(() => new Set(essentiels.map((i) => i.id)));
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
      await genererListe({ foyer, ingredients, idAutres, semaine, magasinId, essentielsRetenus: retenus });
      await onGeneree();
    } catch (e) {
      setErreur(e.message);
      setEnCours(false);
    }
  }

  return (
    <section className="carte pile">
      <h2>{aDejaUneListe ? 'Mettre à jour la liste' : 'Préparer la liste'}</h2>
      <p className="discret">Les ingrédients des recettes du menu sont ajoutés automatiquement, au format vendu en magasin.
        {aDejaUneListe && ' Tes ajouts manuels et les articles déjà cochés sont conservés.'}</p>
      {essentiels.length > 0 && (
        <>
          <h3>Essentiels : décoche ce qu'il reste à la maison</h3>
          <ul className="essentiels">
            {essentiels.map((i) => (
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
        <button type="button" className="principal" onClick={generer} disabled={enCours}>{enCours ? 'Calcul…' : 'Générer la liste'}</button>
        {onAnnuler && <button type="button" className="lien" onClick={onAnnuler}>Annuler</button>}
      </div>
    </section>
  );
}
