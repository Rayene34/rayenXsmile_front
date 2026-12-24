import './Parametres.css';
import { useEffect, useState } from 'react';

const TYPES = { cabinet: 'Cabinets', technicien: 'Techniciens', fournisseur: 'Fournisseurs', commercial: 'Commerciaux' };
const LIBELLES = { nom: 'Nom', nom_docteur: 'Nom du docteur', prenom_docteur: 'Prénom du docteur',
  prenom: 'Prénom', contact: 'Contact', specialite: 'Spécialité', adresse: 'Adresse', code_postal: 'Code postal',
  ville: 'Ville', region: 'Région', telephone: 'Téléphone', email: 'E-mail', siret: 'SIRET', site_web: 'Site web',
  remarque: 'Remarque', zone_geographique: 'Zone', objectif_trimestre: 'Objectif trimestriel' };

const CHAMPS = {
  commercial: ['nom', 'telephone', 'email', 'zone_geographique', 'objectif_trimestre'],
  cabinet: ['nom', 'nom_docteur', 'prenom_docteur', 'adresse', 'code_postal', 'ville', 'region', 'telephone', 'email', 'siret', 'remarque'],
  technicien: ['nom', 'prenom', 'specialite', 'telephone', 'email'],
  fournisseur: ['nom', 'contact', 'telephone', 'email', 'adresse', 'site_web', 'remarque'],
};

export default function Annuaires() {
  const [type, setType] = useState('cabinet');
  const [lignes, setLignes] = useState(null);
  const [erreur, setErreur] = useState('');
  const [fiche, setFiche] = useState({});
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let actif = true;
    setLignes(null);
    setErreur('');
    fetch(`/api/annuaires/${type}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Erreur ${r.status}`))))
      .then((d) => actif && setLignes(d))
      .catch((e) => actif && setErreur(e.message));
    return () => { actif = false; };
  }, [type, version]);

  async function enregistrer() {
    setErreur('');
    const body = Object.fromEntries(CHAMPS[type].map((c) => [c, String(fiche[c] ?? '')]));
    try {
      const r = await fetch(`/api/annuaires/${type}${fiche.id ? `/${fiche.id}` : ''}`, {
        method: fiche.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error || `Erreur ${r.status}`);
      setFiche({});
      setVersion((n) => n + 1);
    } catch (e) {
      setErreur(e.message);
    }
  }

  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    fetch('/api/me').then((r) => (r.ok ? r.json() : null))
      .then((u) => setAdmin(!!u?.roles?.includes('ROLE_ADMIN')))
      .catch(() => {});
  }, []);

  async function supprimer(l) {
    if (!window.confirm(`Supprimer définitivement « ${l.nom} » ?`)) return;
    setErreur('');
    try {
      const r = await fetch(`/api/annuaires/${type}/${l.id}`, { method: 'DELETE' });
      const json = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(json.error || `Erreur ${r.status}`);
      setFiche({});
      setVersion((n) => n + 1);
    } catch (e) {
      window.alert(e.message);
    }
  }

  const colonnes = lignes?.length ? Object.keys(lignes[0]).filter((c) => c !== 'id') : [];

  return (
    <div className="param">
      <h2>Annuaires</h2>
      {Object.entries(TYPES).map(([cle, titre]) => (
        <button key={cle} disabled={cle === type} onClick={() => { setType(cle); setFiche({}); }}>{titre}</button>
      ))}
      {erreur && <p role="alert" style={{ color: '#EF4444' }}>{erreur}</p>}
      {(
        <div>
          <h3>{fiche.id ? 'Modifier la fiche' : 'Nouvelle fiche'}</h3>
          {CHAMPS[type].map((c) => (
            <input key={c} placeholder={LIBELLES[c] || c} aria-label={LIBELLES[c] || c} value={fiche[c] ?? ''}
              onChange={(e) => setFiche({ ...fiche, [c]: e.target.value })} />
          ))}
          <button onClick={enregistrer}>{fiche.id ? 'Enregistrer' : 'Ajouter'}</button>
          {fiche.id && <button onClick={() => setFiche({})}>Annuler</button>}
        </div>
      )}
      {!lignes ? <p>{erreur ? '' : 'Chargement…'}</p>
        : lignes.length === 0 ? <p>Aucune fiche.</p>
        : (
          <table>
            <thead><tr>{colonnes.map((c) => <th key={c}>{LIBELLES[c] || c}</th>)}</tr></thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.id}>
                  {colonnes.map((c) => <td key={c}>{l[c] ?? ''}</td>)}
                  <td><button onClick={() => setFiche(l)}>Modifier</button>
                    {admin && <button style={{ color: '#b91c1c', marginLeft: 6 }} onClick={() => supprimer(l)}>Supprimer</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </div>
  );
}
