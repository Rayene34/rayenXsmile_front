import {useState,useEffect} from 'react';
import {catalogue,marques} from '../data/catalogueStocks';
import './CatalogueStocks.css';

const EMPTY = {
    designation:'',
    marque:'',
    modele:'',
    compatibilite:'',
    fournisseur:'',
    reference_fabricant:'',
    prix_unitaire:'',
    emplacement:'Laboratoire Smile stock',
    remarque:'',
    reutilisable:false,
    type_accessoire:'',
    categorie:'Consommable'
};

async function request(url,method='GET',body=null) {
    const options = {method};

    if(body !== null) {
        options.headers = {'Content-Type':'application/json'};
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url,options);

    const data = await response.json();

    if(!response.ok) {
        throw new Error(data.error || `Erreur ${response.status}`);
    }

    return data;
}

export default function CatalogueStocks({mode,onRefresh}) {

    const accessoires = mode === 'accessoires';

    const categorie = accessoires
        ? 'Accessoire'
        : mode === 'pieces'
            ? 'Piece de rechange'
            : 'Consommable';

    const [form,setForm] = useState({
        ...EMPTY,categorie
    });

    const [rows,setRows] = useState([]);
    const [editing,setEditing] = useState(null);
    const [show,setShow] = useState(false);
    const [error,setError] = useState('');
    const [success,setSuccess] = useState('');
    const [busy,setBusy] = useState(false);
    const [history,setHistory] = useState(null);
    const [query,setQuery] = useState('');

    async function load() {

        if(accessoires) return;

        try {
            const data = await request('/api/consommables');

            setRows(
                data.consommables.filter(
                    r=>r.categorie === categorie
                )
            );

        } catch(e) {
            setError(e.message);
        }
    }

    useEffect(()=>{load()},[mode]);

    function set(key,value) {
        setForm(f=>({...f,[key]:value}));
    }

    function choisir(index) {

        if(index === '') return;

        const item = catalogue[Number(index)];

        setEditing(null);

        setForm({
            ...EMPTY,
            ...item
        });

        setShow(true);
        setError('');
        setSuccess('');
        setHistory(null);
    }

    function modifier(row) {

        setEditing(row);

        setForm({
            ...EMPTY,
            ...Object.fromEntries(
                Object.entries(row).map(
                    ([k,v])=>[k,v ?? '']
                )
            )
        });

        setShow(true);
        setError('');
        setSuccess('');
        setHistory(null);
    }

    async function voirHistorique(row) {

        try {
            const data = await request(
                `/api/consommables/${row.id}/historique-reference`
            );

            setHistory({
                reference:row.reference_interne,
                rows:data.historique
            });

        } catch(e) {
            setError(e.message);
        }
    }

    async function save(e) {

        e.preventDefault();

        if(busy) return;

        if(!form.designation.trim()) {
            setError('Designation obligatoire.');
            return;
        }

        if(!window.confirm(
            editing
                ? 'Enregistrer la modification ?'
                : 'Creer cette reference ou fiche accessoire ?'
        )) return;

        setBusy(true);
        setError('');
        setSuccess('');

        const commun = {
            designation:form.designation,
            marque:form.marque,
            modele:form.modele,
            compatibilite:form.compatibilite,
            fournisseur:form.fournisseur,
            emplacement:form.emplacement,
            remarque:form.remarque
        };

        try {

            let result;

            if(accessoires) {

                result = await request('/api/accessoires','POST',{
                    ...commun,
                    type_accessoire:form.type_accessoire,
                    prix_achat:form.prix_unitaire || null
                });

            } else {

                const data = {
                    ...commun,
                    reference_fabricant:form.reference_fabricant,
                    prix_unitaire:form.prix_unitaire || null
                };

                if(editing) {

                    result = await request(
                        `/api/consommables/${editing.id}/modifier`,
                        'PUT',
                        data
                    );

                } else {

                    result = await request(
                        '/api/consommables',
                        'POST',
                        {
                            ...data,
                            categorie,
                            reutilisable:!!form.reutilisable
                        }
                    );
                }
            }

            setSuccess(
                editing
                    ? 'Reference modifiee avec succes.'
                    : 'Fiche creee avec succes.'
            );

            setEditing(null);
            setShow(false);
            setForm({...EMPTY,categorie});

            await load();

            if(onRefresh) await onRefresh();

        } catch(e) {

            setError(e.message);

        } finally {

            setBusy(false);
        }
    }

    const fields = [
        ['designation','Designation'],
        ['modele','Modele exact'],
        ['compatibilite','Compatibilite verifiee'],
        ['fournisseur','Fournisseur'],
        ['emplacement','Emplacement'],
        ['remarque','Remarque']
    ];

    const filtered = rows.filter(r=>
        [
            r.reference_interne,
            r.designation,
            r.marque,
            r.modele
        ].some(v=>
            String(v || '').toLowerCase()
            .includes(query.toLowerCase())
        )
    );

    return (
        <section className="catalogue-stock">

            <h2>Catalogue et references</h2>

            <p>
                Modeles generiques a personnaliser.
                Verifiez la compatibilite fabricant avant utilisation.
            </p>

            {error && <div className="cs-error">{error}</div>}

            {success && <div className="cs-success">{success}</div>}

            <div className="cs-toolbar">

                <select
                    value=""
                    disabled={busy}
                    onChange={e=>choisir(e.target.value)}
                >
                    <option value="">
                        Choisir un modele du catalogue
                    </option>

                    {catalogue.map((item,index)=>
                        item.categorie === categorie && (
                            <option key={index} value={index}>
                                {item.designation}
                            </option>
                        )
                    )}
                </select>

                

                {!accessoires && (
                    <button disabled={busy} onClick={load}>
                        Actualiser
                    </button>
                )}

            </div>

            {show && (
                <form className="cs-form" onSubmit={save}>

                    <h3>
                        {editing
                            ? `Modifier ${editing.reference_interne}`
                            : 'Nouvelle fiche'}
                    </h3>

                    <p>
                        {editing
                            ? 'La reference interne et le stock sont proteges.'
                            : accessoires
                                ? 'Numero ACC automatique. Statut initial : a controler.'
                                : 'Reference automatique. Quantite initiale : 0.'}
                    </p>

                    <div className="cs-grid">

                        {fields.map(([key,label])=>(
                            <label key={key}>
                                {label}

                                <input
                                    required={key==='designation'}
                                    value={form[key] || ''}
                                    onChange={e=>set(key,e.target.value)}
                                />
                            </label>
                        ))}

                        <label>
                            Marque

                            <input
                                list="catalogue-marques"
                                value={form.marque}
                                onChange={e=>set('marque',e.target.value)}
                            />

                            <datalist id="catalogue-marques">
                                {marques.map(m=>(
                                    <option key={m} value={m}/>
                                ))}
                            </datalist>
                        </label>

                        {accessoires ? (
                            <label>
                                Type accessoire

                                <input required
                                    value={form.type_accessoire}
                                    onChange={e=>set(
                                        'type_accessoire',
                                        e.target.value
                                    )}
                                />
                            </label>
                        ) : (
                            <label>
                                Reference fabricant

                                <input
                                    value={form.reference_fabricant}
                                    onChange={e=>set(
                                        'reference_fabricant',
                                        e.target.value
                                    )}
                                />
                            </label>
                        )}

                        <label>
                            Prix unitaire EUR

                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={form.prix_unitaire}
                                onChange={e=>set(
                                    'prix_unitaire',
                                    e.target.value
                                )}
                            />
                        </label>

                        {!accessoires && !editing && (
                            <label>
                                <span>Reutilisable</span>

                                <input
                                    type="checkbox"
                                    checked={!!form.reutilisable}
                                    onChange={e=>set(
                                        'reutilisable',
                                        e.target.checked
                                    )}
                                />
                            </label>
                        )}

                    </div>

                    <div className="cs-toolbar">

                        <button disabled={busy}>
                            {busy
                                ? 'Enregistrement...'
                                : 'Enregistrer'}
                        </button>

                        <button
                            type="button"
                            disabled={busy}
                            onClick={()=>setShow(false)}
                        >
                            Annuler
                        </button>

                    </div>

                </form>
            )}

            {!accessoires && (
                <>
                    <h3>Modification des references existantes</h3>

                    <input
                        className="cs-search"
                        placeholder="Rechercher une reference..."
                        value={query}
                        onChange={e=>setQuery(e.target.value)}
                    />

                    <div className="cs-scroll">

                        <table>

                            <thead>
                                <tr>
                                    <th>Reference</th>
                                    <th>Designation</th>
                                    <th>Marque</th>
                                    <th>Quantite</th>
                                    <th>Prix EUR</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>

                                {filtered.map(r=>(
                                    <tr key={r.id}>
                                        <td>{r.reference_interne}</td>
                                        <td>{r.designation}</td>
                                        <td>{r.marque || '—'}</td>
                                        <td>{r.quantite_stock}</td>
                                        <td>{r.prix_unitaire ?? '—'}</td>
                                        <td>
                                            <div className="cs-toolbar">

                                                <button disabled={busy}
                                                    onClick={()=>modifier(r)}>
                                                    Modifier
                                                </button>

                                                <button disabled={busy}
                                                    onClick={()=>voirHistorique(r)}>
                                                    Historique
                                                </button>

                                            </div>
                                        </td>
                                    </tr>
                                ))}

                                {!filtered.length && (
                                    <tr>
                                        <td colSpan="6">
                                            Aucune reference correspondante.
                                        </td>
                                    </tr>
                                )}

                            </tbody>

                        </table>

                    </div>
                </>
            )}

            {history && (
                <div className="cs-form">

                    <h3>Historique {history.reference}</h3>

                    {!history.rows.length && (
                        <p>Aucune modification enregistree.</p>
                    )}

                    {history.rows.map(h=>(
                        <details key={h.id}>

                            <summary>
                                {h.date_modification} — {h.action}
                            </summary>

                            <h4>Avant</h4>

                            <pre>{JSON.stringify(
                                JSON.parse(h.donnees_avant),
                                null,2
                            )}</pre>

                            <h4>Apres</h4>

                            <pre>{JSON.stringify(
                                JSON.parse(h.donnees_apres),
                                null,2
                            )}</pre>

                        </details>
                    ))}

                    <button onClick={()=>setHistory(null)}>
                        Fermer
                    </button>

                </div>
            )}

        </section>
    );
}
