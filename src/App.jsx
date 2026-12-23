import Sav from './components/Sav';
import SuiviCa from './components/SuiviCa.jsx';
// LEASING_MODULE7_V1
import Leasing from './components/Leasing.jsx';
// GED_MODULE6_V1
import Ged from './components/Ged.jsx';
// CONTRATS_MODULE5_V1
import Contrats from './components/Contrats.jsx';
// ACTIONS_PARC_MODULE2
// PARC_ACTIF_MODULE2_V1
import ParcActif from './components/ParcActif.jsx';
import FiltresMateriel, {
        FILTRES_VIDES,
        correspondFiltres
    } from './components/FiltresMateriel';
// CYCLE_CAMERA_V1
import CycleCamera from './components/CycleCamera.jsx';
// LISTE_ATTENTE_PRATICIENS_V1
import ListeAttentePraticiens from './components/ListeAttentePraticiens.jsx';
// CATALOGUE_STOCKS_FINAL_V1
import CatalogueStocks from './components/CatalogueStocks.jsx';
// CONTROLE_PC_FRONT_V2
import ControleTechniquePC from './components/ControleTechniquePC.jsx';
import KpiComplements from './components/KpiComplements.jsx';
// STOCKS_COMPLEMENTAIRES_V1
import StockComplementaire from './components/StockComplementaire.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import Logo from './components/Logo.jsx';
import MaterielTable from './components/MaterielTable.jsx';
import MaterielModal from './components/MaterielModal.jsx';
import Historique from './components/Historique.jsx';
import Referentiels from './components/Referentiels.jsx';
import Annuaires from './components/Annuaires.jsx';
import Comptes from './components/Comptes.jsx';
import FicheTechnique from './components/FicheTechnique.jsx';
import Dashboard from './components/Dashboard.jsx';
// ANALYTICS_MODULE4_V1
import Analytics from './components/Analytics.jsx';
import ControleParc from './components/ControleParc.jsx';
import Affectations from './components/Affectations.jsx';
// RESTITUTIONS_V1
import Restitutions from './components/Restitutions.jsx';

const TABS = [
  { id: 'dashboard', label: 'Tableau de bord' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'contrats', label: 'Contrats' },
  { id: 'ged', label: 'GED' },
  { id: 'leasing', label: 'Leasing' },
  { id: 'suivi_ca', label: 'Suivi CA' },
    { id: 'sav', label: 'SAV' },
  { id: 'deploye', label: 'Caméras déployées' },
        {
            id:'attente_praticiens',
            label:"Liste d'attente praticiens"
        },
    
  { id: 'stock_camera', label: 'Stock caméras' },
  { id: 'stock_pc', label: 'Stock PC et iPad' },
    { id: 'accessoires', label: 'Stock accessoires' },
    { id: 'consommables', label: 'Stock consommables' },
    { id: 'pieces', label: 'Pieces de rechange' },
  { id: 'indisponibles', label: 'Matériel non disponible' },
  { id: 'historique', label: 'Historique' },
  { id: 'referentiels', label: 'Référentiels' },
  { id: 'annuaires', label: 'Annuaires' },
  { id: 'comptes', label: 'Comptes' },
  { id: 'controle', label: 'Contrôle du parc' },
        { id:'controle_pc', label:'Controle technique PC' },
    
  { id: 'affectations', label: 'Affectations' },
  { id: 'restitutions', label: 'Restitutions' },
];

const SEARCH_FIELDS = ['cabinet', 'marque', 'cameraModele', 'cameraSn', 'pcSn', 'pcMarque', 'region', 'statut', 'remarque', 'rmmName', 'teamviewerId'];

