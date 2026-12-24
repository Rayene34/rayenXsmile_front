import { useEffect, useState } from 'react';

const NOMS = { accessoires: 'Accessoires', affectations: 'Affectations', annuaires: 'Annuaires',
  consommables: 'Consommables', 'controle-technique': 'Contrôle technique', 'cycle-camera': 'Cycle caméra',
  'demandes-praticiens': 'Liste d’attente', ged: 'Documents (GED)', import: 'Import', leasing: 'Leasing',
  materiels: 'Matériel', 'parc-actif': 'Parc actif', referentiels: 'Référentiels', restore: 'Restauration',
  sav: 'SAV', 'suivi-ca': 'Suivi CA' };

export default function Droits() {
  const [data, setData] = useState(null);
  const [choisi, setChoisi] = useState('');
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    fetch('/api/utilisateurs/droits')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && Array.isArray(d.comptes) && setData(d))
      .catch(() => setErreur('Chargement impossible'));
  }, []);

  if (!data) return erreur ? <p role="alert">{erreur}</p> : null;

  const compte = data.comptes.find((c) => String(c.id) === choisi);

  async function enregistrer(droits) {
    setErreur('');
    try {
      const r = await fetch(`/api/utilisateurs/${compte.id}/droits`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ droits }),
      });
      if (!r.ok) throw new Error();
      const json = await r.json();
      setData((d) => ({ ...d, comptes: d.comptes.map((c) => (c.id === compte.id ? { ...c, droits: json.droits } : c)) }));
    } catch {
      setErreur('Enregistrement refusé');
    }
  }

  const basculer = (m) =>
    enregistrer(compte.droits.includes(m) ? compte.droits.filter((x) => x !== m) : [...compte.droits, m]);

  return (
    <div className="bloc">
      <h3>Droits de modification</h3>
      <p className="aide">Coché : peut ajouter, modifier et supprimer. Sinon : consultation seule.</p>
      {erreur && <p role="alert" style={{ color: '#EF4444' }}>{erreur}</p>}
      <select aria-label="Utilisateur" value={choisi} onChange={(e) => setChoisi(e.target.value)}>
        <option value="">Choisir un utilisateur…</option>
        {data.comptes.map((c) => <option key={c.id} value={c.id}>{c.email}</option>)}
      </select>
      {compte && (
        <>
          <div>
            <button type="button" onClick={() => enregistrer(data.modules)}>Tout cocher</button>{' '}
            <button type="button" onClick={() => enregistrer([])}>Tout décocher</button>
          </div>
          <div className="puces">
            {data.modules.map((m) => (
              <label key={m} className={compte.droits.includes(m) ? 'puce on' : 'puce'}>
                <input type="checkbox" checked={compte.droits.includes(m)} onChange={() => basculer(m)} />
                {NOMS[m] || m}
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
