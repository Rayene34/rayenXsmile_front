import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import ListeMarques from './ListeMarques.jsx';

const EMPTY = {
  categorie: 'deploye', marque: '', cabinet: '', cameraModele: '', cameraSn: '',
  pcSn: '', pcMarque: '', region: '', statut: '', remarque: '', rmmName: '', teamviewerId: '',
};
const PC_FIELDS = ['pcSn', 'pcMarque', 'rmmName', 'teamviewerId', 'pcModele', 'cpu', 'gpu', 'ram', 'ssd', 'windows', 'wifi'];

const norm = (s) => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// VALIDATION_PHOTOS_V1
function PhotoField({ label, file, current, onPick }) {

  const [photoError, setPhotoError] = useState('');
  const [imageError, setImageError] = useState(false);

  function choisirPhoto(e) {

    const selected = e.target.files[0];

    setPhotoError('');
    setImageError(false);

    if (!selected) {
      onPick(null);
      return;
    }

    const formats = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!formats.includes(selected.type)) {

      setPhotoError(
        'Format interdit. Utilisez JPEG, PNG ou WebP.'
      );

      e.target.value = '';
      onPick(null);
      return;
    }

    if (selected.size > 5 * 1024 * 1024) {

      setPhotoError(
        'La photo dépasse la taille maximale de 5 Mo.'
      );

      e.target.value = '';
      onPick(null);
      return;
    }

    if (selected.size === 0) {

      setPhotoError('Le fichier est vide.');

      e.target.value = '';
      onPick(null);
      return;
    }

    onPick(selected);
  }

  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!file) { setPreview(null); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const src = preview || (current ? api.photoUrl(current) : null);

  useEffect(() => {
    setImageError(false);
  }, [src]);

  return (
    <div className="field">
      <span>{label}</span>
      {src
        ? <a href={src} target="_blank" rel="noreferrer"><img
            className="photo"
            src={src}
            alt={label}
            onError={() => setImageError(true)}
          /></a>
        : <div className="photo photo-empty">Aucune photo</div>}
      <input type="file" aria-label={label} accept="image/jpeg,image/png,image/webp"
        onChange={choisirPhoto} />

      <small>JPEG, PNG ou WebP — maximum 5 Mo.</small>

      {photoError && (
        <small role="alert" style={{color:'#b91c1c'}}>
          {photoError}
        </small>
      )}

      {imageError && (
        <small role="alert" style={{color:'#b91c1c'}}>
          Impossible de charger cette photo.
        </small>
      )}
    </div>
  );
}

