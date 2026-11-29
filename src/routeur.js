// Navigation simple par l'adresse (#/menu, #/recette/123…), compatible avec tout hébergement
import { useEffect, useState } from 'react';

function lire() {
  const brut = window.location.hash.replace(/^#\/?/, '') || 'menu';
  const [chemin, requete = ''] = brut.split('?');
  return { segments: chemin.split('/').filter(Boolean), params: new URLSearchParams(requete) };
}

export function useRoute() {
  const [route, setRoute] = useState(lire);
  useEffect(() => {
    const maj = () => {
      setRoute(lire());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', maj);
    return () => window.removeEventListener('hashchange', maj);
  }, []);
  return route;
}

export function aller(chemin) {
  window.location.hash = `#/${chemin}`;
}
