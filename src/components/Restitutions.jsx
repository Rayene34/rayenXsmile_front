import { useEffect, useState } from 'react';
import './Restitutions.css';

export default function Restitutions({ materiels, onRefresh }) {

  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [motif, setMotif] = useState('');
  const [technicien, setTechnicien] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {

    const controller = new AbortController();

    setLoading(true);
    setError('');

    fetch('/api/affectations/actives', {
      signal: controller.signal
    })
      .then(async res => {
        if (!res.ok) {
          throw new Error('Erreur HTTP ' + res.status);
        }
        return res.json();
      })
      .then(data => {
        setRows(data.affectations || []);
      })
      .catch(e => {
        if (e.name !== 'AbortError') {
          setError(e.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  }, [materiels, refresh]);

  const aControler = (materiels || []).filter(
    m => m.categorie === 'stock_pc'
      && m.statut === 'À contrôler'
  );

  function ouvrir(row) {
    setSelected(row);
    setMotif('');
    setTechnicien('');
    setError('');
    setSuccess('');
  }

  async function restituer(e) {

    e.preventDefault();

    if (!selected || saving) return;

    if (!motif.trim() || !technicien.trim()) {
      setError('Motif et technicien obligatoires.');
      return;
    }

    if (!window.confirm(
      'Confirmer le retour du PC ' +
      selected.pc_sn +
      ' au laboratoire ?'
    )) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {

      const res = await fetch(
        `/api/affectations/${selected.id}/restituer-pc`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            motif: motif.trim(),
            technicien: technicien.trim()
          })
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error || 'Erreur HTTP ' + res.status
        );
      }

      setSuccess(
        'PC restitué au laboratoire. Statut : À contrôler.'
      );

      setSelected(null);
      setMotif('');
      setTechnicien('');
      setRefresh(v => v + 1);

      if (onRefresh) {
        try {
          await onRefresh();
        } catch {
          setError(
            'Restitution enregistrée, actualisation à vérifier.'
          );
        }
      }

    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="ret-container">

      <h2>Restitutions des PC / iPad</h2>

      <div className="ret-kpis">

        <div className="ret-kpi">
          <span>Liaisons actives</span>
          <strong>{loading ? '...' : rows.length}</strong>
        </div>

        <div className="ret-kpi">
          <span>PC en attente de contrôle</span>
          <strong>{aControler.length}</strong>
        </div>

      </div>

      {error && (
        <div className="ret-error">{error}</div>
      )}

      {success && (
        <div className="ret-success">{success}</div>
      )}

      <h3>Affectations actives</h3>

      {loading ? (
        <p>Chargement...</p>
      ) : rows.length === 0 ? (
        <div className="ret-empty">
          Aucune liaison caméra-PC active.
        </div>
      ) : (
        <div className="ret-table-wrap">
          <table className="ret-table">
            <thead>
              <tr>
                <th>Cabinet</th>
                <th>Caméra</th>
                <th>S/N caméra</th>
                <th>PC / iPad</th>
                <th>S/N PC</th>
                <th>Date affectation</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.id}>
                  <td>{row.cabinet}</td>
                  <td>
                    {row.marque} {row.camera_modele}
                  </td>
                  <td>{row.camera_sn}</td>
                  <td>{row.pc_marque}</td>
                  <td>{row.pc_sn}</td>
                  <td>{row.date_affectation}</td>
                  <td>
                    <button
                      className="ret-button"
                      disabled={saving}
                      onClick={() => ouvrir(row)}
                    >
                      Restituer le PC
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <form
          className="ret-form"
          onSubmit={restituer}
        >
          <h3>Restitution du PC</h3>

          <p>Cabinet : {selected.cabinet}</p>
          <p>S/N PC : {selected.pc_sn}</p>

          <label>
            Motif de restitution
            <textarea
              required
              maxLength={2000}
              value={motif}
              disabled={saving}
              onChange={e => setMotif(e.target.value)}
            />
          </label>

          <label>
            Technicien responsable
            <input
              required
              maxLength={150}
              value={technicien}
              disabled={saving}
              onChange={e =>
                setTechnicien(e.target.value)
              }
            />
          </label>

          <p>Destination : Laboratoire Smile stock</p>
          <p>Nouveau statut : À contrôler</p>

          <div className="ret-actions">

            <button
              type="submit"
              className="ret-button"
              disabled={saving}
            >
              {saving
                ? 'Enregistrement...'
                : 'Confirmer la restitution'}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => setSelected(null)}
            >
              Annuler
            </button>

          </div>
        </form>
      )}

      <h3>Matériel en attente de contrôle</h3>

      {aControler.length === 0 ? (
        <div className="ret-empty">
          Aucun PC en attente de contrôle.
        </div>
      ) : (
        <div className="ret-table-wrap">
          <table className="ret-table">
            <thead>
              <tr>
                <th>Identifiant</th>
                <th>Marque</th>
                <th>Numéro de série</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {aControler.map(pc => (
                <tr key={pc.id}>
                  <td>{pc.id}</td>
                  <td>{pc.pcMarque}</td>
                  <td>{pc.pcSn}</td>
                  <td>{pc.statut}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

    </section>
  );
}
