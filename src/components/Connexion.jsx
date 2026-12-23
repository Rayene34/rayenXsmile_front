import { useEffect, useState } from 'react';

export default function Connexion({ children }) {
  const [user, setUser] = useState(undefined);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    fetch('/api/me')
      .then((r) => (r.ok ? r.json() : null))
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  async function connecter(e) {
    e.preventDefault();
    setErreur('');
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!r.ok) throw new Error();
      setUser(await r.json());
      setPassword('');
    } catch {
      setErreur('Connexion refusée');
    }
  }

  async function deconnecter() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.reload();
  }

  if (user === undefined) return <p>Chargement…</p>;
  if (!user) return (
    <form onSubmit={connecter} style={{ maxWidth: 320, margin: '15vh auto', display: 'grid', gap: 12 }}>
      <h2>Parc Smile</h2>
      <input type="email" placeholder="E-mail" autoComplete="username" required
        value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" placeholder="Mot de passe" autoComplete="current-password" required
        value={password} onChange={(e) => setPassword(e.target.value)} />
      <button>Se connecter</button>
      {erreur && <p role="alert" style={{ color: '#EF4444' }}>{erreur}</p>}
    </form>
  );
  return (
    <>
      <button onClick={deconnecter} style={{ position: 'fixed', right: 12, bottom: 12, zIndex: 50 }}>
        Déconnexion
      </button>
      {children}
    </>
  );
}