export default function MaterielModal({ materiel, references, stockPcs, onSave, onReleasePc, onDelete, onClose, onError }) {
  const isNew = !materiel?.id;
  const [form, setForm] = useState(() => {
    const f = { ...EMPTY };
    Object.entries(materiel || {}).forEach(([k, v]) => { f[k] = v ?? ''; });
    return f;
  });
  const [photos, setPhotos] = useState({ pc: null, camera: null, sn: null });
  const [stockId, setStockId] = useState('');

  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const stock = stockPcs.find((s) => String(s.id) === stockId);
  // FORMULAIRE_SECURITE_V1
  const canAssign = false;

  const chooseStock = (e) => {
    const id = e.target.value;
    const source = stockPcs.find((s) => String(s.id) === id) || materiel || {};
    setStockId(id);

    setPhotos((p) => ({ ...p, pc: null }));
    setForm((f) => {
      const next = { ...f };
      PC_FIELDS.forEach((k) => { next[k] = source[k] || ''; });
      delete next.rmmPassword;
      return next;
    });
  };



  // Docteurs trouvés dans la feuille « Rayen » pour les S/N saisis
  const preuves = useMemo(() => {
    const keys = [norm(form.cameraSn), norm(form.pcSn)].filter((k) => k.length >= 4);
    return references.filter((r) => keys.includes(norm(r.reference)));
  }, [form.cameraSn, form.pcSn, references]);

  const submit = async (e) => {
    e.preventDefault();

    if (saving) return;

    setSaving(true);
    try {
      // VALIDATION_FORMULAIRE_PARC_V1

        const payload = {...form};

        delete payload.photoCamera;
        delete payload.photoPc;
        delete payload.photoSn;
        delete payload.pcAssocie;
        delete payload.cameraAssocieeId;
        delete payload.disponible;
        delete payload.rmmPassword;

        if (isNew) {

            payload.statut = 'À contrôler';
            payload.cabinet = 'Laboratoire Smile stock';

            if (payload.categorie==='stock_pc') {
                delete payload.cameraSn;
                delete payload.cameraModele;
            } else {
                PC_FIELDS.forEach(k=>delete payload[k]);
            }
        }

        await onSave(payload,photos);
    } finally { setSaving(false); }
  };

  const field = (label, key, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input value={form[key] ?? ''} onChange={set(key)} {...props} />
    </label>
  );

  return (
    <div className="overlay" onMouseDown={onClose}>
      <form className="modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{isNew ? 'Ajouter une fiche' : 'Modifier la fiche'}</h2>

        <div className="grid">
          <label className="field">
            <span>Emplacement dans l’inventaire</span>
            <select
            value={form.categorie}
            disabled={!isNew}
            onChange={set('categorie')}
        >
              {!isNew && (
            <option value="deploye">
                Caméras déployées
            </option>
        )}
              <option value="stock_camera">Stock caméras</option>
              <option value="stock_pc">Stock PC et iPad</option>
            </select>
          </label>
          <ListeMarques />
          {field('Matériel / contrat','marque',{
            list:'liste-marques',
            required:isNew && form.categorie==='stock_camera',
            maxLength:80
        })}
          {field('Client / emplacement','cabinet',{
            readOnly:isNew || form.categorie==='deploye'
        })}
          {field('Région','region',{
            readOnly:!isNew && form.categorie==='deploye'
        })}
          {(!isNew || form.categorie!=='stock_pc') &&
            field('S/N caméra','cameraSn',{
                required:isNew,
                maxLength:255
            })
        }
          {(!isNew || form.categorie!=='stock_pc') &&
            field('Modèle caméra','cameraModele',{
                required:isNew,
                maxLength:150
            })
        }
          {(!isNew || form.categorie==='stock_pc') &&
            field('S/N PC ou iPad','pcSn',{
                required:isNew,
                maxLength:255
            })
        }
          {(!isNew || form.categorie==='stock_pc') &&
            field('Marque PC / iPad','pcMarque',{
                required:isNew,
                maxLength:150
            })
        }
          {canAssign && (
            <label className="field">
              <span>Affecter un appareil du stock</span>
              <select value={stockId} onChange={chooseStock}>
                <option value="">Sélectionner un PC ou iPad</option>
                {stockPcs.map((s) => (
                  <option key={s.id} value={s.id}>{[s.pcSn, s.pcMarque, s.cabinet].filter(Boolean).join(' · ')}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        <label className="field">
          <span>Statut / contrôle</span>
          <textarea
            rows="2"
            value={isNew?'À contrôler':form.statut || ''}
            readOnly
        />
        </label>


        <fieldset className="bloc">
          <legend>Achat, garantie et assurance</legend>
          <div className="grid">
            {field("Date d'achat", 'dateAchat', { type: 'date' })}
            {field("Prix d'achat (€)", 'prixAchat', {
              type: 'number', min: 0, step: '0.01'
            })}
            {field('Fournisseur', 'fournisseur', { maxLength: 255 })}
            {field('Assurance', 'assurance', { maxLength: 255 })}
            {field('Début de garantie', 'garantieDebut', { type: 'date' })}
            {field('Fin de garantie', 'garantieFin', { type: 'date' })}
          </div>
        </fieldset>

        <fieldset className="bloc">
          <legend>Caractéristiques de la caméra</legend>
          <div className="grid">
            {field('Firmware', 'firmware', { maxLength: 100 })}
            {field('Logiciel', 'logiciel', { maxLength: 150 })}
            {field('Version du logiciel', 'versionLogiciel', { maxLength: 100 })}
            {field('Licence', 'licence', { maxLength: 150 })}
            {field('Dernier calibrage', 'dernierCalibrage', { type: 'date' })}
            <label className="field">
              <span>État physique</span>
              <select value={form.etatPhysique || ''} onChange={set('etatPhysique')}>
                <option value="">Non renseigné</option>
                <option value="Neuf">Neuf</option>
                <option value="Très bon état">Très bon état</option>
                <option value="Bon état">Bon état</option>
                <option value="État moyen">État moyen</option>
                <option value="Endommagé">Endommagé</option>
                <option value="Hors service">Hors service</option>
              </select>
            </label>
            {field("Date d'installation", 'dateInstallation', { type: 'date' })}
            {field('Technicien', 'technicien', { maxLength: 150 })}
          </div>
        </fieldset>

        <fieldset className="bloc">
          <legend>Configuration informatique</legend>
          <div className="grid">
            {field('Modèle PC / iPad', 'pcModele', { maxLength: 150 })}
            {field('Processeur', 'cpu', { maxLength: 150 })}
            {field('Carte graphique', 'gpu', { maxLength: 150 })}
            {field('RAM', 'ram', { maxLength: 50 })}
            {field('Stockage SSD', 'ssd', { maxLength: 100 })}
            {field('Windows / Système', 'windows', { maxLength: 150 })}
            {field('Carte Wi-Fi', 'wifi', { maxLength: 150 })}
          </div>
        </fieldset>

        <fieldset className="bloc">
          <legend>RMM et TeamViewer</legend>
          <div className="grid">
            {field('Nom RMM', 'rmmName', { autoComplete: 'off' })}
            <div className="field">
              <small>
                Les identifiants sensibles sont conservés
                dans les outils sécurisés dédiés.
              </small>
            </div>
            {field('ID TeamViewer', 'teamviewerId')}
          </div>
        </fieldset>

        <fieldset className="bloc">
          <legend>Photos</legend>
          <div className="grid">
            <PhotoField key={`pc-${stockId}`} label="Importer photo PC" file={photos.pc}
              current={stock ? stock.photoPc : materiel?.photoPc}
              onPick={(f) => setPhotos((p) => ({ ...p, pc: f }))} />
            <PhotoField label="Importer photo caméra" file={photos.camera} current={materiel?.photoCamera}
              onPick={(f) => setPhotos((p) => ({ ...p, camera: f }))} />
            <PhotoField
              label="Importer photo numero de serie"
              file={photos.sn}
              current={materiel?.photoSn}
              onPick={(f) => setPhotos((p) => ({ ...p, sn: f }))}
            />
          </div>
        </fieldset>

        {preuves.length > 0 && (
          <div className="preuves">
            <strong>Références trouvées dans la feuille Rayen</strong>
            <ul>
              {preuves.map((r) => (
                <li key={r.id}>
                  <span className="mono">{r.reference}</span> → {r.nom || 'nom non renseigné'}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="actions">
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          <button type="button" className="btn-outline" onClick={onClose}>Fermer</button>
          <span className="spacer" />
          {!isNew && (
            <button type="button" className="btn-danger"
              disabled={saving}
              onClick={() => onDelete(materiel)}>Supprimer</button>
          )}
        </div>
      </form>
    </div>
  );
}
