import { useState, useEffect } from 'react';
import './ControleParc.css';

const SECTIONS = [
  ['doublons_camera', 'Doublons caméra', 'danger'],
  ['doublons_pc', 'Doublons PC', 'danger'],
  ['camera_sn_manquants', 'Caméras sans S/N', 'warning'],
  ['pc_sn_manquants', 'PC sans S/N valide', 'warning'],
  ['ecrans_connectes', 'Écrans connectés', 'neutral']
];

export default function ControleParc({ materiels, onView }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState('doublons_camera');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError('');

    fetch('/api/controle-parc', {
      signal: controller.signal
    })
      .then(r => {
        if (!r.ok) throw new Error('Erreur HTTP ' + r.status);
        return r.json();
      })
      .then(d => {
        setData(d);
        setLoading(false);
      })
      .catch(e => {
        if (e.name !== 'AbortError') {
          setError(e.message);
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [materiels, refresh]);

  const ouvrir = (id) => {
    const m = materiels.find(
      item => String(item.id) === String(id)
    );

    if (m) {
      onView(m);
    } else {
      setError('Fiche introuvable. Actualisez la page.');
    }
  };

  const ligne = (m) => (
    <tr key={m.id}>
      <td>{m.id}</td>
      <td>{m.cabinet || 'Non renseigné'}</td>
      <td>{m.camera_modele || '—'}</td>
      <td>{m.camera_sn || '—'}</td>
      <td>{m.pc_sn || '—'}</td>
      <td>
        <button
          className="btn-outline"
          onClick={() => ouvrir(m.id)}
        >
          Ouvrir la fiche
        </button>
      </td>
    </tr>
  );

  const tableau = (items) => (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Cabinet</th>
            <th>Modèle caméra</th>
            <th>S/N caméra</th>
            <th>S/N PC</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>{items.map(ligne)}</tbody>
      </table>
    </div>
  );

  const items = data?.[section] || [];
  const isDuplicate = section.startsWith('doublons');

  return (
    <div className="cp-container">
      <div className="cp-header">
        <div>
          <h2>Contrôle qualité du parc</h2>
          <p>
            {data?.total_materiels ?? '—'} matériels analysés
          </p>
        </div>

        <button
          className="btn-outline"
          disabled={loading}
          onClick={() => setRefresh(n => n + 1)}
        >
          Actualiser le contrôle
        </button>
      </div>

      {error && <p className="cp-error">{error}</p>}

      {loading ? (
        <p>Analyse du parc en cours...</p>
      ) : data && (
        <>
          <div className="cp-kpis">
            {SECTIONS.map(([key, label, color]) => (
              <button
                key={key}
                className={
                  'cp-kpi ' + color +
                  (section === key ? ' selected' : '')
                }
                onClick={() => setSection(key)}
              >
                <span>{label}</span>
                <strong>{data.kpi[key] ?? 0}</strong>
              </button>
            ))}
          </div>

          <h3>
            {SECTIONS.find(s => s[0] === section)?.[1]}
          </h3>

          {items.length === 0 ? (
            <p className="cp-ok">
              Aucune anomalie dans cette catégorie.
            </p>
          ) : isDuplicate ? (
            items.map(group => (
              <div
                className="cp-group"
                key={group.numero_serie}
              >
                <h4>
                  {group.numero_serie}
                  {' — '}
                  {group.nombre} fiches
                </h4>
                {tableau(group.fiches)}
              </div>
            ))
          ) : tableau(items)}
        </>
      )}
    </div>
  );
}
