// Choix de la semaine : semaine affichée, précédente / suivante, accès direct aux 4 prochaines semaines
import { aller } from '../routeur.js';
import { ajouterJours, iso, libelleCourt, libelleSemaine, lundi } from '../lib/dates.js';

export default function ChoixSemaine({ debut, page }) {
  const choisie = iso(debut);
  const enCours = lundi();
  const raccourcis = [0, 1, 2, 3].map((n) => ajouterJours(enCours, 7 * n));
  const nom = (d, n) => (n === 0 ? 'Cette semaine' : n === 1 ? 'Semaine prochaine' : `Sem. du ${libelleCourt(d)}`);
  const ouvrir = (d) => aller(`${page}?semaine=${iso(d)}`);

  return (
    <div className="choix-semaine">
      <div className="ligne navigation-semaine">
        <button type="button" onClick={() => ouvrir(ajouterJours(debut, -7))} aria-label="Semaine précédente">‹</button>
        <strong className="grandit centre">Semaine {libelleSemaine(debut)}</strong>
        <button type="button" onClick={() => ouvrir(ajouterJours(debut, 7))} aria-label="Semaine suivante">›</button>
      </div>
      <div className="ligne filtres">
        {raccourcis.map((d, n) => (
          <button key={iso(d)} type="button" className={iso(d) === choisie ? 'puce active' : 'puce'} onClick={() => ouvrir(d)}>
            {nom(d, n)}
          </button>
        ))}
      </div>
    </div>
  );
}
