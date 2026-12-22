import {useEffect,useState} from 'react';
import './ListeAttentePraticiens.css';

const API = '/api/demandes-praticiens';

const today = () => {
    const d = new Date();
    return [
        d.getFullYear(),
        String(d.getMonth()+1).padStart(2,'0'),
        String(d.getDate()).padStart(2,'0')
    ].join('-');
};

const TYPES = [
    'Camera intra-orale',
    'PC portable',
    'iPad',
    'Mesh Wi-Fi',
    'Accessoire',
    'Consommable',
    'Piece de rechange',
    'Autre'
];

const STATUTS = [
    'En attente',
    'En attente de validation',
    'En attente de materiel',
    'Commande',
    'Reception partielle',
    'Recu',
    'Installation planifiee',
    'Installe',
    'Annule'
];

const TRANSITIONS = {
    'En attente':[
        'En attente de validation',
        'En attente de materiel',
        'Commande','Recu','Annule'
    ],
    'En attente de validation':[
        'En attente de materiel',
        'Commande','Recu','Annule'
    ],
    'En attente de materiel':[
        'Commande','Reception partielle',
        'Recu','Annule'
    ],
    'Commande':[
        'Reception partielle','Recu','Annule'
    ],
    'Reception partielle':['Recu','Annule'],
    'Recu':['Installation planifiee','Annule'],
    'Installation planifiee':['Recu','Installe','Annule'],
    'Installe':[],
    'Annule':[]
};

const LABELS = {
    'Commande':'Commandé',
    'Recu':'Reçu',
    'Reception partielle':'Réception partielle',
    'Installation planifiee':'Installation planifiée',
    'Installe':'Installé',
    'Annule':'Annulé',
    'En attente de materiel':'En attente de matériel'
};

const label = value => LABELS[value] || value;

const itemVide = () => ({
    type_materiel:'Camera intra-orale',
    marque:'',
    modele:'',
    quantite:1,
    remarque:''
});

const formVide = () => ({
    praticien:'',
    cabinet:'',
    telephone:'',
    email:'',
    adresse:'',
    code_postal:'',
    ville:'',
    region:'',
    commercial:'',
    technicien:'',
    fournisseur:'',
    priorite:'Normale',
    date_demande:today(),
    date_reception_prevue:'',
    date_installation_prevue:'',
    remarque:'',
    intervenant:'',
    materiels:[itemVide()]
});

async function request(url,method='GET',body) {

    const options = {method};

    if(body !== undefined) {
        options.headers = {
            'Content-Type':'application/json'
        };
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url,options);

    const data = await response.json();

    if(!response.ok) {
        throw new Error(
            data.error || `Erreur ${response.status}`
        );
    }

    return data;
}

