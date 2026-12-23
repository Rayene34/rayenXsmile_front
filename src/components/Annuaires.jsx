import { useEffect, useState } from 'react';

const TYPES = { cabinet: 'Cabinets', technicien: 'Techniciens', fournisseur: 'Fournisseurs' };

export default function Annuaires() {
  const [type, setType] = useState('cabinet');
  const [lignes, setLignes] = useState(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    let actif = true;
    setLignes(null);
    setErreur('');
    fetch(`/api/annuaires/${type}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Erreur ${r.status}`))))
      .then((d) => actif && setLignes(d))
      .catch((e) => actif && setErreur(e.message));
    return () => { actif = false; };
  }, [type]);

  const colonnes = lignes?.length ? Object.keys(lignes[0]).filter((c) => c !== 'id') : [];

  return (
    <div>
      <h2>Annuaires</h2>
      {Object.entries(TYPES).map(([cle, titre]) => (
        <button key={cle} disabled={cle === type} onClick={() => setType(cle)}>{titre}</button>
      ))}
      {erreur ? <p role="alert">{erreur}</p>
        : !lignes ? <p>Chargement…</p>
        : lignes.length === 0 ? <p>Aucune fiche.</p>
        : (
          <table>
            <thead><tr>{colonnes.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {lignes.map((l) => <tr key={l.id}>{colonnes.map((c) => <td key={c}>{l[c] ?? ''}</td>)}</tr>)}
            </tbody>
          </table>
        )}
    </div>
  );
}
