import { useEffect, useState } from 'react';

export default function Droits() {
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    fetch('/api/utilisateurs/droits')
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => setErreur('Chargement impossible'));
  }, []);

  async function basculer(compte, module) {
    setErreur('');
    const droits = compte.droits.includes(module)
      ? compte.droits.filter((m) => m !== module)
      : [...compte.droits, module];
    const r = await fetch(`/api/utilisateurs/${compte.id}/droits`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ droits }),
    });
    if (!r.ok) return setErreur('Enregistrement refusé');
    const json = await r.json();
    setData((d) => ({ ...d, comptes: d.comptes.map((c) => (c.id === compte.id ? { ...c, droits: json.droits } : c)) }));
  }

  if (!data) return erreur ? <p role="alert">{erreur}</p> : null;

  return (
    <div>
      <h3>Droits de modification</h3>
      <p>Case cochée : peut ajouter, modifier et supprimer. Sinon : consultation seule.</p>
      {erreur && <p role="alert" style={{ color: '#EF4444' }}>{erreur}</p>}
      {data.comptes.length === 0 && <p>Aucun compte utilisateur.</p>}
      {data.comptes.map((c) => (
        <fieldset key={c.id}>
          <legend>{c.email}</legend>
          {data.modules.map((m) => (
            <label key={m} style={{ display: 'inline-block', marginRight: 12 }}>
              <input type="checkbox" checked={c.droits.includes(m)} onChange={() => basculer(c, m)} /> {m}
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}
