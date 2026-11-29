// Liste de courses imprimable au format A4, avec cases à cocher
import { useEffect, useMemo, useState } from 'react';
import { supabase, verifier } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';
import { ajouterJours, depuisIso, estWeekend, iso, joursDeLaSemaine, libelleSemaine, lundi, nomJour, semaineParDefaut } from '../lib/dates.js';
import { grouperParRayon } from '../lib/courses.js';
import { periodeListe } from './Courses.jsx';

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
      const repas = verifier(await supabase.from('repas').select('*').eq('foyer_id', foyer.id)
        .gte('date', semaine).lte('date', iso(ajouterJours(depuisIso(semaine), 7 * (liste?.nb_semaines ?? 1) - 1))));
      const plats = repas.length ? verifier(await supabase.from('repas_recettes').select('*').in('repas_id', repas.map((r) => r.id))) : [];
      const sources = repas.filter((r) => r.etat === 'restes' && r.restes_de).map((r) => r.restes_de);
      const platsSources = sources.length ? verifier(await supabase.from('repas_recettes').select('*').in('id', sources)) : [];
      const idsRecettes = [...new Set([...plats, ...platsSources].map((p) => p.recette_id))];
      const recettes = idsRecettes.length ? verifier(await supabase.from('recettes').select('id, titre').in('id', idsRecettes)) : [];
      setDonnees({ liste, articles, repas, plats: [...new Map([...plats, ...platsSources].map((p) => [p.id, p])).values()], titres: new Map(recettes.map((r) => [r.id, r.titre])) });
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
    const ordre = ['entree', 'plat', 'enfants', 'dessert'];
    if (r.etat === 'recette') {
      return donnees.plats.filter((p) => p.repas_id === r.id)
        .sort((a, b) => ordre.indexOf(a.role) - ordre.indexOf(b.role))
        .map((p) => `${p.role === 'enfants' ? 'Enfants : ' : ''}${donnees.titres.get(p.recette_id) ?? ''}`)
        .join(' + ');
    }
    if (r.etat === 'restes') {
      const source = donnees.plats.find((p) => p.id === r.restes_de);
      return `Restes${source ? ` (${donnees.titres.get(source.recette_id) ?? ''})` : ''}`;
    }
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
          <h1>Courses · {(donnees.liste?.nb_semaines ?? 1) > 1 ? `${donnees.liste.nb_semaines} semaines, ` : 'semaine '}{(donnees.liste?.nb_semaines ?? 1) > 1 ? periodeListe(semaine, donnees.liste.nb_semaines) : libelleSemaine(depuisIso(semaine))}</h1>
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

        {avecMenu && Array.from({ length: donnees.liste?.nb_semaines ?? 1 }, (_, n) => ajouterJours(depuisIso(semaine), 7 * n)).map((debut) => (
          <table key={iso(debut)} className="menu-imprime">
            <thead>
              <tr><th />{joursDeLaSemaine(debut).map((j) => <th key={iso(j)}>{nomJour(j).slice(0, 3)} {j.getDate()}</th>)}</tr>
            </thead>
            <tbody>
              {['midi', 'soir'].map((c) => (
                <tr key={c}>
                  <th>{c}</th>
                  {joursDeLaSemaine(debut).map((j) => <td key={iso(j)}>{texteRepas(j, c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </article>
    </div>
  );
}
