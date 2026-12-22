import { useEffect, useState } from 'react';
import './PcAssocie.css';

export default function PcAssocie({ materiel }) {

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {

    const controller = new AbortController();

    setLoading(true);
    setData(null);
    setError('');

    fetch(`/api/materiels/${materiel.id}/pc-associe`, {
      signal: controller.signal
    })
      .then(async r => {
        if (!r.ok) {
          throw new Error('Consultation du PC impossible');
        }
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

  }, [materiel.id]);

  if (loading) {
    return <p>Recherche du PC associe...</p>;
  }

  if (error) {
    return <p className="pca-error">{error}</p>;
  }

  const linked = data?.associe === true;
  const pc = linked ? data.pc : materiel;

  const fields = [
    ['Numero de serie', pc.pcSn],
    ['Marque', pc.pcMarque],
    ['Modele', pc.pcModele],
    ['Processeur', pc.cpu],
    ['Carte graphique', pc.gpu],
    ['RAM', pc.ram],
    ['Stockage SSD', pc.ssd],
    ['Windows', pc.windows],
    ['Wi-Fi', pc.wifi],
    ['TeamViewer', pc.teamviewerId],
    ['Nom RMM', pc.rmmName]
  ];

  return (
    <div className="pca-container">

      <div className="pca-header">

        <div>
          <h3>Ordinateur / iPad</h3>

          <p>
            {linked
              ? `Equipement associe #${pc.id}`
              : 'Informations de la fiche existante'}
          </p>
        </div>

        <span className={
          linked ? 'pca-linked' : 'pca-legacy'
        }>
          {linked
            ? 'Liaison active'
            : pc.pcSn
              ? 'PC renseigne'
              : 'Aucun PC renseigne'}
        </span>

      </div>

      {linked && (
        <div className="pca-assignment">
          <strong>Cabinet :</strong>
          {' '}{data.liaison.cabinet}

          <p>
            Date affectation :
            {' '}{data.liaison.date_affectation}
          </p>

          <p>
            Technicien :
            {' '}{data.liaison.technicien || 'Non renseigne'}
          </p>
        </div>
      )}

      <div className="pca-grid">

        {fields.map(([label, value]) => (
          <div className="pca-field" key={label}>
            <span>{label}</span>
            <strong>{value || 'Non renseigne'}</strong>
          </div>
        ))}

      </div>

      {pc.photoPc && (
        <div className="pca-photo">

          <h4>Photo du PC</h4>

          <a
            href={'/api/photo?file=' +
              encodeURIComponent(pc.photoPc)}
            target="_blank"
            rel="noreferrer"
          >
            <img
              src={'/api/photo?file=' +
                encodeURIComponent(pc.photoPc)}
              alt="Ordinateur associe"
            />
          </a>

        </div>
      )}

    </div>
  );
}
