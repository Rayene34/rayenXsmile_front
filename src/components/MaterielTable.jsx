export default function MaterielTable({ rows, onEdit, onView }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Cabinet / lieu</th>
            <th>Modèle caméra</th>
            <th>S/N caméra</th>
            <th>S/N PC ou iPad</th>
            <th>Marque PC / iPad</th>
            <th>Région</th>
            <th>Statut / contrôle</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {rows.map((m) => (
            <tr
              key={m.id}
              onClick={() => onView(m)}
              style={{ cursor: 'pointer' }}
              title="Cliquer pour ouvrir la fiche technique"
            >
              <td>
                <button
                  type="button"
                  style={{
                    color: '#4f46e5',
                    fontWeight: 600,
                    background: 'none',
                    border: 0,
                    padding: 0,
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onView(m);
                  }}
                >
                  {m.cabinet || 'Sans cabinet'}
                </button>
              </td>

              <td>{m.cameraModele}</td>
              <td className="mono">{m.cameraSn}</td>
              <td className="mono">
                {m.pcAssocie?.pcSn ?? m.pcSn}
                {m.pcAssocie && (
                  <small style={{
                    display: 'block',
                    color: '#15803d'
                  }}>
                    PC associé
                  </small>
                )}
              </td>
              <td>{m.pcAssocie?.pcMarque ?? m.pcMarque}</td>
              <td>{m.region}</td>
              <td>{m.statut}</td>

              <td>
                <div style={{
                  display: 'flex',
                  gap: '8px'
                }}>
                  <button
                    className="btn-outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      onView(m);
                    }}
                  >
                    Fiche technique
                  </button>

                  <button
                    className="btn-outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(m);
                    }}
                  >
                    Modifier
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
