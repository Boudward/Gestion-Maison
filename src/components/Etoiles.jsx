// Note sur 5 : affichage seul, ou modifiable si onChange est fourni
export default function Etoiles({ note, onChange, taille = '1.2rem' }) {
  return (
    <span className="etoiles" style={{ fontSize: taille }} aria-label={note ? `${note} sur 5` : 'pas de note'}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" className="etoile" onClick={() => onChange(n === note ? null : n)} aria-label={`${n} étoile${n > 1 ? 's' : ''}`}>
            {n <= (note ?? 0) ? '★' : '☆'}
          </button>
        ) : (
          <span key={n}>{n <= (note ?? 0) ? '★' : '☆'}</span>
        ),
      )}
    </span>
  );
}