export default function App() {
  const [materiels, setMateriels] = useState([]);
  const [references, setReferences] = useState([]);
  const [historique, setHistorique] = useState([]);
  const [historiqueTotal, setHistoriqueTotal] = useState(null);
  const [tab, setTab] = useState('dashboard');
  const [query, setQuery] = useState('');

  // FILTRES_PARC_MATERIEL_V1
  const [filtres,setFiltres] = useState({
      ...FILTRES_VIDES
  });

  useEffect(()=>{
      setFiltres({...FILTRES_VIDES});
  },[tab]);
  const [fiche,setFiche]=useState(null);
     const [ficheTab,setFicheTab]=useState('camera');
     const [restitutionCamera,setRestitutionCamera]=useState(null);

     function ouvrirDossier(m,onglet='camera'){
         setFicheTab(onglet);
         setFiche(m);
     }

     function ouvrirRestitution(m){
         setRestitutionCamera(m);
         setTab('restitutions');
     }

     useEffect(()=>{
         if(tab!=='restitutions'){
             setRestitutionCamera(null);
         }
     },[tab]);
  const [editing, setEditing] = useState(null); // null | {} (ajout) | matériel
  const [toast, setToast] = useState(null);
  const importRef = useRef();
  const restoreRef = useRef();

  const notify = (text, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async () => {
    try {
      const [m, r, h] = await Promise.all([api.materiels(), api.references(), api.historique()]);
      setMateriels(m); setReferences(r); setHistorique(h);
    } catch (e) { notify(e.message, true); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // HISTORIQUE_MODULE10_V1
  useEffect(() => {

    const controller = new AbortController();

    fetch('/api/historique/global?limite=1', {
        signal: controller.signal,
        cache: 'no-store'
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Historique indisponible');
        }
        return response.json();
    })
    .then(result => {
        if (!controller.signal.aborted) {
            setHistoriqueTotal(
                Number.isInteger(result.total)
                    ? result.total
                    : null
            );
        }
    })
    .catch(() => {
        if (!controller.signal.aborted) {
            setHistoriqueTotal(null);
        }
    });

    return () => controller.abort();

  }, [tab, historique]);

  // LISTES_STOCK_V1

  const categorieVue = (m) => {
    if (
      ['stock_camera', 'stock_pc'].includes(m.categorie)
      && m.disponible !== true
    ) {
      return 'indisponibles';
    }

    return m.categorie;
  };

  const counts = useMemo(() => {

    const c = {
      deploye: 0,
      stock_camera: 0,
      stock_pc: 0,
      indisponibles: 0,
      historique: historiqueTotal ?? '—'
    };

    materiels.forEach(m => {
      const key = categorieVue(m);
      c[key] = (c[key] || 0) + 1;
    });

    return c;

  }, [materiels, historique, historiqueTotal]);

  const rows = useMemo(() => {

    const q = query.trim().toLowerCase();

    return materiels.filter(m => {

      if (categorieVue(m) !== tab) return false;
      if (!correspondFiltres(m,filtres)) return false;

      const valeurs = [
        ...SEARCH_FIELDS.map(f => m[f]),
        m.pcAssocie?.pcSn,
        m.pcAssocie?.pcMarque,
        m.pcAssocie?.pcModele,
        m.pcAssocie?.rmmName,
        m.pcAssocie?.teamviewerId
      ];

      return !q || valeurs.some(
        v => String(v ?? '').toLowerCase().includes(q)
      );

    });

  }, [materiels, tab, query, filtres]);

  const run = async (fn, okText) => {
    try { const res = await fn(); await load(); notify(okText(res)); }
    catch (e) { notify(e.message, true); }
  };

  const total = (r) => Object.values(r).reduce((a, b) => a + b, 0);

  const save = async (form, photos) => {
    let saved;
    try {
      saved = editing?.id ? await api.update(editing.id, form) : await api.create(form);
    } catch (e) { notify(e.message, true); return; }
    try {
      for (const [type, file] of Object.entries(photos)) {
        if (file) await api.uploadPhoto(saved.id, type, file);
      }
      notify('Matériel enregistré.');
    } catch (e) { notify(`Fiche enregistrée, mais photo refusée : ${e.message}`, true); }
    setEditing(null);
    await load();
  };

  const releasePc = async (m) => {
    if (!window.confirm('Remettre ce PC en stock ? Les changements non enregistrés seront perdus.')) return;
    try { await api.releasePc(m.id); setEditing(null); await load(); notify('PC remis en stock.'); }
    catch (e) { notify(e.message, true); }
  };

  const remove = async (m) => {
    if (!window.confirm(`Supprimer « ${m.cabinet || m.cameraSn || m.pcSn} » ?`)) return;
    try { await api.remove(m.id); setEditing(null); await load(); notify('Ligne supprimée.'); }
    catch (e) { notify(e.message, true); }
  };

  const pickFile = (handler, confirmText) => (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file && window.confirm(confirmText)) handler(file);
  };

  return (
    <>
      <header className="topbar">
        <Logo />
        <div className="brand">
          <h1>Parc Smile</h1>
          <p>Inventaire du laboratoire</p>
        </div>
        <div className="toolbar">
          <button className="btn-light" onClick={() => window.confirm('Remplacer les caméras déployées par le contenu de l’Excel ?') && run(() => api.seed('deploye'), (r) => `${total(r)} lignes chargées.`)}>Charger les 88 lignes</button>
          <button className="btn-light" onClick={() => window.confirm('Remplacer le stock par le contenu de l’Excel ?') && run(() => api.seed('stock'), (r) => `${total(r)} lignes de stock chargées.`)}>Charger le stock Smile</button>
          <button className="btn-light" onClick={() => importRef.current.click()}>Importer Excel</button>
          <a className="btn-light" href={api.backupUrl}>Sauvegarder</a>
          <button className="btn-light" onClick={() => restoreRef.current.click()}>Restaurer</button>
          <input ref={importRef} type="file" accept=".xlsx,.xls,.ods,.csv" hidden
            onChange={pickFile((f) => run(() => api.importExcel(f), (r) => `Import terminé : ${total(r)} lignes.`),
              'Remplacer l’inventaire actuel par le contenu de ce fichier ?')} />
          <input ref={restoreRef} type="file" accept=".json" hidden
            onChange={pickFile((f) => run(() => api.restore(f), (r) => `Sauvegarde restaurée : ${total(r)} lignes.`),
              'Restaurer cette sauvegarde remplacera l’inventaire actuel. Continuer ?')} />
        </div>
      </header>

      <main className="page">
        <h2 className="title">Gestion du matériel</h2>
        <p className="subtitle">Caméras intra-orales, PC et iPad du laboratoire Smile.</p>

        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}{!['dashboard', 'controle', 'affectations', 'restitutions', 'accessoires', 'consommables', 'pieces', 'controle_pc', 'attente_praticiens', 'analytics', 'contrats', 'ged', 'leasing', 'suivi_ca', 'sav', 'referentiels', 'annuaires', 'comptes'].includes(t.id) ? ` · ${counts[t.id]}` : ''}
            </button>
          ))}
        </nav>

        <section className="card">
          {!['deploye','historique','dashboard','controle','affectations','restitutions','accessoires','consommables','pieces','controle_pc','attente_praticiens', 'analytics', 'contrats', 'ged', 'leasing', 'suivi_ca', 'referentiels', 'annuaires', 'comptes'].includes(tab) && (
            <div className="searchbar">
              <input type="search" placeholder="Rechercher un cabinet, un modèle ou un numéro de série"
                value={query} onChange={(e) => setQuery(e.target.value)} />
              {['stock_camera','stock_pc'].includes(tab) && (
                <button className="btn-primary" onClick={() => setEditing({ categorie: tab })}>Ajouter un matériel</button>
              )}
            </div>
          )}
          {['stock_camera','stock_pc','indisponibles'].includes(tab) && (
            <FiltresMateriel
                materiels={materiels.filter(
                    m=>categorieVue(m)===tab
                )}
                filtres={filtres}
                onChange={setFiltres}
                total={rows.length}
            />
          )}

          {['accessoires','consommables','pieces'].includes(tab)
        ? 
        <>
            <CatalogueStocks
                key={'catalogue-'+tab}
                mode={tab}
                onRefresh={load}
            />
            <StockComplementaire key={tab+"-"+materiels.length} mode={tab} materiels={materiels} />
        </>
    
        : 
        tab === 'attente_praticiens'
        ? <ListeAttentePraticiens
            materiels={materiels}
            onRefresh={load}
          />
        : tab === 'sav' ? <Sav />
        : tab === 'suivi_ca' ? <SuiviCa />
        : tab === 'referentiels' ? <Referentiels />
        : tab === 'annuaires' ? <Annuaires />
        : tab === 'comptes' ? <Comptes />
        : tab === 'leasing' ? <Leasing />
        : tab === 'ged' ? <Ged />
        : tab === 'contrats' ? <Contrats />
        : tab === 'analytics' ? <Analytics />
        : tab === 'dashboard' ?
     <><Dashboard onNavigate={next=>{
        setQuery('');
        setFiltres({...FILTRES_VIDES});
        setTab(next);
    }} /><KpiComplements /></>
            : tab === 'affectations'
            ? <Affectations materiels={materiels} onRefresh={load} />
            : tab === 'restitutions'
            ? 
        <>
            <CycleCamera
        materiels={materiels}
        onRefresh={load}
        initialCamera={restitutionCamera}
        onInitialCameraConsumed={()=>setRestitutionCamera(null)}
    />
            <Restitutions
                materiels={materiels}
                onRefresh={load}
            />
        </>
    
            : tab === 'controle_pc'
        ? <ControleTechniquePC onRefresh={load} />
        : tab === 'controle' ? <ControleParc materiels={materiels} onView={setFiche} />
            : tab === 'historique'
            ? <Historique items={historique} />
            : (tab === 'deploye' ? <ParcActif
        rows={materiels}
        onView={m=>ouvrirDossier(m)}
        onEdit={setEditing}
        onRestituer={ouvrirRestitution}
        onDossier={ouvrirDossier}
    /> : <MaterielTable rows={rows} onView={setFiche} onEdit={setEditing} />)}
        </section>
      </main>

      {fiche && (
        <FicheTechnique
        initialTab={ficheTab}
        materiel={materiels.find(m=>m.id===fiche.id)||fiche}
          historique={historique}
          onClose={()=>{
        setFiche(null);
        setFicheTab('camera');
    }}
          onEdit={(m) => {
            setFiche(null);
            setEditing(m);
          }}
        />
      )}

      {editing && (
        <MaterielModal materiel={editing} references={references}
          stockPcs={materiels.filter((m) => m.categorie === 'stock_pc' && m.disponible === true && m.pcSn)} onReleasePc={releasePc} onError={(t) => notify(t, true)}
          onSave={save} onDelete={remove} onClose={() => setEditing(null)} />
      )}
      {toast && <div className={`toast ${toast.error ? 'error' : ''}`} role="status">{toast.text}</div>}
    </>
  );
}