export default function ListeAttentePraticiens({
    materiels=[],
    onRefresh
}) {

    const [rows,setRows] = useState([]);
    const [stats,setStats] = useState({});
    const [query,setQuery] = useState('');
    const [filtre,setFiltre] = useState('actives');
    const [priorite,setPriorite] = useState('');
    const [form,setForm] = useState(formVide);
    const [editing,setEditing] = useState(null);
    const [showForm,setShowForm] = useState(false);
    const [detail,setDetail] = useState(null);
    const [operation,setOperation] = useState(null);
    const [busy,setBusy] = useState(false);
    const [loading,setLoading] = useState(true);
    const [error,setError] = useState('');
    const [success,setSuccess] = useState('');

    async function load() {

        setLoading(true);

        try {

            const [liste,kpi] = await Promise.all([
                request(API),
                request(`${API}/statistiques`)
            ]);

            setRows(liste.demandes);
            setStats(kpi);

        } catch(e) {

            setError(e.message);

        } finally {

            setLoading(false);
        }
    }

    useEffect(()=>{load()},[]);

    function set(key,value) {
        setForm(old=>({...old,[key]:value}));
    }

    function setItem(index,key,value) {

        setForm(old=>({
            ...old,
            materiels:old.materiels.map((item,i)=>
                i===index
                    ? {...item,[key]:value}
                    : item
            )
        }));
    }

    function nouveau() {
        setForm(formVide());
        setEditing(null);
        setShowForm(true);
        setDetail(null);
        setOperation(null);
        setError('');
        setSuccess('');
    }

    function modifier(row) {

        setEditing(row);

        setForm({
            ...formVide(),
            ...Object.fromEntries(
                Object.entries(row).map(
                    ([k,v])=>[k,v ?? '']
                )
            ),
            intervenant:'',
            materiels:row.materiels.map(item=>({
                ...item,
                marque:item.marque || '',
                modele:item.modele || '',
                remarque:item.remarque || ''
            }))
        });

        setShowForm(true);
        setDetail(null);
        setOperation(null);
        setError('');
    }

    const editableItems = !editing ||
        [
            'En attente',
            'En attente de validation',
            'En attente de materiel'
        ].includes(editing.statut);

    async function save(e) {

        e.preventDefault();

        if(busy) return;

        setBusy(true);
        setError('');
        setSuccess('');

        const data = {};

        [
            'praticien','cabinet','telephone',
            'email','adresse','code_postal',
            'ville','region','commercial',
            'technicien','fournisseur','priorite',
            'date_reception_prevue',
            'date_installation_prevue',
            'remarque','intervenant'
        ].forEach(k=>data[k]=form[k]);

        if(!editing) {
            data.date_demande = form.date_demande;
        }

        if(editableItems) {
            data.materiels = form.materiels.map(item=>({
                type_materiel:item.type_materiel,
                marque:item.marque,
                modele:item.modele,
                quantite:Number(item.quantite),
                remarque:item.remarque
            }));
        }

        try {

            const result = await request(
                editing ? `${API}/${editing.id}` : API,
                editing ? 'PUT' : 'POST',
                data
            );

            setSuccess(
                editing
                    ? 'Demande modifiée.'
                    : `Demande ${result.numero_demande} créée.`
            );

            setShowForm(false);
            setEditing(null);

            await load();

            if(onRefresh) await onRefresh();

        } catch(e) {

            setError(e.message);

        } finally {

            setBusy(false);
        }
    }

    async function voir(row) {

        try {

            setError('');
            setShowForm(false);
            setOperation(null);

            setDetail(
                await request(`${API}/${row.id}`)
            );

        } catch(e) {

            setError(e.message);
        }
    }

    function changer(row) {

        setShowForm(false);
        setDetail(null);
        setError('');
        setSuccess('');

        setOperation({
            row,
            statut:TRANSITIONS[row.statut]?.[0] || '',
            date:today(),
            intervenant:'',
            technicien:row.technicien || '',
            commentaire:''
        });
    }

    async function saveStatut(e) {

        e.preventDefault();

        if(busy || !operation) return;

        if(!window.confirm(
            `Confirmer le statut ${label(operation.statut)} ?`
        )) return;

        setBusy(true);
        setError('');

        try {

            await request(
                `${API}/${operation.row.id}/statut`,
                'POST',
                {
                    statut:operation.statut,
                    date:operation.date,
                    intervenant:operation.intervenant,
                    technicien:operation.technicien,
                    commentaire:operation.commentaire
                }
            );

            setSuccess('Statut mis à jour.');
            setOperation(null);

            await load();

            if(onRefresh) await onRefresh();

        } catch(e) {

            setError(e.message);

        } finally {

            setBusy(false);
        }
    }

    const cabinets = [...new Set(
        materiels
            .filter(m=>m.categorie==='deploye')
            .map(m=>m.cabinet)
            .filter(Boolean)
    )].sort();

    const filtered = rows.filter(row=>{

        if(
            filtre==='actives' &&
            ['Installe','Annule'].includes(row.statut)
        ) return false;

        if(
            !['actives','toutes'].includes(filtre) &&
            row.statut!==filtre
        ) return false;

        if(priorite && row.priorite!==priorite) {
            return false;
        }

        const text = [
            row.numero_demande,
            row.praticien,
            row.cabinet,
            row.telephone,
            row.email,
            row.region,
            row.commercial,
            row.technicien,
            ...row.materiels.map(m=>
                `${m.type_materiel} ${m.marque || ''} ${m.modele || ''}`
            )
        ].join(' ').toLowerCase();

        return text.includes(query.toLowerCase());
    });

    const fields = [
        ['praticien','Nom du praticien'],
        ['cabinet','Cabinet / Centre'],
        ['telephone','Téléphone'],
        ['email','E-mail'],
        ['adresse','Adresse'],
        ['code_postal','Code postal'],
        ['ville','Ville'],
        ['region','Région'],
        ['commercial','Commercial'],
        ['technicien','Technicien'],
        ['fournisseur','Fournisseur']
    ];

    const kpis = [
        ['attente','Demandes ouvertes'],
        ['commandes','Matériel commandé'],
        ['receptions_partielles','Réceptions partielles'],
        ['recus','Matériel reçu'],
        ['planifies','Installations prévues'],
        ['installes','Installations terminées'],
        ['urgents','Demandes urgentes'],
        ['attente_longue','Attente supérieure à 15 j']
    ];

    return (
        <main className="lap-container">

            <header className="lap-header">
                <div>
                    <h1>Liste d'attente praticiens</h1>
                    <p>
                        Demandes de matériel, réception
                        et installation.
                    </p>
                </div>

                <button onClick={nouveau} disabled={busy}>
                    + Nouvelle demande
                </button>
            </header>

            <div className="lap-kpis">
                {kpis.map(([key,title])=>(
                    <div className="lap-kpi" key={key}>
                        <span>{title}</span>
                        <strong>{stats[key] ?? 0}</strong>
                    </div>
                ))}
            </div>

            {error && (
                <div className="lap-error">{error}</div>
            )}

            {success && (
                <div className="lap-success">{success}</div>
            )}

            {showForm && (
                <form className="lap-panel" onSubmit={save}>

                    <h2>
                        {editing
                            ? `Modifier ${editing.numero_demande}`
                            : 'Nouvelle demande praticien'}
                    </h2>

                    <div className="lap-grid">

                        {fields.map(([key,title])=>(
                            <label key={key}>
                                {title}

                                <input
                                    required={[
                                        'praticien','cabinet'
                                    ].includes(key)}
                                    type={key==='email'
                                        ? 'email':'text'}
                                    list={key==='cabinet'
                                        ? 'lap-cabinets':undefined}
                                    value={form[key] || ''}
                                    onChange={e=>set(
                                        key,e.target.value
                                    )}
                                />
                            </label>
                        ))}

                        <datalist id="lap-cabinets">
                            {cabinets.map(c=>(
                                <option key={c} value={c}/>
                            ))}
                        </datalist>

                        <label>
                            Priorité

                            <select
                                value={form.priorite}
                                onChange={e=>set(
                                    'priorite',e.target.value
                                )}
                            >
                                <option>Normale</option>
                                <option>Haute</option>
                                <option>Urgente</option>
                            </select>
                        </label>

                        {[
                            ['date_demande','Date de demande'],
                            ['date_reception_prevue','Réception prévue'],
                            ['date_installation_prevue','Installation prévue']
                        ].map(([key,title])=>(
                            <label key={key}>
                                {title}

                                <input
                                    type="date"
                                    disabled={
                                        !!editing &&
                                        key==='date_demande'
                                    }
                                    required={key==='date_demande'}
                                    value={form[key] || ''}
                                    onChange={e=>set(
                                        key,e.target.value
                                    )}
                                />
                            </label>
                        ))}

                    </div>

                    <h3>Matériel demandé</h3>

                    {form.materiels.map((item,index)=>(
                        <div className="lap-item" key={index}>

                            <label>
                                Type

                                <select
                                    disabled={!editableItems}
                                    value={item.type_materiel}
                                    onChange={e=>setItem(
                                        index,
                                        'type_materiel',
                                        e.target.value
                                    )}
                                >
                                    {TYPES.map(t=>(
                                        <option key={t} value={t}>
                                            {t}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                Marque

                                <input
                                    disabled={!editableItems}
                                    value={item.marque}
                                    onChange={e=>setItem(
                                        index,'marque',
                                        e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Modèle

                                <input
                                    disabled={!editableItems}
                                    value={item.modele}
                                    onChange={e=>setItem(
                                        index,'modele',
                                        e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Quantité

                                <input
                                    disabled={!editableItems}
                                    type="number"
                                    min="1"
                                    max="10000"
                                    required
                                    value={item.quantite}
                                    onChange={e=>setItem(
                                        index,'quantite',
                                        e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Remarque

                                <input
                                    disabled={!editableItems}
                                    value={item.remarque}
                                    onChange={e=>setItem(
                                        index,'remarque',
                                        e.target.value
                                    )}
                                />
                            </label>

                            {editableItems && (
                                <button
                                    type="button"
                                    className="lap-secondary"
                                    disabled={
                                        form.materiels.length===1
                                    }
                                    onClick={()=>setForm(old=>({
                                        ...old,
                                        materiels:old.materiels
                                            .filter((_,i)=>i!==index)
                                    }))}
                                >
                                    Retirer
                                </button>
                            )}

                        </div>
                    ))}

                    {editableItems && (
                        <button
                            type="button"
                            onClick={()=>setForm(old=>({
                                ...old,
                                materiels:[
                                    ...old.materiels,
                                    itemVide()
                                ]
                            }))}
                        >
                            + Ajouter du matériel
                        </button>
                    )}

                    <div className="lap-grid lap-bottom">

                        <label>
                            Remarques générales

                            <textarea
                                value={form.remarque}
                                onChange={e=>set(
                                    'remarque',e.target.value
                                )}
                            />
                        </label>

                        <label>
                            Demande enregistrée par

                            <input
                                required
                                value={form.intervenant}
                                onChange={e=>set(
                                    'intervenant',e.target.value
                                )}
                            />
                        </label>

                    </div>

                    <div className="lap-actions">

                        <button disabled={busy}>
                            {busy
                                ? 'Enregistrement...'
                                : 'Enregistrer'}
                        </button>

                        <button
                            type="button"
                            className="lap-secondary"
                            disabled={busy}
                            onClick={()=>setShowForm(false)}
                        >
                            Annuler
                        </button>

                    </div>

                </form>
            )}

            {operation && (
                <form
                    className="lap-panel"
                    onSubmit={saveStatut}
                >

                    <h2>
                        Suivi {operation.row.numero_demande}
                    </h2>

                    <p>
                        Statut actuel :
                        {' '}{label(operation.row.statut)}
                    </p>

                    <div className="lap-grid">

                        <label>
                            Nouveau statut

                            <select
                                value={operation.statut}
                                onChange={e=>setOperation(old=>({
                                    ...old,
                                    statut:e.target.value
                                }))}
                            >
                                {(TRANSITIONS[
                                    operation.row.statut
                                ] || []).map(s=>(
                                    <option key={s} value={s}>
                                        {label(s)}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Date

                            <input
                                required
                                type="date"
                                value={operation.date}
                                onChange={e=>setOperation(old=>({
                                    ...old,date:e.target.value
                                }))}
                            />
                        </label>

                        <label>
                            Intervenant

                            <input
                                required
                                value={operation.intervenant}
                                onChange={e=>setOperation(old=>({
                                    ...old,
                                    intervenant:e.target.value
                                }))}
                            />
                        </label>

                        {operation.statut===
                            'Installation planifiee' && (
                            <label>
                                Technicien

                                <input
                                    required
                                    value={operation.technicien}
                                    onChange={e=>setOperation(old=>({
                                        ...old,
                                        technicien:e.target.value
                                    }))}
                                />
                            </label>
                        )}

                        <label>
                            Commentaire obligatoire

                            <textarea
                                required
                                value={operation.commentaire}
                                onChange={e=>setOperation(old=>({
                                    ...old,
                                    commentaire:e.target.value
                                }))}
                            />
                        </label>

                    </div>

                    {operation.statut==='Installe' && (
                        <p className="lap-warning">
                            Ce statut confirme le suivi administratif.
                            Effectuez aussi l'affectation réelle
                            dans le module Parc actif.
                        </p>
                    )}

                    <div className="lap-actions">

                        <button disabled={busy}>
                            Confirmer
                        </button>

                        <button
                            type="button"
                            className="lap-secondary"
                            disabled={busy}
                            onClick={()=>setOperation(null)}
                        >
                            Annuler
                        </button>

                    </div>

                </form>
            )}

            {detail && (
                <section className="lap-panel">

                    <div className="lap-header">

                        <h2>{detail.numero_demande}</h2>

                        <button
                            className="lap-secondary"
                            onClick={()=>setDetail(null)}
                        >
                            Fermer
                        </button>

                    </div>

                    <div className="lap-grid">

                        {[
                            ...fields,
                            ['statut','Statut'],
                            ['priorite','Priorité'],
                            ['date_demande','Date de demande'],
                            ['date_commande','Date de commande'],
                            ['date_reception_prevue','Réception prévue'],
                            ['date_reception_reelle','Réception réelle'],
                            ['date_installation_prevue','Installation prévue'],
                            ['date_installation_reelle','Installation réelle'],
                            ['remarque','Remarques']
                        ].map(([key,title])=>(
                            <div key={key} className="lap-info">
                                <span>{title}</span>
                                <strong>
                                    {label(detail[key]) || '—'}
                                </strong>
                            </div>
                        ))}

                    </div>

                    <h3>Matériel demandé</h3>

                    <div className="lap-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Type</th>
                                    <th>Marque</th>
                                    <th>Modèle</th>
                                    <th>Quantité</th>
                                    <th>Remarque</th>
                                </tr>
                            </thead>
                            <tbody>
                                {detail.materiels.map(m=>(
                                    <tr key={m.id}>
                                        <td>{m.type_materiel}</td>
                                        <td>{m.marque || '—'}</td>
                                        <td>{m.modele || '—'}</td>
                                        <td>{m.quantite}</td>
                                        <td>{m.remarque || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <h3>Historique de la demande</h3>

                    {detail.historique.map(h=>(
                        <div className="lap-history" key={h.id}>

                            <strong>{h.action}</strong>

                            <span>
                                {h.date_mouvement}
                                {' — '}{h.intervenant}
                            </span>

                            <p>
                                {label(h.statut_avant) || 'Création'}
                                {' → '}
                                {label(h.statut_apres)}
                            </p>

                            {h.action==='Modification' ? (
                                <details>
                                    <summary>
                                        Détails des modifications
                                    </summary>
                                    <pre>{h.commentaire}</pre>
                                </details>
                            ) : (
                                <p>{h.commentaire}</p>
                            )}

                        </div>
                    ))}

                </section>
            )}

            <section className="lap-panel">

                <div className="lap-toolbar">

                    <input
                        placeholder="Praticien, cabinet, matériel..."
                        value={query}
                        onChange={e=>setQuery(e.target.value)}
                    />

                    <select
                        value={filtre}
                        onChange={e=>setFiltre(e.target.value)}
                    >
                        <option value="actives">
                            Demandes ouvertes
                        </option>

                        <option value="toutes">
                            Toutes les demandes
                        </option>

                        {STATUTS.map(s=>(
                            <option key={s} value={s}>
                                {label(s)}
                            </option>
                        ))}
                    </select>

                    <select
                        value={priorite}
                        onChange={e=>setPriorite(e.target.value)}
                    >
                        <option value="">
                            Toutes les priorités
                        </option>
                        <option>Normale</option>
                        <option>Haute</option>
                        <option>Urgente</option>
                    </select>

                    <button
                        className="lap-secondary"
                        onClick={load}
                    >
                        Actualiser
                    </button>

                </div>

                <p>{filtered.length} demande(s)</p>

                <div className="lap-scroll">

                    <table>

                        <thead>
                            <tr>
                                <th>N° demande</th>
                                <th>Praticien / Cabinet</th>
                                <th>Matériel demandé</th>
                                <th>Région</th>
                                <th>Priorité</th>
                                <th>Demande</th>
                                <th>Attente</th>
                                <th>Statut</th>
                                <th>Installation prévue</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>

                            {filtered.map(row=>{

                                const jours = Number(
                                    row.jours_attente
                                );

                                const ferme = [
                                    'Installe','Annule'
                                ].includes(row.statut);

                                return (
                                    <tr key={row.id}>

                                        <td>
                                            <strong>
                                                {row.numero_demande}
                                            </strong>
                                        </td>

                                        <td>
                                            <strong>
                                                {row.praticien}
                                            </strong>
                                            <small>{row.cabinet}</small>
                                            <small>{row.telephone}</small>
                                        </td>

                                        <td>
                                            {row.materiels.map(m=>(
                                                <small key={m.id}>
                                                    {m.quantite} ×
                                                    {' '}{m.type_materiel}
                                                    {' '}{m.marque}
                                                    {' '}{m.modele}
                                                </small>
                                            ))}
                                        </td>

                                        <td>{row.region || '—'}</td>

                                        <td>
                                            <span className={
                                                row.priorite==='Urgente'
                                                    ? 'lap-red'
                                                    : row.priorite==='Haute'
                                                        ? 'lap-orange'
                                                        : 'lap-neutral'
                                            }>
                                                {row.priorite}
                                            </span>
                                        </td>

                                        <td>{row.date_demande}</td>

                                        <td>
                                            <span className={
                                                ferme
                                                    ? 'lap-neutral'
                                                    : jours>15
                                                        ? 'lap-red'
                                                        : jours>7
                                                            ? 'lap-orange'
                                                            : 'lap-green'
                                            }>
                                                {jours} j
                                            </span>
                                        </td>

                                        <td>{label(row.statut)}</td>

                                        <td>
                                            {row.date_installation_prevue
                                                || '—'}
                                        </td>

                                        <td>
                                            <div className="lap-actions">

                                                <button
                                                    onClick={()=>voir(row)}
                                                >
                                                    Fiche
                                                </button>

                                                {!ferme && (
                                                    <>
                                                        <button
                                                            className="lap-secondary"
                                                            onClick={()=>modifier(row)}
                                                        >
                                                            Modifier
                                                        </button>

                                                        <button
                                                            onClick={()=>changer(row)}
                                                        >
                                                            Suivi
                                                        </button>
                                                    </>
                                                )}

                                            </div>
                                        </td>

                                    </tr>
                                );
                            })}

                            {!filtered.length && (
                                <tr>
                                    <td colSpan="10"
                                        className="lap-empty">
                                        {loading
                                            ? 'Chargement...'
                                            : 'Aucune demande correspondante.'}
                                    </td>
                                </tr>
                            )}

                        </tbody>

                    </table>

                </div>

            </section>

        </main>
    );
}
