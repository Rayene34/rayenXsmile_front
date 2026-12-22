// FICHE_IMPRESSION_V1
import './FicheImpression.css';

export default function FicheImpression({
  materiel: m, fields, mouvements
}) {
  const sections = [
    ['camera', 'Identification et caractéristiques caméra'],
    ['pc', 'Configuration informatique'],
    ['cabinet', 'Cabinet et localisation'],
    ['contrat', 'Contrat et mise à disposition'],
    ['sav', 'SAV et maintenance'],
    ['documents', 'Documents associés']
  ].filter(([key]) =>
    m.categorie !== 'stock_pc' || key !== 'camera'
  );

  const photos = [
    ['Caméra', m.photoCamera],
    ['PC / iPad', m.photoPc],
    ['Numéro de série', m.photoSn]
  ];

  const format = value =>
    value == null || value === ''
      ? 'Non renseigné'
      : String(value);

  return (
    <article className="smile-print">
      <header className="sp-header">
        <div>
          <h1>SMILE</h1>
          <p>LABORATOIRE DENTAIRE</p>
        </div>
        <div className="sp-reference">
          <strong>Document interne</strong>
          <p>SMILE-{String(m.id).padStart(6, '0')}</p>
          <p>{new Date().toLocaleDateString('fr-FR')}</p>
        </div>
      </header>

      <h2 className="sp-title">
        FICHE TECHNIQUE DU MATÉRIEL
      </h2>

      <div className="sp-summary">
        <h3>{m.cameraModele || m.pcModele || m.pcMarque || 'Matériel'}</h3>
        <p>Cabinet : {format(m.cabinet)}</p>
        <p>S/N caméra : {format(m.cameraSn)}</p>
        <p>S/N PC : {format(m.pcSn)}</p>
        <p>Région : {format(m.region)}</p>
        <p>Statut : {format(m.statut || m.categorie)}</p>
      </div>

      {sections.map(([key, title], index) => (
        <section className="sp-section" key={key}>
          <h3>{index + 1}. {title}</h3>

          <table>
            <tbody>
              {(fields[key] || [])
                .filter(([label]) =>
                  !['TeamViewer ID', 'Nom RMM', 'Licence'].includes(label)
                )
                .map(([label, value]) => (
                  <tr key={label}>
                    <th>{label}</th>
                    <td>{format(value)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      ))}

      <section className="sp-section">
        <h3>{sections.length + 1}. Photographies du matériel</h3>

        <div className="sp-photos">
          {photos.map(([label, file]) => (
            <div className="sp-photo" key={label}>
              <strong>{label}</strong>
              {file ? (
                <img
                  src={'/api/photo?file=' + encodeURIComponent(file)}
                  alt={label}
                />
              ) : (
                <p>Aucune photo disponible</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="sp-section">
        <h3>{sections.length + 2}. Historique des modifications</h3>

        {mouvements.length ? (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Action</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {mouvements.map((h, i) => (
                <tr key={h.id || i}>
                  <td>{format(h.createdAt || h.created_at)}</td>
                  <td>{format(h.action)}</td>
                  <td>{format(h.resume)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Aucun mouvement individuel disponible.</p>
        )}
      </section>

      <section className="sp-section">
        <h3>{sections.length + 3}. Validation et signatures</h3>

        <div className="sp-signatures">
          <div>
            <strong>Technicien</strong>
            <p>Nom :</p>
            <p>Date :</p>
            <p>Signature :</p>
          </div>
          <div>
            <strong>Responsable</strong>
            <p>Nom :</p>
            <p>Date :</p>
            <p>Signature :</p>
          </div>
        </div>
      </section>

      <footer className="sp-footer">
        Laboratoire Smile — Gestion du parc matériel
        — Document interne
      </footer>
    </article>
  );
}
