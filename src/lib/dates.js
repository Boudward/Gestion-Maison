// Dates en heure locale, au format AAAA-MM-JJ

export function iso(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const j = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${j}`;
}

export function depuisIso(s) {
  const [y, m, j] = s.split('-').map(Number);
  return new Date(y, m - 1, j);
}

export function lundi(d = new Date()) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const decalage = (r.getDay() + 6) % 7; // lundi = 0
  r.setDate(r.getDate() - decalage);
  return r;
}

// Semaine affichée par défaut : la semaine prochaine dès le samedi (on planifie le week-end)
export function semaineParDefaut(d = new Date()) {
  return estWeekend(d) ? lundi(ajouterJours(d, 2)) : lundi(d);
}

export function ajouterJours(d, n) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function joursDeLaSemaine(debut) {
  return Array.from({ length: 7 }, (_, i) => ajouterJours(debut, i));
}

export function estWeekend(d) {
  return d.getDay() === 0 || d.getDay() === 6;
}

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function nomJour(d) {
  return JOURS[d.getDay()];
}

export function libelleCourt(d) {
  return `${d.getDate()} ${MOIS[d.getMonth()]}`;
}

export function libelleSemaine(debut) {
  const fin = ajouterJours(debut, 6);
  return `du ${libelleCourt(debut)} au ${libelleCourt(fin)}`;
}

// Semaines d'une liste de courses : « du 7 au 13 déc. », « du 7 au 20 déc. » (consécutives),
// ou « semaines du 30 nov. et du 14 déc. »
export function libelleSemaines(lundis) {
  const tries = [...lundis].sort();
  if (!tries.length) return '';
  const consecutives = tries.every((s, i) => i === 0 || iso(ajouterJours(depuisIso(tries[i - 1]), 7)) === s);
  if (consecutives) return `du ${libelleCourt(depuisIso(tries[0]))} au ${libelleCourt(ajouterJours(depuisIso(tries.at(-1)), 6))}`;
  return `semaines du ${tries.map((s) => libelleCourt(depuisIso(s))).join(', du ').replace(/, du ([^,]*)$/, ' et du $1')}`;
}

// Nom court d'une semaine par rapport à aujourd'hui
export function nomSemaine(lundiIso) {
  const ecart = Math.round((depuisIso(lundiIso) - lundi()) / (7 * 864e5));
  if (ecart === 0) return 'Cette semaine';
  if (ecart === 1) return 'Semaine prochaine';
  return `Semaine du ${libelleCourt(depuisIso(lundiIso))}`;
}
