import { useState, useEffect } from 'react';
import './Affectations.css';

export default function Affectations({ materiels, onRefresh }) {

  const [stock, setStock] = useState({
    cameras: [],
    pcs: []
  });

  const [cameraId, setCameraId] = useState('');
  const [pcId, setPcId] = useState('');
  const [cabinet, setCabinet] = useState('');
  const [region, setRegion] = useState('');
  const [technicien,setTechnicien]=useState('');

    // CONTRAT_INITIAL_MODULE2

    const videContrat=()=>({
        type_contrat:'',
        reference_contrat:'',
        ca_minimum:'',
        periodicite_ca:'',
        remarque:''
    });

    const [contrat,setContrat]=useState(videContrat);

    const contratRenseigne=Object.values(contrat)
        .some(v=>String(v).trim()!=='');

    function changerContrat(k,v){
        setContrat(old=>({...old,[k]:v}));
    }


  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {

    const controller = new AbortController();

    setLoading(true);

    fetch('/api/affectations/disponibles', {
      signal: controller.signal
    })
      .then(async r => {
        if (!r.ok) {
          throw new Error('Erreur chargement du stock');
        }
        return r.json();
      })
      .then(data => {
        setStock(data);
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

  const camera = stock.cameras.find(
    c => String(c.id) === cameraId
  );

  const cabinets = [...new Set(
    materiels
      .filter(m => m.categorie === 'deploye')
      .map(m => m.cabinet)
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, 'fr'));

  async function submit(e) {

    e.preventDefault();

    setError('');
    setSuccess('');

    if (!cameraId || !cabinet.trim()) {
      setError('Selectionner une camera et un cabinet.');
      return;
    }

    if (!window.confirm(
      'Confirmer cette affectation au cabinet ' + cabinet + ' ?'
    )) {
      return;
    }

    setSaving(true);

    try {

      const response = await fetch(
        `/api/affectations/${cameraId}/deployer`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            cabinet,
            region,
            technicien,
            pcId:pcId?Number(pcId):null,
    contrat:{
        ...contrat,
        ca_minimum:contrat.ca_minimum===''?
            null:contrat.ca_minimum,
        periodicite_ca:contrat.periodicite_ca||null
    }
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || 'Affectation impossible'
        );
      }

      setSuccess('Camera affectee avec succes.');
      setCameraId('');
      setPcId('');
      setCabinet('');
      setRegion('');
      setTechnicien('');
    setContrat(videContrat());

      setRefresh(v => v + 1);

      if (onRefresh) {
        await onRefresh();
      }

    } catch (e) {

      setError(e.message);

    } finally {

      setSaving(false);

    }
  }

  return (
    <div className="aff-container">

      <h2>Gestion des affectations</h2>

      <p className="aff-subtitle">
        Mise a disposition du materiel aux cabinets dentaires.
      </p>

      <div className="aff-kpis">

        <div className="aff-kpi">
          <span>Cameras disponibles</span>
          <strong>{stock.cameras.length}</strong>
        </div>

        <div className="aff-kpi">
          <span>PC et iPad disponibles</span>
          <strong>{stock.pcs.length}</strong>
        </div>

        <div className="aff-kpi">
          <span>Cameras deployees</span>
          <strong>
            {materiels.filter(
              m => m.categorie === 'deploye'
            ).length}
          </strong>
        </div>

      </div>

      {loading && <p>Chargement du stock...</p>}

      {error && (
        <div className="aff-error">{error}</div>
      )}

      {success && (
        <div className="aff-success">{success}</div>
      )}

      <form className="aff-form" onSubmit={submit}>

        <h3>Nouvelle affectation</h3>

        <label>Camera disponible</label>

        <select
          value={cameraId}
          onChange={e => {
            setCameraId(e.target.value);
            setPcId('');
          }}
          required
        >
          <option value="">
            Selectionner une camera
          </option>

          {stock.cameras.map(c => (
            <option key={c.id} value={c.id}>
              {c.marque} - {c.cameraModele}
              {' | S/N : '}
              {c.cameraSn || 'Non renseigne'}
            </option>
          ))}

        </select>

        {camera && (
          <div className="aff-camera">

            <strong>
              {camera.marque} {camera.cameraModele}
            </strong>

            <p>S/N : {camera.cameraSn}</p>

            <p>
              Etat : {camera.etatPhysique || 'Non renseigne'}
            </p>

            <p>
              PC actuel : {camera.pcSn || 'Non renseigne'}
            </p>

          </div>
        )}

        <label>Cabinet / Docteur</label>

        <input
          list="aff-cabinets"
          value={cabinet}
          onChange={e => setCabinet(e.target.value)}
          placeholder="Nom du cabinet"
          maxLength={255}
          required
        />

        <datalist id="aff-cabinets">
          {cabinets.map(c => (
            <option key={c} value={c}/>
          ))}
        </datalist>

        <label>Region</label>

        <input
          value={region}
          onChange={e => setRegion(e.target.value)}
          placeholder="Exemple : Ile-de-France"
          maxLength={150}
        />

        <label>Technicien responsable</label>

        <input
          value={technicien}
          onChange={e => setTechnicien(e.target.value)}
          placeholder="Nom du technicien"
          maxLength={150}
        />

        <label>PC / iPad associe</label>

        {camera && (camera.pcSn || camera.pcMarque) ? (
          <div className="aff-info">
            Cette camera possede deja un PC renseigne :
            {' '}{camera.pcSn || camera.pcMarque}
          </div>
        ) : (
          <select
            value={pcId}
            onChange={e => setPcId(e.target.value)}
            disabled={!cameraId}
          >
            <option value="">
              Sans nouveau PC
            </option>

            {stock.pcs.map(pc => (
              <option key={pc.id} value={pc.id}>
                {pc.pcMarque || 'PC'}
                {' | S/N : '}
                {pc.pcSn || 'Non renseigne'}
              </option>
            ))}
          </select>
        )}

        <fieldset className="aff-contrat">

        <legend>Informations contractuelles</legend>

        <label>Type de contrat</label>

        <input
            maxLength={150}
            placeholder="Mise à disposition"
            value={contrat.type_contrat}
            onChange={e=>changerContrat(
                'type_contrat',e.target.value
            )}
        />

        <label>Référence du contrat</label>

        <input
            maxLength={150}
            value={contrat.reference_contrat}
            onChange={e=>changerContrat(
                'reference_contrat',e.target.value
            )}
        />

        <label>CA minimum (€)</label>

        <input
            type="number"
            min="0"
            max="9999999999.99"
            step="0.01"
            value={contrat.ca_minimum}
            onChange={e=>changerContrat(
                'ca_minimum',e.target.value
            )}
        />

        <label>Périodicité</label>

        <select
            required={contrat.ca_minimum!==''}
            value={contrat.periodicite_ca}
            onChange={e=>changerContrat(
                'periodicite_ca',e.target.value
            )}
        >
            <option value="">Non renseignée</option>
            <option>Mensuelle</option>
            <option>Trimestrielle</option>
            <option>Annuelle</option>
        </select>

        <label>Remarques contractuelles</label>

        <textarea
            maxLength={5000}
            value={contrat.remarque}
            onChange={e=>changerContrat(
                'remarque',e.target.value
            )}
        />

        {contratRenseigne&&!technicien.trim()&&(
            <p className="aff-error">
                Technicien responsable obligatoire.
            </p>
        )}

    </fieldset>

    <button className="aff-submit"
          type="submit"
          disabled={
            saving || loading ||
            !cameraId || !cabinet.trim() ||
    (contratRenseigne&&!technicien.trim())
    }
        >
          {saving
            ? 'Affectation en cours...'
            : 'Confirmer l affectation'}
        </button>

      </form>

    </div>
  );
}
