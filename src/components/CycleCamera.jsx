import {useEffect,useState} from 'react';
import './CycleCamera.css';

const API = '/api/cycle-camera';

async function request(url,body) {

    const options = body === undefined ? {} : {
        method:'POST',
        headers:{
            'Content-Type':'application/json'
        },
        body:JSON.stringify(body)
    };

    const response = await fetch(url,options);

    const data = await response.json();

    if(!response.ok) {
        throw new Error(
            data.error || `Erreur ${response.status}`
        );
    }

    return data;
}

const vide = () => ({
    technicien:'',
    motif:'',
    etat_physique:'',
    camera_recue:false,
    pc_recu:false,
    pc_historique_recu:false,
    accessoires_recus:false,
    etats_accessoires:{},
    anomalies:'',
    actions_correctives:'',
    checklist:{}
});

export default function CycleCamera({
    materiels=[],
     onRefresh,
     initialCamera=null,
     onInitialCameraConsumed
    }) {

    const [mode,setMode] = useState('restitution');
    const [selected,setSelected] = useState(null);
    const [form,setForm] = useState(vide);
    const [points,setPoints] = useState({});
    const [facultatifs,setFacultatifs] = useState([]);
    const [complements,setComplements] = useState(null);
    const [history,setHistory] = useState(null);
    const [query,setQuery] = useState('');
    const [busy,setBusy] = useState(false);
    const [error,setError] = useState('');
    const [success,setSuccess] = useState('');

    useEffect(()=>{

        request(`${API}/points`)
            .then(data=>{
                setPoints(data.points);
                setFacultatifs(data.facultatifs);
            })
            .catch(e=>setError(e.message));

    },[]);

    useEffect(()=>{
        if(!initialCamera)return;

        if(initialCamera.categorie!=='deploye'){
            setError('Cette camera nest plus deployee.');
            onInitialCameraConsumed?.();
            return;
        }

        if(mode!=='restitution'){
            setMode('restitution');
            return;
        }

        ouvrir(initialCamera);
        onInitialCameraConsumed?.();

    },[initialCamera,mode]);

    function set(key,value){

        setForm(old=>({
            ...old,
            [key]:value
        }));
    }

    function changerMode(value) {

        setMode(value);
        setSelected(null);
        setHistory(null);
        setComplements(null);
        setQuery('');
        setError('');
        setSuccess('');
    }

    async function ouvrir(m) {

        setForm(vide());
        setSelected(null);
        setComplements(null);
        setHistory(null);
        setError('');
        setSuccess('');

        try {

            if(mode==='restitution') {

                const data = await request(
                    `/api/materiels/${m.id}/complements`
                );

                setComplements(data);
            }

            setSelected(m);

        } catch(e) {

            setError(e.message);
        }
    }

    async function historique(m) {

        setSelected(null);
        setError('');

        try {

            const data = await request(
                `${API}/${m.id}/historique`
            );

            setHistory({
                materiel:m,
                controles:data.controles
            });

        } catch(e) {

            setError(e.message);
        }
    }

    async function save(e) {

        e.preventDefault();

        if(busy || !selected) return;

        if(!window.confirm(
            mode==='restitution'
                ? 'Confirmer la restitution physique ?'
                : 'Confirmer le resultat du controle ?'
        )) return;

        setBusy(true);
        setError('');
        setSuccess('');

        try {

            const action = mode==='restitution'
                ? 'restituer'
                : 'controler';

            const result = await request(
                `${API}/${selected.id}/${action}`,
                form
            );

            setSuccess(
                mode==='restitution'
                    ? 'Camera restituee. Controle obligatoire.'
                    : `Controle termine : ${result.resultat}.`
            );

            setSelected(null);
            setComplements(null);

            if(onRefresh) await onRefresh();

        } catch(e) {

            setError(e.message);

        } finally {

            setBusy(false);
        }
    }

    const cameras = materiels.filter(m=>
        ['deploye','stock_camera'].includes(m.categorie)
    );

    const deployees = cameras.filter(m=>
        m.categorie==='deploye'
    );

    const attente = cameras.filter(m=>
        m.categorie==='stock_camera' &&
        m.statut==='À contrôler'
    );

    const maintenance = cameras.filter(m=>
        m.categorie==='stock_camera' &&
        m.statut==='En maintenance'
    );

    const rows = (
        mode==='restitution'
            ? deployees
            : mode==='controle'
                ? [...attente,...maintenance]
                : cameras
    ).filter(m=>
        [
            m.cabinet,
            m.cameraSn,
            m.cameraModele,
            m.marque,
            m.statut
        ].join(' ').toLowerCase()
            .includes(query.toLowerCase())
    );

    const accessoires = complements?.accessoires || [];

    const pcHistorique = selected &&
        !selected.pcAssocie &&
        (
            selected.pcSn ||
            selected.pcMarque
        );

    const nonConforme = Object.values(
        form.checklist
    ).includes('non_conforme');

    return (
        <section className="cyc">

            <h2>Restitutions et controle des cameras</h2>

            <div className="cyc-kpis">

                {[
                    ['Cameras deployees',deployees.length],
                    ['A controler',attente.length],
                    ['En maintenance',maintenance.length]
                ].map(([label,n])=>(
                    <div key={label}>
                        <span>{label}</span>
                        <strong>{n}</strong>
                    </div>
                ))}

            </div>

            <div className="cyc-actions">

                {[
                    ['restitution','Restituer une camera'],
                    ['controle','Controle technique'],
                    ['historique','Historique des controles']
                ].map(([key,label])=>(
                    <button
                        key={key}
                        disabled={busy}
                        className={
                            mode===key
                                ? 'cyc-active'
                                : 'cyc-secondary'
                        }
                        onClick={()=>changerMode(key)}
                    >
                        {label}
                    </button>
                ))}

            </div>

            {error && (
                <div className="cyc-error">{error}</div>
            )}

            {success && (
                <div className="cyc-success">{success}</div>
            )}

            {selected && (

                <form
                    className="cyc-panel"
                    onSubmit={save}
                >

                    <h3>
                        {selected.cameraModele}
                        {' — '}{selected.cameraSn}
                    </h3>

                    <p>{selected.cabinet}</p>

                    <label>
                        Technicien responsable

                        <input
                            required
                            maxLength={150}
                            value={form.technicien}
                            onChange={e=>set(
                                'technicien',e.target.value
                            )}
                        />
                    </label>

                    {mode==='restitution' ? (

                        <>

                            <label>
                                Motif de restitution

                                <textarea
                                    required
                                    maxLength={2000}
                                    value={form.motif}
                                    onChange={e=>set(
                                        'motif',e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Etat physique de la camera

                                <select
                                    required
                                    value={form.etat_physique}
                                    onChange={e=>set(
                                        'etat_physique',
                                        e.target.value
                                    )}
                                >
                                    <option value="">
                                        Selectionner
                                    </option>
                                    <option>Neuf</option>
                                    <option>Bon etat</option>
                                    <option>Etat moyen</option>
                                    <option>Endommage</option>
                                    <option>En panne</option>
                                </select>
                            </label>

                            <label className="cyc-check">

                                <input
                                    required
                                    type="checkbox"
                                    checked={form.camera_recue}
                                    onChange={e=>set(
                                        'camera_recue',
                                        e.target.checked
                                    )}
                                />

                                Camera physiquement recue

                            </label>

                            {selected.pcAssocie && (

                                <label className="cyc-check">

                                    <input
                                        required
                                        type="checkbox"
                                        checked={form.pc_recu}
                                        onChange={e=>set(
                                            'pc_recu',
                                            e.target.checked
                                        )}
                                    />

                                    PC recu :
                                    {' '}
                                    {selected.pcAssocie.pcSn}

                                </label>
                            )}

                            {pcHistorique && (

                                <label className="cyc-check">

                                    <input
                                        required
                                        type="checkbox"
                                        checked={
                                            form.pc_historique_recu
                                        }
                                        onChange={e=>set(
                                            'pc_historique_recu',
                                            e.target.checked
                                        )}
                                    />

                                    PC de la fiche recu :
                                    {' '}{selected.pcSn ||
                                        selected.pcMarque}

                                </label>
                            )}

                            {accessoires.length>0 && (

                                <>

                                    <h3>Accessoires associes</h3>

                                    {accessoires.map(a=>(
                                        <label key={a.id}>

                                            {a.numero_interne}
                                            {' — '}{a.designation}

                                            <select
                                                required
                                                value={
                                                    form.etats_accessoires[
                                                        a.id
                                                    ] || ''
                                                }
                                                onChange={e=>{

                                                    const value =
                                                        e.target.value;

                                                    setForm(old=>({
                                                        ...old,
                                                        etats_accessoires:{
                                                            ...old.etats_accessoires,
                                                            [a.id]:value
                                                        }
                                                    }));
                                                }}
                                            >
                                                <option value="">
                                                    Etat au retour
                                                </option>
                                                <option>Bon etat</option>
                                                <option>Etat moyen</option>
                                                <option>Endommage</option>
                                                <option>En panne</option>
                                            </select>

                                        </label>
                                    ))}

                                    <label className="cyc-check">

                                        <input
                                            required
                                            type="checkbox"
                                            checked={
                                                form.accessoires_recus
                                            }
                                            onChange={e=>set(
                                                'accessoires_recus',
                                                e.target.checked
                                            )}
                                        />

                                        Tous les accessoires
                                        ci-dessus sont recus

                                    </label>

                                </>
                            )}

                            <p className="cyc-warning">
                                Le materiel restitue sera place
                                en statut A controler.
                            </p>

                        </>

                    ) : (

                        <>

                            <h3>Checklist technique</h3>

                            <div className="cyc-grid">

                                {Object.entries(points)
                                    .map(([key,label])=>(

                                    <label key={key}>

                                        {label}

                                        <select
                                            required
                                            value={
                                                form.checklist[key]
                                                || ''
                                            }
                                            onChange={e=>{

                                                const value =
                                                    e.target.value;

                                                setForm(old=>({
                                                    ...old,
                                                    checklist:{
                                                        ...old.checklist,
                                                        [key]:value
                                                    }
                                                }));
                                            }}
                                        >
                                            <option value="">
                                                Non verifie
                                            </option>

                                            <option value="conforme">
                                                Conforme
                                            </option>

                                            <option value="non_conforme">
                                                Non conforme
                                            </option>

                                            {facultatifs.includes(key) && (
                                                <option value="non_applicable">
                                                    Non applicable
                                                </option>
                                            )}

                                        </select>

                                    </label>

                                ))}

                            </div>

                            <label>
                                Anomalies constatees

                                <textarea
                                    required={nonConforme}
                                    maxLength={5000}
                                    value={form.anomalies}
                                    onChange={e=>set(
                                        'anomalies',e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Actions correctives

                                <textarea
                                    maxLength={5000}
                                    value={form.actions_correctives}
                                    onChange={e=>set(
                                        'actions_correctives',
                                        e.target.value
                                    )}
                                />
                            </label>

                            <p className="cyc-warning">

                                {nonConforme
                                    ? 'Non conforme : maintien en maintenance.'
                                    : 'Remise en stock uniquement apres validation complete.'}

                            </p>

                        </>
                    )}

                    <div className="cyc-actions">

                        <button disabled={busy}>

                            {busy
                                ? 'Enregistrement...'
                                : 'Confirmer'}

                        </button>

                        <button
                            type="button"
                            disabled={busy}
                            className="cyc-secondary"
                            onClick={()=>setSelected(null)}
                        >
                            Annuler
                        </button>

                    </div>

                </form>

            )}

            {history && (

                <div className="cyc-panel">

                    <h3>
                        Historique :
                        {' '}{history.materiel.cameraSn}
                    </h3>

                    <button
                        className="cyc-secondary"
                        onClick={()=>setHistory(null)}
                    >
                        Fermer
                    </button>

                    {!history.controles.length && (
                        <p>Aucun controle enregistre.</p>
                    )}

                    {history.controles.map(h=>(
                        <div
                            className="cyc-history"
                            key={h.id}
                        >
                            <strong>{h.resultat}</strong>

                            <p>
                                {h.date_controle}
                                {' — '}{h.technicien}
                            </p>

                            <p>
                                {h.statut_avant}
                                {' → '}{h.statut_apres}
                            </p>

                            <p>{h.anomalies}</p>

                            <p>{h.actions_correctives}</p>

                            <details>
                                <summary>
                                    Checklist complete
                                </summary>
                                <pre>{h.checklist}</pre>
                            </details>

                        </div>
                    ))}

                </div>

            )}

            <input
                className="cyc-search"
                placeholder="Cabinet, modele, numero de serie..."
                value={query}
                onChange={e=>setQuery(e.target.value)}
            />

            <div className="cyc-scroll">

                <table>

                    <thead>
                        <tr>
                            <th>Cabinet</th>
                            <th>Modele</th>
                            <th>S/N camera</th>
                            <th>S/N PC</th>
                            <th>Statut</th>
                            <th>Action</th>
                        </tr>
                    </thead>

                    <tbody>

                        {rows.map(m=>(
                            <tr key={m.id}>

                                <td>{m.cabinet || '—'}</td>

                                <td>{m.cameraModele || '—'}</td>

                                <td>{m.cameraSn || '—'}</td>

                                <td>
                                    {m.pcAssocie?.pcSn ||
                                     m.pcSn || '—'}
                                </td>

                                <td>{m.statut || '—'}</td>

                                <td>
                                    <button
                                        disabled={busy}
                                        onClick={()=>
                                            mode==='historique'
                                                ? historique(m)
                                                : ouvrir(m)
                                        }
                                    >
                                        {mode==='restitution'
                                            ? 'Restituer'
                                            : mode==='controle'
                                                ? 'Controler'
                                                : 'Historique'}
                                    </button>
                                </td>

                            </tr>
                        ))}

                        {!rows.length && (
                            <tr>
                                <td colSpan="6">
                                    Aucun materiel correspondant.
                                </td>
                            </tr>
                        )}

                    </tbody>

                </table>

            </div>

        </section>
    );
}
