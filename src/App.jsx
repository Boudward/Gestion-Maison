import { useEffect, useState } from 'react';
import { supabase, configure } from './supabase.js';
import { FoyerProvider, useFoyer } from './foyer.jsx';
import { useRoute } from './routeur.js';
import Connexion from './pages/Connexion.jsx';
import ChoixFoyer from './pages/ChoixFoyer.jsx';
import Menu from './pages/Menu.jsx';
import Recettes from './pages/Recettes.jsx';
import RecetteEdition from './pages/RecetteEdition.jsx';
import Courses from './pages/Courses.jsx';
import Impression from './pages/Impression.jsx';
import Reglages from './pages/Reglages.jsx';
import ProduitsARelier from './pages/ProduitsARelier.jsx';
import Navigation from './components/Navigation.jsx';

export default function App() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    if (!configure) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!configure) {
    return (
      <main className="page centre">
        <h1>Configuration manquante</h1>
        <p>Renseigne l'adresse et la clé Supabase dans src/config.js (voir le README).</p>
      </main>
    );
  }
  if (session === undefined) return <p className="page">Chargement…</p>;
  if (!session) return <Connexion />;

  return (
    <FoyerProvider session={session}>
      <Contenu />
    </FoyerProvider>
  );
}

function Contenu() {
  const foyer = useFoyer();
  const { segments, params } = useRoute();

  if (foyer.chargement) return <p className="page">Chargement…</p>;
  if (foyer.erreur) return <p className="page erreur">Erreur : {foyer.erreur}</p>;
  if (!foyer.foyer) return <ChoixFoyer />;

  const [page, id] = segments;
  if (page === 'imprimer') return <Impression semaine={id} />;

  let vue;
  switch (page) {
    case 'recettes': vue = <Recettes />; break;
    case 'recette': vue = <RecetteEdition id={id} />; break;
    case 'courses': vue = <Courses semaine={params.get('semaine')} />; break;
    case 'reglages': vue = <Reglages />; break;
    case 'a-relier': vue = <ProduitsARelier />; break;
    default: vue = <Menu semaine={params.get('semaine')} />;
  }
  return (
    <div className="appli">
      <Navigation page={page ?? 'menu'} />
      <main className={`page page-${page ?? 'menu'}`}>{vue}</main>
    </div>
  );
}
