const LIENS = [
  { page: 'menu', libelle: 'Menu', icone: '📅' },
  { page: 'recettes', libelle: 'Recettes', icone: '📖' },
  { page: 'courses', libelle: 'Courses', icone: '🛒' },
  { page: 'reglages', libelle: 'Réglages', icone: '⚙️' },
];

export default function Navigation({ page }) {
  const actif = page === 'recette' ? 'recettes' : page === 'a-relier' ? 'reglages' : page;
  return (
    <nav className="navigation">
      <span className="marque">Maison</span>
      {LIENS.map((l) => (
        <a key={l.page} href={`#/${l.page}`} className={actif === l.page ? 'actif' : ''}>
          <span aria-hidden="true">{l.icone}</span>
          <span>{l.libelle}</span>
        </a>
      ))}
    </nav>
  );
}
