import './Comptes.css';
import { useEffect, useState } from 'react';
import Droits from './Droits.jsx';

const VIDE = { email: '', password: '', role: 'utilisateur' };

export default function Comptes() {
  const [comptes, setComptes] = useState([]);
  const [form, setForm] = useState(VIDE);
  const [erreur, setErreur] = useState('');

  async function appel(url, method = 'GET', body) {
    setErreur('');
    try {
      const r = await fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
      if (r.status === 403) throw new Error('Réservé à l’administrateur');
      const json = await r.json();
      if (!r.ok) throw new Error(json.error || `Erreur ${r.status}`);
      return json;
    } catch (e) {
      setErreur(e.message);
      return null;
    }
  }

  async function charger() {
    const json = await appel('/api/utilisateurs');
    if (json) setComptes(json);
  }

  useEffect(() => { charger(); }, []);

  async function creer(e) {
    e.preventDefault();
    if (await appel('/api/utilisateurs', 'POST', form)) {
      setForm(VIDE);
      charger();
    }
  }

  async function basculer(c) {
    if (await appel(`/api/utilisateurs/${c.id}`, 'PUT', { actif: !Number(c.actif) })) charger();
  }

  const saisir = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="comptes">
      <div>
        <h2>Comptes</h2>
        <p className="aide">Créer un accès et choisir ce que chacun peut modifier.</p>
      </div>
      {erreur && <p role="alert" style={{ color: '#EF4444' }}>{erreur}</p>}
      <div className="bloc">
        <h3>Nouveau compte</h3>
        <form onSubmit={creer}>
          <input type="email" placeholder="E-mail" required value={form.email} onChange={saisir('email')} />
          <input type="password" placeholder="Mot de passe (12 min.)" autoComplete="new-password" minLength={12} required
            value={form.password} onChange={saisir('password')} />
          <select value={form.role} onChange={saisir('role')}>
            <option value="utilisateur">Utilisateur</option>
            <option value="admin">Administrateur</option>
          </select>
          <button>Créer le compte</button>
        </form>
      </div>
      <div className="bloc">
        <table>
          <thead><tr><th>E-mail</th><th>Rôle</th><th>État</th><th>Action</th></tr></thead>
          <tbody>
            {comptes.map((c) => (
              <tr key={c.id}>
                <td>{c.email}</td>
                <td><span className={c.role === 'admin' ? 'badge admin' : 'badge'}>{c.role}</span></td>
                <td><span className={Number(c.actif) ? 'badge ok' : 'badge non'}>{Number(c.actif) ? 'Actif' : 'Désactivé'}</span></td>
                <td><button onClick={() => basculer(c)}>{Number(c.actif) ? 'Désactiver' : 'Activer'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Droits key={comptes.length} />
    </div>
  );
}
