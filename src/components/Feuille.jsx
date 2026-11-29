// Panneau qui monte du bas de l'écran (sur ordinateur : fenêtre centrée)
export default function Feuille({ titre, onFermer, children }) {
  return (
    <div className="voile" onClick={onFermer}>
      <section className="feuille" role="dialog" aria-label={titre} onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{titre}</h2>
          <button type="button" className="discret" onClick={onFermer} aria-label="Fermer">✕</button>
        </header>
        {children}
      </section>
    </div>
  );
}
