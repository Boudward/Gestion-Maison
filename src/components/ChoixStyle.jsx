import { useEffect, useRef, useState } from 'react';

// Styles graphiques : les couleurs sont définies dans styles.css ([data-style="…"]).
// Le choix est gardé sur l'appareil (chaque personne choisit le sien).
export const STYLES = [
  { id: 'nature', libelle: 'Nature', couleurs: ['#2f6f4f', '#f7f5f0'], barre: '#2f6f4f' },
  { id: 'ocean', libelle: 'Océan', couleurs: ['#1f5f8b', '#f1f6fa'], barre: '#1f5f8b' },
  { id: 'terracotta', libelle: 'Terracotta', couleurs: ['#a4492a', '#faf3ec'], barre: '#a4492a' },
  { id: 'lavande', libelle: 'Lavande', couleurs: ['#6a4c9c', '#f6f3fa'], barre: '#6a4c9c' },
  { id: 'carnet', libelle: 'Carnet', couleurs: ['#3b3a36', '#fbf8ef'], barre: '#3b3a36' },
  { id: 'nuit', libelle: 'Nuit', couleurs: ['#7cc49c', '#161b19'], barre: '#161b19' },
];

const CLE = 'gm-style';

export function styleEnregistre() {
  try { return localStorage.getItem(CLE) || 'nature'; } catch { return 'nature'; }
}

export function appliquerStyle(id) {
  const style = STYLES.find((s) => s.id === id) ?? STYLES[0];
  document.documentElement.dataset.style = style.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', style.barre);
  return style.id;
}

export default function ChoixStyle() {
  const [actuel, setActuel] = useState(styleEnregistre);
  const [ouvert, setOuvert] = useState(false);
  const zone = useRef(null);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e) => { if (!zone.current?.contains(e.target)) setOuvert(false); };
    const echap = (e) => { if (e.key === 'Escape') setOuvert(false); };
    document.addEventListener('pointerdown', fermer);
    document.addEventListener('keydown', echap);
    return () => { document.removeEventListener('pointerdown', fermer); document.removeEventListener('keydown', echap); };
  }, [ouvert]);

  function choisir(id) {
    setActuel(appliquerStyle(id));
    try { localStorage.setItem(CLE, id); } catch { /* navigation privée : choix non gardé */ }
    setOuvert(false);
  }

  return (
    <div className="choix-style" ref={zone}>
      <button type="button" className="bouton-style" onClick={() => setOuvert(!ouvert)}
        aria-label="Changer le style graphique" title="Style graphique" aria-expanded={ouvert}>🎨</button>
      {ouvert && (
        <ul className="liste-styles" role="listbox" aria-label="Style graphique">
          {STYLES.map((s) => (
            <li key={s.id}>
              <button type="button" role="option" aria-selected={s.id === actuel} className={s.id === actuel ? 'actif' : ''} onClick={() => choisir(s.id)}>
                <span className="echantillon" style={{ background: `linear-gradient(135deg, ${s.couleurs[0]} 50%, ${s.couleurs[1]} 50%)` }} />
                {s.libelle}
                {s.id === actuel && <span className="coche">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
