import { useEffect, useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import Feuille from '../components/Feuille.jsx';
import FormIngredient from '../components/FormIngredient.jsx';
import { aUneSaison, estDeSaison, libelleSaison } from '../lib/saisons.js';

/* global __APP_VERSION__ */

// Nombre d'ingrédients de recettes non reliés à un produit
function useNbARelier(foyerId) {
  const [nb, setNb] = useState(null);
  useEffect(() => {
    supabase.from('recette_ingredients').select('id').eq('foyer_id', foyerId).is('ingredient_id', null).eq('hors_courses', false)
      .then((r) => setNb(verifier(r).length));
  }, [foyerId]);
  return nb;
}

export default function Reglages() {
  const { foyer, membres, recharger } = useFoyer();
  const nbARelier = useNbARelier(foyer.id);
  const [v, setV] = useState({ nom: foyer.nom, nb: foyer.nb_personnes_defaut, midis: foyer.midis_semaine_absents });
  const [ok, setOk] = useState(null);

  async function enregistrer(e) {
    e.preventDefault();
    verifier(await supabase.from('foyers').update({
      nom: v.nom,
      nb_personnes_defaut: Number(v.nb) || 4,
      midis_semaine_absents: v.midis,
    }).eq('id', foyer.id));
    await recharger();
    setOk('Réglages enregistrés');
  }

  return (
    <>
      <header className="entete"><h1>Réglages</h1></header>

      <a href="#/a-relier" className="carte lien-carte">
        <span className="grandit">
          <strong>🔗 Produits à relier</strong>
          <span className="discret" style={{ display: 'block' }}>Ingrédients de recettes qui ne sont reliés à aucun produit du catalogue</span>
        </span>
        {nbARelier > 0 && <span className="pastille hors">{nbARelier}</span>}
        <span aria-hidden="true">›</span>
      </a>

      <form onSubmit={enregistrer} className="carte pile">
        <h2>Foyer</h2>
        <label>Nom<input value={v.nom} onChange={(e) => setV({ ...v, nom: e.target.value })} /></label>
        <label>Personnes à table par défaut<input type="number" min="1" max="20" value={v.nb} onChange={(e) => setV({ ...v, nb: e.target.value })} /></label>
        <label className="case"><input type="checkbox" checked={v.midis} onChange={(e) => setV({ ...v, midis: e.target.checked })} /> Absents les midis du lundi au vendredi</label>
        <button className="principal">Enregistrer</button>
        {ok && <p className="info">{ok}</p>}
        <p>Code d'invitation : <strong className="code">{foyer.code_invitation}</strong></p>
        <p className="discret">L'autre personne crée son compte, puis choisit « Rejoindre un foyer » avec ce code.</p>
        <p>Membres : {membres.map((m) => m.prenom || 'sans prénom').join(', ')}</p>
      </form>

      <OrdreRayons />
      <Catalogue />

      <section className="carte pile">
        <h2>Compte</h2>
        <button type="button" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
        <p className="discret">Version {__APP_VERSION__}</p>
      </section>
    </>
  );
}

function OrdreRayons() {
  const { foyer, categories, magasins, ordres, recharger, magasinParDefaut } = useFoyer();
  const [magasinId, setMagasinId] = useState(magasinParDefaut?.id);
  const [liste, setListe] = useState([]);
  const [nouveauRayon, setNouveauRayon] = useState('');
  const [nouveauMagasin, setNouveauMagasin] = useState('');

  useEffect(() => {
    const rang = new Map(ordres.filter((o) => o.magasin_id === magasinId).map((o) => [o.categorie_id, o.ordre]));
    setListe(categories.filter((c) => rang.has(c.id)).sort((a, b) => rang.get(a.id) - rang.get(b.id)));
  }, [categories, ordres, magasinId]);

  // Rayons qui n'existent pas dans ce magasin (retirés avec la croix)
  const absents = categories.filter((c) => !liste.some((l) => l.id === c.id));

  async function retirer(c) {
    setListe(liste.filter((l) => l.id !== c.id));
    verifier(await supabase.from('magasin_categories').delete().eq('magasin_id', magasinId).eq('categorie_id', c.id));
    await recharger();
  }

  async function sauver(nouvelle) {
    setListe(nouvelle);
    verifier(await supabase.from('magasin_categories').upsert(
      nouvelle.map((c, i) => ({ foyer_id: foyer.id, magasin_id: magasinId, categorie_id: c.id, ordre: i + 1 })),
      { onConflict: 'magasin_id,categorie_id' },
    ));
    await recharger();
  }

  function deplacer(i, sens) {
    const j = i + sens;
    if (j < 0 || j >= liste.length) return;
    const n = [...liste];
    [n[i], n[j]] = [n[j], n[i]];
    sauver(n);
  }

  async function ajouterRayon(e) {
    e.preventDefault();
    if (!nouveauRayon.trim()) return;
    const c = verifier(await supabase.from('categories').insert({ foyer_id: foyer.id, nom: nouveauRayon.trim() }).select().single());
    setNouveauRayon('');
    await sauver([...liste, c]);
  }

  async function ajouterMagasin(e) {
    e.preventDefault();
    if (!nouveauMagasin.trim()) return;
    const m = verifier(await supabase.from('magasins').insert({ foyer_id: foyer.id, nom: nouveauMagasin.trim() }).select().single());
    verifier(await supabase.from('magasin_categories').insert(
      [...liste, ...absents].map((c, i) => ({ foyer_id: foyer.id, magasin_id: m.id, categorie_id: c.id, ordre: i + 1 })),
    ));
    setNouveauMagasin('');
    await recharger();
    setMagasinId(m.id);
  }

  async function parDefaut() {
    verifier(await supabase.from('magasins').update({ par_defaut: false }).eq('foyer_id', foyer.id));
    verifier(await supabase.from('magasins').update({ par_defaut: true }).eq('id', magasinId));
    await recharger();
  }

  return (
    <section className="carte pile">
      <h2>Ordre des rayons</h2>
      <p className="discret">Range les rayons dans l'ordre où tu les parcours : la liste de courses suivra cet ordre. La croix retire un rayon qui n'existe pas dans ce magasin.</p>
      <div className="ligne">
        <select className="grandit" value={magasinId} onChange={(e) => setMagasinId(e.target.value)}>
          {magasins.map((m) => <option key={m.id} value={m.id}>{m.nom}{m.par_defaut ? ' (par défaut)' : ''}</option>)}
        </select>
        {magasinId !== magasinParDefaut?.id && <button type="button" onClick={parDefaut}>Par défaut</button>}
      </div>
      <ol className="ordre-rayons">
        {liste.map((c, i) => (
          <li key={c.id}>
            <span className="grandit">{c.nom}</span>
            <button type="button" className="discret" onClick={() => deplacer(i, -1)} disabled={i === 0} aria-label={`Monter ${c.nom}`}>↑</button>
            <button type="button" className="discret" onClick={() => deplacer(i, 1)} disabled={i === liste.length - 1} aria-label={`Descendre ${c.nom}`}>↓</button>
            <button type="button" className="discret retirer" onClick={() => retirer(c)} aria-label={`Retirer ${c.nom} de ce magasin`}>✕</button>
          </li>
        ))}
      </ol>
      {absents.length > 0 && (
        <div className="pile">
          <p className="discret">Rayons absents de ce magasin (leurs produits s'affichent en fin de liste) :</p>
          <div className="ligne">
            {absents.map((c) => (
              <button key={c.id} type="button" className="puce" onClick={() => sauver([...liste, c])}>＋ {c.nom}</button>
            ))}
          </div>
        </div>
      )}
      <form onSubmit={ajouterRayon} className="ligne">
        <input className="grandit" placeholder="Nouveau rayon" value={nouveauRayon} onChange={(e) => setNouveauRayon(e.target.value)} />
        <button>Ajouter</button>
      </form>
      <form onSubmit={ajouterMagasin} className="ligne">
        <input className="grandit" placeholder="Nouveau magasin" value={nouveauMagasin} onChange={(e) => setNouveauMagasin(e.target.value)} />
        <button>Ajouter</button>
      </form>
    </section>
  );
}

function Catalogue() {
  const { ingredients, categories, recharger } = useFoyer();
  const [recherche, setRecherche] = useState('');
  const [edition, setEdition] = useState(null); // ingrédient, ou {} pour un nouveau
  const [essentielsSeuls, setEssentielsSeuls] = useState(false);

  const visibles = ingredients
    .filter((i) => i.nom.toLowerCase().includes(recherche.toLowerCase()))
    .filter((i) => !essentielsSeuls || i.essentiel);

  async function basculerEssentiel(i) {
    verifier(await supabase.from('ingredients').update({ essentiel: !i.essentiel }).eq('id', i.id));
    await recharger();
  }

  return (
    <section className="carte pile">
      <h2>Catalogue de produits</h2>
      <p className="discret">Le rayon et le conditionnement servent à ranger et arrondir la liste. ★ = essentiel récurrent.</p>
      <div className="ligne">
        <input type="search" className="grandit" placeholder="Chercher…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        <button type="button" onClick={() => setEdition({})}>＋</button>
      </div>
      <label className="case"><input type="checkbox" checked={essentielsSeuls} onChange={(e) => setEssentielsSeuls(e.target.checked)} /> Essentiels seulement</label>
      <ul className="catalogue">
        {visibles.map((i) => (
          <li key={i.id}>
            <button type="button" className={`etoile-ess ${i.essentiel ? 'oui' : ''}`} onClick={() => basculerEssentiel(i)} aria-label={`Essentiel : ${i.nom}`}>{i.essentiel ? '★' : '☆'}</button>
            <button type="button" className="grandit ligne-catalogue" onClick={() => setEdition(i)}>
              <span>{i.nom}</span>
              <span className="discret">
                {categories.find((c) => c.id === i.categorie_id)?.nom ?? '—'} · {i.format_libelle ?? 'vrac'}
                {aUneSaison(i) && <> · {estDeSaison(i, new Date().getMonth() + 1) ? '🌿' : '⏸'} {libelleSaison(i.saison)}</>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {edition && (
        <Feuille titre={edition.id ? edition.nom : 'Nouveau produit'} onFermer={() => setEdition(null)}>
          <FormIngredient ingredient={edition.id ? edition : null} nomInitial={recherche} onTermine={() => setEdition(null)} />
        </Feuille>
      )}
    </section>
  );
}
