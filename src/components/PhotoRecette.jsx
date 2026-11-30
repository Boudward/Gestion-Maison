import { useRef } from 'react';

// Cadrage d'une photo de recette : { x, y } = point de l'image gardé visible (en %),
// zoom >= 1, entier = afficher la photo complète sans la couper.
// Le même cadrage sert partout (fiche, vignettes), quelle que soit la forme du cadre.
export const CADRAGE_DEFAUT = { x: 50, y: 50, zoom: 1, entier: false };

export function styleImage(cadrage) {
  const c = { ...CADRAGE_DEFAUT, ...(cadrage ?? {}) };
  if (c.entier) return { objectFit: 'contain' };
  const pos = `${c.x}% ${c.y}%`;
  return {
    objectFit: 'cover',
    objectPosition: pos,
    transformOrigin: pos,
    transform: c.zoom > 1 ? `scale(${c.zoom})` : undefined,
  };
}

const borne = (v, min, max) => Math.min(max, Math.max(min, v));

// Affiche la photo dans un cadre qui coupe ce qui dépasse.
// Avec onCadrage, la photo se déplace au doigt ou à la souris.
export default function PhotoRecette({ url, cadrage, className = '', onCadrage, chargement = 'lazy' }) {
  const cadre = useRef(null);
  const image = useRef(null);
  const depart = useRef(null);
  const c = { ...CADRAGE_DEFAUT, ...(cadrage ?? {}) };
  const deplacable = Boolean(onCadrage) && !c.entier;

  function debut(e) {
    if (!deplacable) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    depart.current = { px: e.clientX, py: e.clientY, x: c.x, y: c.y };
  }

  function bouge(e) {
    const d = depart.current;
    if (!d || !image.current || !cadre.current) return;
    const { width: lc, height: hc } = cadre.current.getBoundingClientRect();
    const ln = image.current.naturalWidth || lc;
    const hn = image.current.naturalHeight || hc;
    // Taille de la photo affichée (mode « couvrir » puis zoom)
    const echelle = Math.max(lc / ln, hc / hn) * c.zoom;
    const depasseX = ln * echelle - lc;
    const depasseY = hn * echelle - hc;
    // Glisser la photo vers la droite montre davantage sa partie gauche
    const x = depasseX > 1 ? borne(d.x - ((e.clientX - d.px) / depasseX) * 100, 0, 100) : c.x;
    const y = depasseY > 1 ? borne(d.y - ((e.clientY - d.py) / depasseY) * 100, 0, 100) : c.y;
    onCadrage({ ...c, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  }

  function fin() { depart.current = null; }

  return (
    <div ref={cadre} className={`photo-cadree ${className}${deplacable ? ' deplacable' : ''}${c.entier ? ' entiere' : ''}`}
      onPointerDown={debut} onPointerMove={bouge} onPointerUp={fin} onPointerCancel={fin}>
      <img ref={image} src={url} alt="" loading={chargement} draggable={false} style={styleImage(c)} />
    </div>
  );
}
