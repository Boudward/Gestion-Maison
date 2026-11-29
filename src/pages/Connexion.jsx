import { useState } from 'react';
import { supabase } from '../supabase.js';

export default function Connexion() {
  const [mode, setMode] = useState('connexion');
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [message, setMessage] = useState(null);
  const [envoi, setEnvoi] = useState(false);

  async function valider(e) {
    e.preventDefault();
    setEnvoi(true);
    setMessage(null);
    const { error, data } = mode === 'connexion'
      ? await supabase.auth.signInWithPassword({ email, password: motDePasse })
      : await supabase.auth.signUp({
        email,
        password: motDePasse,
        // Le lien de confirmation ramène sur la page actuelle (GitHub Pages), pas sur localhost
        options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
      });
    setEnvoi(false);
    if (error) setMessage({ erreur: true, texte: error.message });
    else if (mode === 'inscription' && !data.session) {
      setMessage({ texte: 'Compte créé. Ouvre le lien reçu par e-mail pour le confirmer, puis connecte-toi.' });
      setMode('connexion');
    }
  }

  return (
    <main className="page centre connexion">
      <h1>🏠 Maison</h1>
      <p className="discret">Menus de la semaine et listes de courses</p>
      <form onSubmit={valider} className="carte pile">
        <label>E-mail<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Mot de passe
          <input type="password" required minLength={6} autoComplete={mode === 'connexion' ? 'current-password' : 'new-password'}
            value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
        </label>
        <button className="principal" disabled={envoi}>{mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}</button>
        {message && <p className={message.erreur ? 'erreur' : 'info'}>{message.texte}</p>}
        <button type="button" className="lien" onClick={() => setMode(mode === 'connexion' ? 'inscription' : 'connexion')}>
          {mode === 'connexion' ? 'Pas encore de compte ? En créer un' : "J'ai déjà un compte"}
        </button>
      </form>
    </main>
  );
}
