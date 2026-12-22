import { useState, useEffect } from 'react';
import './StockComplementaire.css';

async function request(url, method = 'GET', body) {
    const response = await fetch(url, {
        method,
        ...(body ? {
            headers: {'Content-Type':'application/json'},
            body: JSON.stringify(body)
        } : {})
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || `Erreur ${response.status}`);
    }

    return data;
}

const TYPES = [
    'Câble caméra',
    'Chargeur',
    'Adaptateur secteur',
    'Station de recharge',
    'Support caméra',
    'Chariot',
    'Dongle',
    'Batterie',
    'Kit calibration',
    'Kit photogrammétrie',
    'Mallette',
    'Mesh Wi-Fi',
    'Hub USB',
    'Autre'
];

const EMPTY = {
    designation:'',
    type_accessoire:'Câble caméra',
    marque:'',
    modele:'',
    compatibilite:'',
    fournisseur:'',
    prix:'',
    emplacement:'Laboratoire Smile stock',
    remarque:'',
    reutilisable:false
};

export default function StockComplementaire({
    mode,
    materiels = []
}) {
    const accessoire = mode === 'accessoires';

    const categorie = mode === 'pieces'
        ? 'Piece de rechange'
        : 'Consommable';

    const endpoint = accessoire
        ? '/api/accessoires'
        : '/api/consommables';

    const [rows,setRows] = useState([]);
    const [form,setForm] = useState({...EMPTY});
    const [showForm,setShowForm] = useState(false);
    const [editing,setEditing] = useState(null);
    const [selected,setSelected] = useState(null);
    const [action,setAction] = useState('');
    const [history,setHistory] = useState(null);
    const [query,setQuery] = useState('');
    const [error,setError] = useState('');
    const [success,setSuccess] = useState('');
    const [busy,setBusy] = useState(false);
    const [loading,setLoading] = useState(true);

    const [operation,setOperation] = useState({
        technicien:'',
        motif:'',
        etat:'Bon état',
        camera_id:'',
        quantite:1,
        type_mouvement:'Entree',
        conforme:true,
        compatibilite_verifiee:false
    });

    const cameras = materiels.filter(
        m => m.categorie === 'deploye'
    );

    async function load() {
        setLoading(true);

        try {
            const data = await request(endpoint);

            setRows(
                accessoire
                ? data.accessoires
                : data.consommables.filter(
                    x => x.categorie === categorie
                )
            );

        } catch(e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        load();
    },[mode]);

    const set = key => e => setForm(
        f => ({...f,[key]:e.target.value})
    );

    const op = key => e => setOperation(
        f => ({...f,[key]:e.target.value})
    );

    function nouveau() {
        setForm({...EMPTY});
        setEditing(null);
        setSelected(null);
        setHistory(null);
        setShowForm(true);
        setError('');
    }

    function modifier(row) {
        setForm({
            ...EMPTY,
            ...Object.fromEntries(
                Object.keys(EMPTY)
                    .filter(k => row[k] !== undefined)
                    .map(k => [k,row[k] ?? ''])
            ),
            prix:accessoire ? (row.prix_achat ?? '') : (row.prix_unitaire ?? '')
        });

        setEditing(row.id);
        setSelected(null);
        setHistory(null);
        setShowForm(true);
    }

    async function save(e) {
        e.preventDefault();
        setBusy(true);
        setError('');
        setSuccess('');

        try {
            const common = {
                designation:form.designation,
                marque:form.marque,
                modele:form.modele,
                compatibilite:form.compatibilite,
                fournisseur:form.fournisseur,
                emplacement:form.emplacement,
                remarque:form.remarque
            };

            const body = accessoire ? {
                ...common,
                type_accessoire:form.type_accessoire,
                prix_achat:form.prix
            } : {
                ...common,
                ...(!editing ? {categorie} : {}),
                prix_unitaire:form.prix,
                reutilisable:form.reutilisable
            };

            const data = await request(
                editing
                    ? accessoire
                        ? `${endpoint}/${editing}`
                        : `${endpoint}/${editing}/modifier`
                    : endpoint,
                editing ? 'PUT' : 'POST',
                body
            );

            setSuccess(
                'Enregistrement réussi : ' +
                (data.numero_interne || data.reference_interne || form.designation)
            );

            setShowForm(false);
            setEditing(null);
            await load();

        } catch(e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    function ouvrir(row,a) {
        setSelected(row);
        setAction(a);
        setShowForm(false);
        setHistory(null);
        setError('');

        setOperation({
            technicien:'',
            motif:'',
            etat:'Bon état',
            camera_id:'',
            quantite:1,
            type_mouvement:'Entree',
            conforme:true,
            compatibilite_verifiee:false
        });
    }

    async function executer(e) {
        e.preventDefault();

        if (!window.confirm('Confirmer cette opération ?')) return;

        setBusy(true);
        setError('');
        setSuccess('');

        try {
            await request(
                `${endpoint}/${selected.id}/${action}`,
                'POST',
                {
                    ...operation,
                    quantite:Number(operation.quantite),
                    camera_id:operation.camera_id
                        ? Number(operation.camera_id)
                        : null
                }
            );

            setSuccess('Opération enregistrée.');
            setSelected(null);
            await load();

        } catch(e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }


    // FINALISATION_STOCKS_V1
    // SUPPRESSION_ACCESSOIRE_V1

    async function supprimerAccessoire(row) {

        if (!accessoire || busy) return;

        if (
            row.camera_id ||
            !['En stock','À contrôler'].includes(row.statut)
        ) {
            setError(
                'Cet accessoire ne peut pas être supprimé.'
            );
            return;
        }

        const reference =
            row.numero_interne || row.designation;

        const confirmation = window.confirm(
            'Supprimer définitivement cet accessoire ?\n\n' +
            reference + '\n' +
            row.designation + '\n\n' +
            'La suppression est interdite si un historique existe.'
        );

        if (!confirmation) return;

        setBusy(true);
        setError('');
        setSuccess('');

        try {

            const response = await fetch(
                endpoint + '/' + encodeURIComponent(row.id),
                {method:'DELETE'}
            );

            const data = await response.json()
                .catch(() => ({}));

            if (!response.ok) {

                throw new Error(
                    data.error ||
                    data.message ||
                    'Suppression refusée : HTTP ' +
                    response.status
                );
            }

            setSelected(null);
            setHistory(null);
            setShowForm(false);
            setEditing(null);

            await load();

            setSuccess(
                'Accessoire supprimé : ' + reference
            );

        } catch(e) {

            setError(e.message);

        } finally {

            setBusy(false);

        }
    }

    async function historique(row) {
        setError('');
        setSelected(null);
        setShowForm(false);

        try {
            const data = await request(
                `${endpoint}/${row.id}/historique`
            );

            setHistory({
                titre:row.numero_interne || row.reference_interne,
                rows:data.mouvements
            });

        } catch(e) {
            setError(e.message);
        }
    }

    const filtered = rows.filter(row =>
        [
            row.numero_interne,
            row.reference_interne,
            row.designation,
            row.marque,
            row.modele,
            row.compatibilite,
            row.cabinet
        ].join(' ').toLowerCase().includes(query.toLowerCase())
    );

    const titre = accessoire
        ? 'Stock accessoires'
        : mode === 'pieces'
            ? 'Pièces de rechange'
            : 'Stock consommables';

    const total = rows.reduce(
        (sum,r) => sum + Number(r.quantite_stock || 0),0
    );

    const kpis = accessoire ? [
        ['Total',rows.length],
        ['En stock',rows.filter(r=>r.statut==='En stock').length],
        ['Affectés',rows.filter(r=>r.statut==='En disposition').length],
        ['À contrôler',rows.filter(r=>r.statut==='À contrôler').length],
        ['Maintenance',rows.filter(r=>r.statut==='En maintenance').length]
    ] : [
        ['Références',rows.length],
        ['Quantité totale',total],
        ['Stock épuisé',rows.filter(r=>Number(r.quantite_stock)===0).length]
    ];

    return (
        <section className="sc-container">
            <div className="sc-header">
                <h2>{titre}</h2>
                <button onClick={nouveau}>+ Ajouter</button>
            </div>

            <div className="sc-kpis">
                {kpis.map(([label,value])=>(
                    <div className="sc-kpi" key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                    </div>
                ))}
            </div>

            {error && <div className="sc-error">{error}</div>}
            {success && <div className="sc-success">{success}</div>}

            {showForm && (
                <form className="sc-form" onSubmit={save}>
                    <h3>{editing ? 'Modifier' : 'Nouvel article'}</h3>
                    <p>Numéro interne permanent généré automatiquement.</p>

                    <div className="sc-fields">
                        <label>Désignation
                            <input required value={form.designation}
                                onChange={set('designation')}/>
                        </label>

                        {accessoire && (
                            <label>Type
                                <select value={form.type_accessoire}
                                    onChange={set('type_accessoire')}>
                                    {TYPES.map(t=><option key={t}>{t}</option>)}
                                </select>
                            </label>
                        )}

                        {[
                            ['marque','Marque'],
                            ['modele','Modèle'],
                            ['compatibilite','Compatibilité caméra'],
                            ['fournisseur','Fournisseur'],
                            ['emplacement','Emplacement']
                        ].map(([key,label])=>(
                            <label key={key}>{label}
                                <input value={form[key]} onChange={set(key)}/>
                            </label>
                        ))}

                        <label>Prix unitaire (€)
                            <input type="number" min="0" step="0.01"
                                value={form.prix} onChange={set('prix')}/>
                        </label>
                    </div>

                    {!accessoire && (
                        <label className="sc-check">
                            <input type="checkbox"
                                checked={form.reutilisable}
                                onChange={e=>setForm(f=>({
                                    ...f,reutilisable:e.target.checked
                                }))}/>
                            Article réutilisable
                        </label>
                    )}

                    <label>Remarques
                        <textarea value={form.remarque}
                            onChange={set('remarque')}/>
                    </label>

                    <div className="sc-actions">
                        <button disabled={busy}>Enregistrer</button>
                        <button type="button" className="sc-secondary"
                            onClick={()=>setShowForm(false)}>Annuler</button>
                    </div>
                </form>
            )}

            {selected && (
                <form className="sc-form" onSubmit={executer}>
                    <h3>{action} — {selected.designation}</h3>

                    {action === 'mouvement' && (
                        <>
                            <label>Type de mouvement
                                <select value={operation.type_mouvement}
                                    onChange={op('type_mouvement')}>
                                    {['Entree','Sortie','Retour','Remplacement','Perte']
                                        .map(t=><option key={t}>{t}</option>)}
                                </select>
                            </label>
                            <label>Quantité
                                <input required type="number" min="1"
                                    step="1" value={operation.quantite}
                                    onChange={op('quantite')}/>
                            </label>
                        </>
                    )}

                    {(action==='affecter' ||
                        (action==='mouvement' &&
                        ['Sortie','Retour','Remplacement']
                        .includes(operation.type_mouvement))) && (
                        <label>Caméra et cabinet
                            <select required value={operation.camera_id}
                                onChange={op('camera_id')}>
                                <option value="">Sélectionner</option>
                                {cameras.map(c=>(
                                    <option key={c.id} value={c.id}>
                                        {c.cabinet} — {c.cameraModele} — {c.cameraSn}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}

                    {action==='affecter' && (
                        <label className="sc-check">
                            <input type="checkbox" required
                                checked={operation.compatibilite_verifiee}
                                onChange={e=>setOperation(f=>({
                                    ...f,compatibilite_verifiee:e.target.checked
                                }))}/>
                            Compatibilité vérifiée
                        </label>
                    )}

                    {['controler','restituer'].includes(action) && (
                        <label>État physique
                            <select value={operation.etat}
                                onChange={op('etat')}>
                                {['Neuf','Bon état','Usé','Endommagé']
                                    .map(t=><option key={t}>{t}</option>)}
                            </select>
                        </label>
                    )}

                    {action==='controler' && (
                        <label>Résultat
                            <select value={String(operation.conforme)}
                                onChange={e=>setOperation(f=>({
                                    ...f,conforme:e.target.value==='true'
                                }))}>
                                <option value="true">Conforme</option>
                                <option value="false">Non conforme</option>
                            </select>
                        </label>
                    )}

                    <label>Technicien
                        <input required value={operation.technicien}
                            onChange={op('technicien')}/>
                    </label>

                    <label>Motif et observations
                        <textarea required value={operation.motif}
                            onChange={op('motif')}/>
                    </label>

                    <div className="sc-actions">
                        <button disabled={busy}>Valider</button>
                        <button type="button" className="sc-secondary"
                            onClick={()=>setSelected(null)}>Annuler</button>
                    </div>
                </form>
            )}

            {history && (
                <div className="sc-form">
                    <div className="sc-header">
                        <h3>Historique — {history.titre}</h3>
                        <button onClick={()=>setHistory(null)}>Fermer</button>
                    </div>

                    {!history.rows.length && <p>Aucun mouvement.</p>}

                    {history.rows.map(h=>(
                        <div className="sc-history" key={h.id}>
                            <strong>{h.action || h.type_mouvement}</strong>
                            <p>{h.date_mouvement} — {h.technicien}</p>
                            <p>{h.motif}</p>
                            <p>
                                {h.statut_avant ?? h.stock_avant}
                                {' → '}
                                {h.statut_apres ?? h.stock_apres}
                            </p>
                        </div>
                    ))}
                </div>
            )}

            <input className="sc-search"
                placeholder="Rechercher une référence, marque, cabinet..."
                value={query} onChange={e=>setQuery(e.target.value)}/>

            <div className="sc-table-wrap">
                <table className="sc-table">
                    <thead>
                        <tr>
                            <th>N° interne</th>
                            <th>Désignation</th>
                            <th>Marque</th>
                            <th>Compatibilité</th>
                            <th>{accessoire?'Statut':'Quantité'}</th>
                            <th>Emplacement</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map(r=>(
                            <tr key={r.id}>
                                <td>{r.numero_interne || r.reference_interne}</td>
                                <td>{r.designation}</td>
                                <td>{r.marque || '—'}</td>
                                <td>{r.compatibilite || '—'}</td>
                                <td>{accessoire?r.statut:r.quantite_stock}</td>
                                <td>{r.emplacement || '—'}</td>
                                <td>
                                    <div className="sc-actions">
                                        {accessoire ? (
                                            <>
                                                {r.statut!=='En disposition' &&
                                                    <button onClick={()=>modifier(r)}>
                                                        Modifier
                                                    </button>}
                                                {['À contrôler','En maintenance']
                                                    .includes(r.statut) &&
                                                    <button onClick={()=>ouvrir(r,'controler')}>
                                                        Contrôler
                                                    </button>}
                                                {r.statut==='En stock' &&
                                                    <button onClick={()=>ouvrir(r,'affecter')}>
                                                        Affecter
                                                    </button>}
                                                {r.statut==='En disposition' &&
                                                    <button onClick={()=>ouvrir(r,'restituer')}>
                                                        Restituer
                                                    </button>}
                                            </>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={()=>modifier(r)}
                                                >
                                                    Modifier
                                                </button>

                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={()=>ouvrir(r,'mouvement')}
                                                >
                                                    Mouvement
                                                </button>
                                            </>
                                        )}
                                        <button className="sc-secondary"
                                            onClick={()=>historique(r)}>
                                            Historique
                                        </button>

                                        {accessoire && (
                                            <button
                                                type="button"
                                                className="sc-danger"
                                                disabled={
                                                    busy ||
                                                    Boolean(r.camera_id) ||
                                                    !['En stock','À contrôler']
                                                        .includes(r.statut)
                                                }
                                                title="Suppression interdite si affectation ou historique"
                                                onClick={()=>supprimerAccessoire(r)}
                                            >
                                                Supprimer
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {!filtered.length && (
                            <tr>
                                <td colSpan="7">
                                    {loading?'Chargement...':'Aucun article enregistré.'}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
