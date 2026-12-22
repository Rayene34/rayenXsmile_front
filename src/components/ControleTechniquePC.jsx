import {useState,useEffect} from 'react';
import './StockComplementaire.css';

const LABELS = {
    numero_serie:'Numéro de série',
    marque_modele:'Marque et modèle',
    etat_physique:'État physique',
    ecran:'Écran',
    chargeur:'Chargeur',
    batterie:'Batterie',
    cpu_gpu:'Processeur et carte graphique',
    ram:'Mémoire RAM',
    ssd:'Disque SSD',
    systeme:'Système Windows / iPadOS',
    mises_a_jour:'Mises à jour',
    pilotes:'Pilotes',
    logiciel_dentaire:'Logiciel dentaire',
    assistance_distance:'Assistance à distance',
    wifi:'Connexion Wi-Fi',
    ethernet:'Connexion Ethernet',
    connexion_camera:'Connexion caméra',
    nettoyage:'Nettoyage',
    protection_donnees:'Protection des données',
    test_fonctionnel:'Test fonctionnel'
};

async function request(url,body) {
    const r = await fetch(url,body ? {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(body)
    } : {});

    const d = await r.json();

    if(!r.ok) throw new Error(d.error || `Erreur ${r.status}`);

    return d;
}

export default function ControleTechniquePC({onRefresh}) {
    const [rows,setRows] = useState([]);
    const [config,setConfig] = useState(null);
    const [selected,setSelected] = useState(null);
    const [checklist,setChecklist] = useState({});
    const [technicien,setTechnicien] = useState('');
    const [anomalies,setAnomalies] = useState('');
    const [actions,setActions] = useState('');
    const [error,setError] = useState('');
    const [success,setSuccess] = useState('');
    const [history,setHistory] = useState(null);
    const [busy,setBusy] = useState(false);
    const [loading,setLoading] = useState(true);

    async function load() {
        setLoading(true);

        try {
            const [a,b] = await Promise.all([
                request('/api/controle-technique/attente'),
                request('/api/controle-technique/points')
            ]);

            setRows(a.materiels);
            setConfig(b);

        } catch(e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(()=>{load()},[]);

    function ouvrir(row) {
        setSelected(row);
        setChecklist({});
        setTechnicien('');
        setAnomalies('');
        setActions('');
        setError('');
        setSuccess('');
        setHistory(null);
    }

    async function historique(row) {
        setError('');

        try {
            const data = await request(
                `/api/controle-technique/${row.id}/historique`
            );

            setHistory(data.controles);
            setSelected(null);

        } catch(e) {
            setError(e.message);
        }
    }

    const points = config?.points || [];
    const obligatoires = config?.obligatoires || [];

    const completed = points.filter(p=>checklist[p]).length;

    const nonConforme = Object.values(checklist)
        .includes('non_conforme');

    async function valider(e) {
        e.preventDefault();

        if(!points.length || completed !== points.length) {
            setError('Tous les points doivent être renseignés.');
            return;
        }

        if(nonConforme && !anomalies.trim()) {
            setError('Renseignez les anomalies constatées.');
            return;
        }

        const destination = nonConforme
            ? 'En maintenance'
            : 'En stock';

        if(!window.confirm(
            `Valider le contrôle ? Destination : ${destination}`
        )) return;

        setBusy(true);
        setError('');

        try {
            const data = await request(
                `/api/controle-technique/${selected.id}/valider`,
                {
                    technicien,
                    checklist,
                    anomalies,
                    actions_correctives:actions
                }
            );

            setSuccess(
                `Contrôle enregistré : ${data.resultat} — ${data.statut}`
            );

            setSelected(null);

            await load();

            if(onRefresh) await onRefresh();

        } catch(e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="sc-container">
            <h2>Contrôle technique PC / iPad</h2>

            <div className="sc-kpis">
                <div className="sc-kpi">
                    <span>Équipements à contrôler</span>
                    <strong>{rows.length}</strong>
                </div>

                <div className="sc-kpi">
                    <span>Points de contrôle</span>
                    <strong>{points.length}</strong>
                </div>
            </div>

            {error && <div className="sc-error">{error}</div>}
            {success && <div className="sc-success">{success}</div>}

            <div className="sc-table-wrap">
                <table className="sc-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Marque</th>
                            <th>Numéro de série</th>
                            <th>Statut</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(r=>(
                            <tr key={r.id}>
                                <td>{r.id}</td>
                                <td>{r.pc_marque}</td>
                                <td>{r.pc_sn}</td>
                                <td>{r.statut}</td>
                                <td>
                                    <div className="sc-actions">
                                        <button disabled={busy || !config}
                                            onClick={()=>ouvrir(r)}>
                                            Contrôler
                                        </button>

                                        <button className="sc-secondary"
                                            disabled={busy}
                                            onClick={()=>historique(r)}>
                                            Historique
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}

                        {!rows.length && (
                            <tr>
                                <td colSpan="5">
                                    {loading
                                        ? 'Chargement...'
                                        : error
                                            ? 'Vérifiez la connexion API.'
                                            : 'Aucun équipement en attente.'}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {selected && config && (
                <form className="sc-form" onSubmit={valider}
                    style={{marginTop:20}}>

                    <h3>
                        Contrôle — {selected.pc_marque}
                        {' — '}{selected.pc_sn}
                    </h3>

                    <p>{completed} / {points.length} points renseignés</p>

                    <progress
                        value={completed}
                        max={points.length || 1}
                        style={{width:'100%'}}
                    />

                    <label>Technicien
                        <input required maxLength={150}
                            value={technicien}
                            onChange={e=>setTechnicien(e.target.value)}/>
                    </label>

                    <div className="sc-fields">
                        {points.map((p,i)=>(
                            <label key={p}>
                                {i+1}. {LABELS[p] || p}
                                {obligatoires.includes(p) ? ' *' : ''}

                                <select required
                                    value={checklist[p] || ''}
                                    onChange={e=>setChecklist(c=>({
                                        ...c,[p]:e.target.value
                                    }))}>

                                    <option value="">À vérifier</option>

                                    <option value="conforme">
                                        Conforme
                                    </option>

                                    <option value="non_conforme">
                                        Non conforme
                                    </option>

                                    {!obligatoires.includes(p) && (
                                        <option value="non_applicable">
                                            Non applicable
                                        </option>
                                    )}
                                </select>
                            </label>
                        ))}
                    </div>

                    <label>Anomalies constatées
                        <textarea
                            required={nonConforme}
                            maxLength={5000}
                            value={anomalies}
                            onChange={e=>setAnomalies(e.target.value)}
                        />
                    </label>

                    <label>Actions correctives / observations
                        <textarea
                            maxLength={5000}
                            value={actions}
                            onChange={e=>setActions(e.target.value)}
                        />
                    </label>

                    <p>
                        Destination prévue :
                        {' '}
                        <strong>
                            {completed !== points.length
                                ? 'En attente de validation'
                                : nonConforme
                                    ? 'En maintenance'
                                    : 'En stock'}
                        </strong>
                    </p>

                    <div className="sc-actions">
                        <button disabled={
                            busy || !points.length ||
                            completed !== points.length
                        }>
                            Valider le contrôle
                        </button>

                        <button type="button"
                            disabled={busy}
                            className="sc-secondary"
                            onClick={()=>setSelected(null)}>
                            Annuler
                        </button>
                    </div>
                </form>
            )}

            {history && (
                <div className="sc-form" style={{marginTop:20}}>
                    <h3>Historique des contrôles</h3>

                    {!history.length && <p>Aucun contrôle.</p>}

                    {history.map(h=>(
                        <div className="sc-history" key={h.id}>
                            <strong>{h.resultat}</strong>
                            <p>{h.date_controle} — {h.technicien}</p>
                            <p>{h.anomalies}</p>
                            <p>{h.actions_correctives}</p>
                            <p>
                                {h.statut_avant} → {h.statut_apres}
                            </p>

                            <details>
                                <summary>Points de contrôle</summary>
                                {Object.entries(h.checklist || {}).map(
                                    ([key,value])=>(
                                        <p key={key}>
                                            {LABELS[key] || key} : {value}
                                        </p>
                                    )
                                )}
                            </details>
                        </div>
                    ))}

                    <button onClick={()=>setHistory(null)}>
                        Fermer
                    </button>
                </div>
            )}
        </section>
    );
}
