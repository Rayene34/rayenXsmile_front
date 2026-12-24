
import GestionAffectation from './GestionAffectation.jsx';
// GESTION_AFFECTATION_MODULE2
// COMPLEMENTS_CAMERA_V2
import ComplementsCamera from './ComplementsCamera.jsx';
import { useState, useEffect } from 'react';
import { flushSync } from 'react-dom';
import './FicheTechnique.css';
import FicheImpression from './FicheImpression.jsx';
import PcAssocie from './PcAssocie.jsx';

export default function FicheTechnique({
  materiel:m, historique=[], onClose, onEdit, initialTab='camera'
}) {
  const [tab, setTab] = useState(
    m.categorie==='stock_pc'?'pc':initialTab
  );

  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState('');

    // IMPRESSION_CONTRAT_MODULE2

    const [dossierPrint,setDossierPrint]=useState(null);

    async function lireDossier(url){

        const r=await fetch(url,{
            cache:'no-store',
            redirect:'error',
            signal:AbortSignal.timeout(15000)
        });

        if(!r.ok){
            throw new Error(
                'Dossier contractuel inaccessible'
            );
        }

        return r.json();
    }

    async function chargerDossier(){

        if(m.categorie==='stock_pc'){
            return {
                contrat:[
                    ['Contrat camera','Non applicable']
                ],
                documents:[
                    ['Documents affectation','Non applicable']
                ]
            };
        }

        const h=await lireDossier(
            '/api/parc-actif/historique/'+m.id
        );

        if(!Array.isArray(h.affectations)){
            throw new Error('Historique invalide');
        }

        const actives=h.affectations.filter(
            x=>Number(x.actif)===1
        );

        if(
            actives.length!==
            (m.categorie==='deploye'?1:0)
        ){
            throw new Error('Affectation incoherente');
        }

        const selection=actives[0]||
            [...h.affectations].sort(
                (x,y)=>Number(y.id)-Number(x.id)
            )[0];

        if(!selection){
            return {
                contrat:[
                    ['Contrat','Aucune affectation']
                ],
                documents:[
                    ['Documents','Aucun document']
                ]
            };
        }

        const d=await lireDossier(
            '/api/parc-actif/'+selection.id
        );

        const c=d.affectation;

        if(
            !c ||
            Number(c.camera_id)!==Number(m.id) ||
            Number(c.id)!==Number(selection.id) ||
            Number(c.actif)!==Number(selection.actif) ||
            !Array.isArray(d.documents)
        ){
            throw new Error('Dossier incoherent');
        }

        return {
            contrat:[
                ['Etat',
                    Number(c.actif)===1
                    ?'Active'
                    :'Cloturee - historique'
                ],
                ['Cabinet',c.cabinet],
                ['Type de contrat',c.type_contrat],
                ['Reference contrat',c.reference_contrat],
                ['Date affectation',c.date_affectation],
                ['Date restitution',c.date_restitution],
                ['CA minimum',
                    c.ca_minimum==null
                    ?null
                    :Number(c.ca_minimum).toLocaleString(
                        'fr-FR',{
                            style:'currency',
                            currency:'EUR'
                        }
                    )
                ],
                ['Periodicite CA',c.periodicite_ca],
                ['Remarques',c.remarque]
            ],
            documents:d.documents.length
                ?d.documents.map(x=>[
                    x.type_document+' #'+x.id,
                    x.nom_original
                ])
                :[
                    ['Documents','Aucun document archive']
                ]
        };
    }

  // PC_LIAISON_V1

  const [liaison, setLiaison] = useState(null);
  const [pcLoading, setPcLoading] = useState(true);
  const [pcError, setPcError] = useState('');

  useEffect(() => {

    const controller = new AbortController();

    setLiaison(null);
    setPcLoading(true);
    setPcError('');

    fetch('/api/materiels/' + m.id + '/pc-associe', {
      signal: controller.signal
    })
      .then(async r => {
        if (!r.ok) {
          throw new Error('Erreur consultation PC');
        }
        return r.json();
      })
      .then(data => {
        setLiaison(data);
        setPcLoading(false);
      })
      .catch(e => {
        if (e.name !== 'AbortError') {
          setPcError(e.message);
          setPcLoading(false);
        }
      });

    return () => controller.abort();

  }, [m.id]);

  const pc = liaison?.associe ? liaison.pc : m;

  const impressionMateriel = {
    ...m,
    pcSn: pc.pcSn,
    pcMarque: pc.pcMarque,
    pcModele: pc.pcModele,
    cpu: pc.cpu,
    gpu: pc.gpu,
    ram: pc.ram,
    ssd: pc.ssd,
    windows: pc.windows,
    wifi: pc.wifi,
    photoPc: pc.photoPc
  };

  useEffect(() => {
    const close = e => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [onClose]);

  const tabs = [
    ['camera', 'Caméra'],
    ['pc', 'PC associé'],
    ['cabinet', 'Cabinet'],
    ['contrat', 'Contrat'],
    ['sav', 'SAV'],
    ['documents', 'Documents'],
    ['historique', 'Historique']
  ];

  const fields = {
    camera: [
      ['Identifiant interne', m.id],
      ['Fabricant', m.marque],
      ['Modèle', m.cameraModele],
      ['Numéro de série', m.cameraSn],
      ['Catégorie', m.categorie],
      ['Statut', m.statut],
      ["Date d'achat", m.dateAchat],
      ["Prix d'achat", m.prixAchat != null && m.prixAchat !== ''
        ? Number(m.prixAchat).toLocaleString('fr-FR', {
            style: 'currency', currency: 'EUR'
          })
        : null],
      ['Fournisseur', m.fournisseur],
      
      ['Début de garantie', m.garantieDebut],
      ['Fin de garantie', m.garantieFin],
      ['Assurance', m.assurance],
      ['Logiciel', m.logiciel],
      ['Version du logiciel', m.versionLogiciel],
      ['État physique', m.etatPhysique],
      ["Date d'installation", m.dateInstallation],
      ["Technicien d'installation", m.technicien],

      ['Firmware', m.firmware],
      ['Licence', m.licence],
      ['Dernier calibrage', m.dernierCalibrage],
      ['Remarques', m.remarque],
      ['Dernière modification', m.updatedAt]
    ],
    pc: [
      ['Marque PC / iPad', pc.pcMarque],
      ['Numéro de série', pc.pcSn],
      ['Modèle PC', pc.pcModele],
      ['Processeur', pc.cpu],
      ['Carte graphique', pc.gpu],
      ['RAM', pc.ram],
      ['Stockage SSD', pc.ssd],
      ['Système Windows', pc.windows],
      ['Carte Wi-Fi', pc.wifi],
      ['TeamViewer ID', pc.teamviewerId],
      ['Nom RMM', pc.rmmName]
    ],
    cabinet: [
      ['Cabinet / Docteur', m.cabinet],
      ['Région', m.region],
      ['Adresse', m.adresse],
      ['Téléphone', m.telephone],
      ['Email', m.email],
      ["Date d'installation", m.dateInstallation]
    ],
    contrat: dossierPrint?.contrat || [
      ['Contrat','Consulter le dossier affectation']
    ],
    sav: [
      ['Dernière intervention', m.derniereIntervention],
      ['Technicien', m.technicien],
      ['Diagnostic', m.diagnostic],
      ['Coût des réparations', m.coutSav]
    ],
    documents: dossierPrint?.documents || [
      ['Documents','Consulter les archives']
    ]
  };


  // IMPRESSION_SECURITE_V1

  async function imprimerFiche() {

    if (printing || pcLoading || pcError) return;

    setPrinting(true);
    setPrintError('');

    try {

      const dossier=await chargerDossier();

      flushSync(()=>{
          setDossierPrint(dossier);
      });

      const images = Array.from(
        document.querySelectorAll('.smile-print img')
      );

      const attendre = image => new Promise(
        (resolve, reject) => {

          if (image.complete) {

            if (image.naturalWidth > 0) resolve();
            else reject(new Error('Photo inaccessible.'));

            return;
          }

          let timer;

          const nettoyer = () => {
            clearTimeout(timer);
            image.removeEventListener('load', succes);
            image.removeEventListener('error', echec);
          };

          const succes = () => {
            nettoyer();
            resolve();
          };

          const echec = () => {
            nettoyer();
            reject(new Error('Photo inaccessible.'));
          };

          image.addEventListener('load', succes);
          image.addEventListener('error', echec);

          timer = setTimeout(() => {
            nettoyer();
            reject(
              new Error('Chargement photo trop long.')
            );
          }, 10000);

        }
      );

      await Promise.all(images.map(attendre));

      window.print();

    } catch(e) {

      setPrintError(
        e.message +
        ' Vérifiez les photos avant de relancer.'
      );

    } finally {

      setPrinting(false);

    }

  }

  const mouvements = historique.filter(
    h => String(h.materielId ?? h.materiel_id) === String(m.id)
  );

  return (
    <div className="ft-overlay" onClick={onClose}>
      <div className="ft-window" role="dialog"
        aria-modal="true" aria-label="Fiche technique"
        onClick={e => e.stopPropagation()}>

        <div className="ft-header">
          <div>
            <small>SMILE — FICHE TECHNIQUE</small>
            <h1>{m.cameraModele || m.pcMarque || 'Matériel'}</h1>
            <p>S/N : {m.cameraSn || m.pcSn || 'Non renseigné'}</p>
          </div>
          <button className="ft-close" onClick={onClose}>×</button>
        </div>

        <div className="ft-summary">
          <div>
            <small>Cabinet / Lieu</small>
            <strong>{m.cabinet || 'Laboratoire Smile'}</strong>
          </div>
          <div>
            <small>Région</small>
            <strong>{m.region || 'Non renseignée'}</strong>
          </div>
          <div>
            <small>Statut</small>
            <strong>{m.statut || m.categorie}</strong>
          </div>
        </div>

        <nav className="ft-tabs">
          {tabs.map(([id, label]) => (
            <button key={id}
              className={tab === id ? 'selected' : ''}
              onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>

        <div className="ft-content">

    {m.categorie !== 'stock_pc' &&
     tab === 'historique' && (
        <GestionAffectation
            key={m.id+'-historique'}
            cameraId={m.id}
            initialTab="historique"
        />
    )}


          {pcError && (
            <p role="alert" style={{color: '#b91c1c'}}>
              Impossible de verifier le PC associe.
              Impression temporairement indisponible.
            </p>
          )}
          {tab === 'camera' && (
            <div className="ft-gallery">
              {[
                ['Photo camera', m.photoCamera],
                ['Photo PC / iPad', pc.photoPc],
                ['Numero de serie', m.photoSn]
              ].map(([label, file]) => (
                <div className="ft-photo" key={label}>
                  <strong>{label}</strong>
                  {file ? (
                    <a href={'/api/photo?file=' + encodeURIComponent(file)}
                       target="_blank" rel="noreferrer">
                      <img
                        src={'/api/photo?file=' + encodeURIComponent(file)}
                        alt={label}
                      />
                    </a>
                  ) : (
                    <div className="ft-photo-empty">
                      Aucune photo
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {
    m.categorie !== 'stock_pc' &&
    ['contrat','documents'].includes(tab)
    ? (
        <GestionAffectation
            key={m.id+'-'+tab}
            cameraId={m.id}
            initialTab={tab}
        />
    ) : tab === 'pc' ? (
            <PcAssocie materiel={m} />
          ) : tab === 'historique' ? (
            mouvements.length ? mouvements.map((h, i) => (
              <div className="ft-movement" key={h.id || i}>
                <strong>{h.action}</strong>
                <p>{h.resume}</p>
                <small>{h.createdAt || h.created_at}</small>
              </div>
            )) : <p>Aucun mouvement individuel disponible.</p>
          ) : (
            <div className="ft-grid">
              {(fields[tab] || []).filter(([l]) => ({
                  camera: ['Identifiant interne','Fabricant','Modèle','Numéro de série','Catégorie','Statut',"Prix d'achat",'Dernière modification','Remarques'],
                  cabinet: ['Cabinet / Docteur','Téléphone'],
                }[tab]?.includes(l) ?? true)).map(([label, value]) => (
                <div className="ft-field" key={label}>
                  <small>{label}</small>
                  <strong className={value == null || value === '' ? 'empty' : ''}>
                    {value == null || value === '' ? 'Non renseigné' : String(value)}
                  </strong>
                </div>
              ))}
            </div>
          )}
            {tab === 'historique' && (
              <label className="ft-plus"><input type="checkbox" aria-label="Voir plus d’historique" /></label>
            )}
        </div>

        
        <>
            <ComplementsCamera materiel={m} />
            <FicheImpression
          materiel={impressionMateriel}
          fields={fields}
          mouvements={mouvements}
        />
        </>
    

        {printError && (
          <p role="alert" style={{
            color:'#b91c1c',
            padding:'10px 20px'
          }}>
            {printError}
          </p>
        )}

        <div className="ft-footer">
          <button
            disabled={printing || pcLoading || Boolean(pcError)}
            title={pcError || ''}
            onClick={imprimerFiche}
          >
            {printing ? 'Préparation…' : 'Imprimer / PDF'}
          </button>
          <button onClick={onClose}>Fermer</button>
          <button className="ft-primary" onClick={() => onEdit(m)}>
            Modifier la fiche
          </button>
        </div>
      </div>
    </div>
  );
}

