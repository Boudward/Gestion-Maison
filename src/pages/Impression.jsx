// Liste de courses imprimable au format A4, avec cases à cocher
import { useEffect, useMemo, useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { ajouterJours, depuisIso, estWeekend, iso, joursDeLaSemaine, libelleSemaine, lundi, nomJour, semaineParDefaut } from '../lib/dates.js';
import { grouperParRayon } from '../lib/courses.js';

export default function Impression({ semaine: semaineParam }) {
  const { foyer, categories, magasins, magasinParDefaut, ordreMagasin } = useFoyer();
  const semaine = iso(semaineParam ? lundi(depuisIso(semaineParam)) : semaineParDefaut());
  const [donnees, setDonnees] = useState(null);
  const [avecMenu, setAvecMenu] = useState(true);
  const [avecCoches, setAvecCoches] = useState(false);

  useEffect(() => {
    (async () => {
      const liste = verifier(await supabase.from('listes').select('*').eq('foyer_id', foyer.id).eq('semaine', semaine).maybeSingle());
      const articles = liste ? verifier(await supabase.from('liste_articles').select('*').eq('liste_id', liste.id)) : [];
      const repas = verifier(await supabase.from('repas').select('*, recettes(titre)').eq('foyer_id', foyer.id)
        .gte('date', semaine).lte('date', iso(ajouterJours(depuisIso(semaine), 6))));
      setDonnees({ liste, articles, repas });
    })();
  }, [foyer.id, semaine]);

  const magasinId = donnees?.liste?.magasin_id ?? magasinParDefaut?.id;
  const groupes = useMemo(() => {
    if (!donnees) return [];
    const articles = donnees.articles.filter((a) => avecCoches || !a.coche);
    return grouperParRayon(articles, categories, ordreMagasin(magasinId));
  }, [donnees, avecCoches, categories, ordreMagasin, magasinId]);

  if (!donnees) return <p className="page">Chargement…</p>;

  const repasDe = (date, creneau) => donnees.repas.find((r) => r.date === iso(date) && r.creneau === creneau);
  const texteRepas = (date, creneau) => {
    const r = repasDe(date, creneau);
    if (!r) return creneau === 'midi' && !estWeekend(date) && foyer.midis_semaine_absents ? '—' : '';
    if (r.etat === 'recette') return r.recettes?.titre ?? '';
    if (r.etat === 'restes') return `Restes${r.recettes?.titre ? ` (${r.recettes.titre})` : ''}`;
    return { saute: 'Pas à la maison', absent: '—', vide: '' }[r.etat];
  };

  return (
    <div className="impression">
      <div className="ne-pas-imprimer barre-impression">
        <a href={`#/courses?semaine=${semaine}`} className="bouton">‹ Retour</a>
        <label className="case"><input type="checkbox" checked={avecMenu} onChange={(e) => setAvecMenu(e.target.checked)} /> Menu en bas de page</label>
        <label className="case"><input type="checkbox" checked={avecCoches} onChange={(e) => setAvecCoches(e.target.checked)} /> Inclure les articles déjà cochés</label>
        <button type="button" className="principal" onClick={() => window.print()}>🖨️ Imprimer</button>
      </div>

      <article className="feuille-a4">
        <header>
          <h1>Courses · semaine {libelleSemaine(depuisIso(semaine))}</h1>
          <span>{magasins.find((m) => m.id === magasinId)?.nom}</span>
        </header>

        {!donnees.liste && <p>Aucune liste pour cette semaine : génère-la d'abord depuis l'écran Courses.</p>}

        <div className="colonnes">
          {groupes.map((g) => (
            <section key={g.id} className="rayon-imprime">
              <h2>{g.nom}</h2>
              <ul>
                {g.items.map((a) => (
                  <li key={a.id}>
                    <span className="case-imprimee">{a.coche ? '✓' : ''}</span>
                    <span className="libelle">{a.libelle}</span>
                    {a.quantite_texte && <span className="quantite">{a.quantite_texte}</span>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {avecMenu && (
          <table className="menu-imprime">
            <thead>
              <tr><th />{joursDeLaSemaine(depuisIso(semaine)).map((j) => <th key={iso(j)}>{nomJour(j).slice(0, 3)}</th>)}</tr>
            </thead>
            <tbody>
              {['midi', 'soir'].map((c) => (
                <tr key={c}>
                  <th>{c}</th>
                  {joursDeLaSemaine(depuisIso(semaine)).map((j) => <td key={iso(j)}>{texteRepas(j, c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </article>
    </div>
  );
}
