import './Parametres.css';
import { useEffect, useState } from 'react';

const SECTIONS = { marque: 'Marques', assurance: 'Assurances', organisme: 'Organismes de leasing' };

export default function Referentiels() {
  const [data, setData] = useState(null);
  const [saisie, setSaisie] = useState({});
  const [erreur, setErreur] = useState('');

  async function appel(url, method = 'GET', body) {
    setErreur('');
    try {
      const r = await fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error || `Erreur ${r.status}`);
      return json;
    } catch (e) {
      setErreur(e.message);
      return null;
    }
  }

  async function charger() {
    const json = await appel('/api/referentiels');
    if (json) setData(json);
  }

  useEffect(() => { charger(); }, []);

  async function ajouter(type) {
    if (await appel(`/api/referentiels/${type}`, 'POST', { nom: saisie[type] || '' })) {
      setSaisie({ ...saisie, [type]: '' });
      charger();
    }
  }

  async function renommer(v) {
    const nom = window.prompt('Nouveau nom', v.nom);
    if (nom && (await appel(`/api/referentiels/${v.id}`, 'PUT', { nom }))) charger();
  }

  async function supprimer(v) {
    if (window.confirm(`Supprimer « ${v.nom} » ?`) && (await appel(`/api/referentiels/${v.id}`, 'DELETE'))) charger();
  }

  return (
    <div className="param">
      <h2>Référentiels</h2>
      {erreur && <p role="alert" style={{ color: '#EF4444' }}>{erreur}</p>}
      {!data ? <p>{erreur ? 'Chargement impossible.' : 'Chargement…'}</p> : Object.entries(SECTIONS).map(([type, titre]) => (
        <section key={type}>
          <h3>{titre}</h3>
          <input value={saisie[type] || ''} maxLength={150} placeholder="Nouvelle valeur"
            onChange={(e) => setSaisie({ ...saisie, [type]: e.target.value })} />
          <button onClick={() => ajouter(type)}>Ajouter</button>
          {data[type].length === 0 ? <p>Aucune valeur.</p> : (
            <ul>
              {data[type].map((v) => (
                <li key={v.id}>
                  {v.nom} ({v.usages} usage{v.usages > 1 ? 's' : ''}){' '}
                  <button disabled={v.usages > 0} onClick={() => renommer(v)}>Renommer</button>
                  <button disabled={v.usages > 0} onClick={() => supprimer(v)}>Supprimer</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
