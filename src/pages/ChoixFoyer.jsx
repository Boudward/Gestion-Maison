import { useState } from 'react';
import { supabase } from '../supabase.js';
import { useFoyer } from '../foyer.jsx';

export default function ChoixFoyer() {
  const { recharger } = useFoyer();
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('Maison');
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState(null);

  async function creer(e) {
    e.preventDefault();
    const { error } = await supabase.rpc('creer_foyer', { nom_foyer: nom, prenom });
    if (error) setErreur(error.message);
    else recharger();
  }

  async function rejoindre(e) {
    e.preventDefault();
    const { error } = await supabase.rpc('rejoindre_foyer', { code, prenom });
    if (error) setErreur(error.message);
    else recharger();
  }

  return (
    <main className="page centre">
      <h1>Bienvenue</h1>
      <label className="carte">Ton prénom<input value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="ex. Camille" /></label>

      <form onSubmit={creer} className="carte pile">
        <h2>Créer notre foyer</h2>
        <p className="discret">Pour la première personne. Les rayons Grand Frais et un catalogue de produits courants sont créés automatiquement.</p>
        <label>Nom du foyer<input required value={nom} onChange={(e) => setNom(e.target.value)} /></label>
        <button className="principal">Créer</button>
      </form>

      <form onSubmit={rejoindre} className="carte pile">
        <h2>Rejoindre un foyer</h2>
        <p className="discret">Le code d'invitation se trouve dans Réglages, sur le compte de l'autre personne.</p>
        <label>Code d'invitation<input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} /></label>
        <button>Rejoindre</button>
      </form>
      {erreur && <p className="erreur">{erreur}</p>}
    </main>
  );
}
