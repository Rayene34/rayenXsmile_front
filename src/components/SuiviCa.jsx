import {useEffect,useState} from 'react';
import './SuiviCa.css';

const MOIS=[
    'Janvier','Février','Mars','Avril',
    'Mai','Juin','Juillet','Août',
    'Septembre','Octobre','Novembre','Décembre'
];

const money=v=>v===null||v===undefined
    ? 'Non renseigné'
    : Number(v).toLocaleString('fr-FR',{
        style:'currency',currency:'EUR'
    });

async function request(url,options={}){
    const r=await fetch(url,options);
    const d=await r.json();

    if(!r.ok)throw new Error(
        d.error||`HTTP ${r.status}`
    );

    return d;
}

export default function SuiviCa(){

    const [annee,setAnnee]=useState(
        new Date().getFullYear()
    );

    const [data,setData]=useState(null);
    const [q,setQ]=useState('');
    const [selected,setSelected]=useState(null);
    const [values,setValues]=useState({});
    const [intervenant,setIntervenant]=useState('');
    const [error,setError]=useState('');
    const [message,setMessage]=useState('');
    const [busy,setBusy]=useState(false);
    const [file,setFile]=useState(null);
    const [headers,setHeaders]=useState([]);
    const [mapping,setMapping]=useState({});
    const [preview,setPreview]=useState(null);
    const [strategie,setStrategie]=useState('ignorer');
    const [tab,setTab]=useState('suivi');

    async function load(){
        try{
            setData(await request(
                `/api/suivi-ca?annee=${annee}`
            ));
        }catch(e){setError(e.message);}
    }

    useEffect(()=>{
        let cancelled=false;

        setSelected(null);
        setData(null);
        setError('');

        request(`/api/suivi-ca?annee=${annee}`)
            .then(d=>{
                if(!cancelled)setData(d);
            })
            .catch(e=>{
                if(!cancelled)setError(e.message);
            });

        return ()=>{cancelled=true;};
    },[annee]);

    function edit(r){
        setSelected(r);
        setValues({...r.mois});
        setError('');
    }

    async function save(e){
        e.preventDefault();

        if(busy)return;

        setBusy(true);
        setError('');

        try{
            await request('/api/suivi-ca',{
                method:'PUT',
                headers:{
                    'Content-Type':'application/json'
                },
                body:JSON.stringify({
                    cabinet:selected.cabinet,
                    annee,
                    mois:values,
                    intervenant
                })
            });

            setSelected(null);
            setMessage('CA annuel enregistré.');
            await load();

        }catch(e){setError(e.message);}
        finally{setBusy(false);}
    }

    async function upload(mode,chosen=file){
        if(!chosen||busy)return;

        setBusy(true);
        setError('');

        try{
            const fd=new FormData();

            fd.append('fichier',chosen);
            fd.append('mode',mode);
            fd.append(
                'mapping',JSON.stringify(mapping)
            );
            fd.append('strategie',strategie);
            fd.append('intervenant',intervenant);

            const d=await request(
                '/api/suivi-ca/import',
                {method:'POST',body:fd}
            );

            if(mode==='colonnes'){
                setHeaders(d.colonnes);
                setMapping(d.mapping_suggere||{});
                setPreview(null);
            }

            if(mode==='preview')setPreview(d);

            if(mode==='importer'){
                setMessage(
                    `Import terminé : ${d.creations} créations, `+
                    `${d.modifications} modifications, `+
                    `${d.ignores} ignorées.`
                );
                setPreview(null);
                await load();
            }

        }catch(e){setError(e.message);}
        finally{setBusy(false);}
    }

    const rows=data?.cabinets||[];

    const filtered=rows.filter(r=>
        r.cabinet.toLowerCase()
            .includes(q.toLowerCase())
    );

    const known=rows.filter(
        r=>r.ca_annuel!==null
    );

    const total=known.length
        ? known.reduce(
            (s,r)=>s+Number(r.ca_annuel),0
        )
        : null;

    return <section className="suivi-ca-v1">

        <h1>Suivi du chiffre d'affaires</h1>

        <div className="ca-toolbar">
            <button disabled={busy||annee<=2000}
                onClick={()=>setAnnee(a=>a-1)}>
                Année précédente
            </button>
            <strong>{annee}</strong>
            <button disabled={busy||annee>=2099}
                onClick={()=>setAnnee(a=>a+1)}>
                Année suivante
            </button>
            <button onClick={load}>
                Actualiser
            </button>
        </div>

        <div className="ca-kpis">
            <article>
                Cabinets
                <strong>{rows.length}</strong>
            </article>
            <article>
                CA annuel renseigné
                <strong>{money(total)}</strong>
            </article>
            <article>
                Objectifs complets
                <strong>
                    {rows.filter(
                        r=>r.objectif_complet
                    ).length}
                </strong>
            </article>
            <article>
                Cabinets avec CA
                <strong>{known.length}</strong>
            </article>
        </div>

        <p className="ca-note">
            Objectifs issus des contrats actifs actuels.
            Une cellule vide signifie une donnée inconnue,
            et non un chiffre d'affaires nul.
        </p>

        {error&&<div role="alert"
            className="ca-error">{error}</div>}

        {message&&<div className="ca-success">
            {message}
        </div>}

        <div className="ca-toolbar">
            <button onClick={()=>setTab('suivi')}>
                Suivi annuel
            </button>
            <button onClick={()=>setTab('import')}>
                Import Excel / CSV
            </button>
            <button onClick={()=>setTab('journal')}>
                Journal des imports
            </button>
        </div>

        {tab==='suivi'&&<>

            <input className="ca-search"
                placeholder="Rechercher un cabinet"
                value={q}
                onChange={e=>setQ(e.target.value)}
            />

            {selected&&<form className="ca-form"
                onSubmit={save}>

                <h2>{selected.cabinet} — {annee}</h2>

                <div className="ca-months ca-months-detail">
                    <div className="ca-month-head">
                        <b>Mois / CA réel HT</b>
                        <b>Objectif HT</b>
                        <b>Écart HT</b>
                        <b>Statut</b>
                    </div>
                    {MOIS.map((label,i)=>
                        <div className="ca-month-row" key={i}>
                        <label>
                            {label}
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={values[i+1]??''}
                                onChange={e=>setValues(v=>({
                                    ...v,
                                    [i+1]:e.target.value
                                }))}
                            />
                        </label>
                        <span>{money(
                            selected.objectif_complet
                            ?selected.objectif_mensuel:null
                        )}</span>
                        {(()=>{
                            const v=values[i+1];
                            const o=selected.objectif_mensuel;
                            const e=v==null||v===''||
                                !selected.objectif_complet
                                ||o==null
                                ?null:Number(v)-Number(o);

                            return <>
                                <span className={
                                    e==null?''
                                    :e<0?'ca-negative':'ca-positive'
                                }>{money(e)}</span>
                                <span className={
                                    e==null?''
                                    :e<0?'ca-negative':'ca-positive'
                                }>
                                    {e==null?'Non comparable'
                                        :e<0?'Sous objectif'
                                        :'Objectif atteint'}
                                </span>
                            </>;
                        })()}
                        </div>
                    )}
                </div>

                <p>Total saisi : {money(
                    Object.values(values)
                        .reduce(
                            (s,v)=>s+Number(v||0),0
                        )
                )}</p>

                <label>Intervenant
                    <input required maxLength={150}
                        value={intervenant}
                        onChange={e=>
                            setIntervenant(e.target.value)
                        }
                    />
                </label>

                <p>
                    Effacer un montant supprime la saisie
                    du mois correspondant.
                </p>

                <button disabled={busy} type="submit">
                    Enregistrer les 12 mois
                </button>

                <button disabled={busy} type="button"
                    onClick={()=>setSelected(null)}>
                    Annuler
                </button>
            </form>}

            <div className="ca-table-wrap">
                <table className="ca-table">
                    <thead>
                        <tr>
                            <th>Cabinet</th>
                            <th>Caméras</th>
                            <th>Objectif mensuel</th>
                            <th>Objectif annuel</th>
                            <th>CA réel annuel</th>
                            <th>Mois saisis</th>
                            <th>Écart annuel</th>
                            <th>Écart mois saisis</th>
                            <th>Statut</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map(r=>
                            <tr key={r.cabinet}>
                                <td>{r.cabinet}</td>
                                <td>{r.affectations}</td>
                                <td>
                                    {money(r.objectif_mensuel)}
                                    {!r.objectif_complet&&
                                        ' (incomplet)'}
                                </td>
                                <td>{money(r.objectif_annuel)}</td>
                                <td>{money(r.ca_annuel)}</td>
                                <td>{r.mois_renseignes}/12</td>
                                <td className={
                                    r.ecart_annuel===null?''
                                    :Number(r.ecart_annuel)<0
                                    ?'ca-negative':'ca-positive'
                                }>
                                    {money(r.ecart_annuel)}
                                </td>
                                <td className={
                                    r.ecart_cumule==null?''
                                    :Number(r.ecart_cumule)<0
                                    ?'ca-negative':'ca-positive'
                                }>
                                    {money(r.ecart_cumule)}
                                </td>
                                <td className={
                                    r.ecart_cumule==null?''
                                    :Number(r.ecart_cumule)<0
                                    ?'ca-negative':'ca-positive'
                                }>
                                    {r.statut_ca}
                                </td>
                                <td>
                                    <button
                                        onClick={()=>edit(r)}>
                                        Détail / Modifier
                                    </button>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </>}

        {tab==='import'&&
            <div className="ca-form">

                <h2>Importer le CA mensuel</h2>

                <p>
                    Formats XLSX, XLS et CSV.
                    Une ligne par cabinet, année et mois.
                    Première ligne : en-têtes.
                </p>

                <input type="file"
                    accept=".xlsx,.xls,.csv"
                    disabled={busy}
                    onChange={e=>{
                        const f=e.target.files[0];
                        setFile(f);
                        setHeaders([]);
                        setPreview(null);
                        if(f)upload('colonnes',f);
                    }}
                />

                {headers.length>0&&<>

                    <h3>Correspondance des colonnes</h3>

                    {[
                        ['cabinet','Cabinet (nom ou SIRET)'],
                        ['annee','Année'],
                        ['mois','Mois (1 à 12)'],
                        ['montant','Montant']
                    ].map(([key,label])=>
                        <label key={key}>
                            {label}
                            <select
                                value={mapping[key]??''}
                                onChange={e=>{
                                    setPreview(null);
                                    setMapping(m=>({
                                        ...m,
                                        [key]:e.target.value===''
                                            ?null
                                            :Number(e.target.value)
                                    }));
                                }}>
                                <option value="">
                                    Sélectionner
                                </option>
                                {headers.map((h,i)=>
                                    <option key={i} value={i}>
                                        {String(h??`Colonne ${i+1}`)}
                                    </option>
                                )}
                            </select>
                        </label>
                    )}

                    <button disabled={busy||
                        !['cabinet','annee','mois','montant']
                            .every(k=>Number.isInteger(mapping[k]))}
                        onClick={()=>upload('preview')}>
                        Prévisualiser
                    </button>
                </>}

                {preview&&<>

                    <h3>Prévisualisation</h3>

                    <p>
                        {preview.lignes.length} lignes valides —
                        {' '}{preview.erreurs.length} erreurs
                    </p>

                    {preview.erreurs.map((r,i)=>
                        <p key={i} className="ca-negative">
                            Ligne {r.ligne} : {r.erreur}
                        </p>
                    )}

                    <div className="ca-table-wrap">
                        <table className="ca-table">
                            <thead><tr>
                                <th>Cabinet</th>
                                <th>Année</th>
                                <th>Mois</th>
                                <th>Montant</th>
                                <th>Ancien montant</th>
                                <th>Doublon</th>
                            </tr></thead>
                            <tbody>
                                {preview.lignes.map((r,i)=>
                                    <tr key={i}>
                                        <td>{r.cabinet}</td>
                                        <td>{r.annee}</td>
                                        <td>{r.mois}</td>
                                        <td>{money(r.montant)}</td>
                                        <td>{money(r.ancien)}</td>
                                        <td>
                                            {r.existant?'Oui':'Non'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <label>Gestion des doublons
                        <select value={strategie}
                            onChange={e=>
                                setStrategie(e.target.value)
                            }>
                            <option value="ignorer">
                                Ignorer
                            </option>
                            <option value="ecraser">
                                Écraser
                            </option>
                        </select>
                    </label>

                    <label>Intervenant
                        <input value={intervenant}
                            maxLength={150}
                            onChange={e=>
                                setIntervenant(e.target.value)
                            }
                        />
                    </label>

                    <button disabled={
                        busy||
                        preview.erreurs.length>0||
                        preview.lignes.length===0||
                        !intervenant.trim()
                    } onClick={()=>{
                        if(window.confirm(
                            'Confirmer cet import ?'
                        ))upload('importer');
                    }}>
                        Confirmer l'import
                    </button>
                </>}
            </div>
        }

        {tab==='journal'&&
            <div className="ca-table-wrap">
                <table className="ca-table">
                    <thead><tr>
                        <th>Date</th>
                        <th>Fichier</th>
                        <th>Intervenant</th>
                        <th>Stratégie</th>
                        <th>Créations</th>
                        <th>Modifications</th>
                        <th>Ignorées</th>
                    </tr></thead>
                    <tbody>
                        {(data?.journal||[]).map(r=>
                            <tr key={r.id}>
                                <td>{r.date_import}</td>
                                <td>{r.fichier}</td>
                                <td>{r.intervenant}</td>
                                <td>{r.strategie}</td>
                                <td>{r.creations}</td>
                                <td>{r.modifications}</td>
                                <td>{r.ignores}</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        }
    </section>;
}
