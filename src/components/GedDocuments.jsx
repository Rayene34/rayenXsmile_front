import {useEffect,useState} from 'react';

const EMPTY={
    source:'Equipement',
    rattachement_id:'',
    type_document:'',
    titre:'',
    intervenant:'',
    remarque:''
};

const FILTERS={
    q:'',
    source:'',
    type_document:'',
    debut:'',
    fin:''
};

const formatSize=n=>{
    if(n<1024)return n+' o';
    if(n<1048576)return (n/1024).toFixed(1)+' Ko';
    return (n/1048576).toFixed(2)+' Mo';
};

async function api(path,options={}){

    const r=await fetch('/api/ged'+path,{
        cache:'no-store',
        redirect:'error',
        signal:AbortSignal.timeout(20000),
        ...options
    });

    const d=await r.json();

    if(!r.ok){
        throw new Error(d.error||'Erreur HTTP '+r.status);
    }

    return d;
}

export default function GedDocuments(){

    const [options,setOptions]=useState(null);
    const [data,setData]=useState(null);
    const [filters,setFilters]=useState({...FILTERS});
    const [form,setForm]=useState({...EMPTY});
    const [file,setFile]=useState(null);
    const [loading,setLoading]=useState(true);
    const [saving,setSaving]=useState(false);
    const [error,setError]=useState('');
    const [uploadError,setUploadError]=useState('');
    const [success,setSuccess]=useState('');
    const [revision,setRevision]=useState(0);
    const [showForm,setShowForm]=useState(false);
    const [detail,setDetail]=useState(null);
    const [page,setPage]=useState(1);
    const [searchTarget,setSearchTarget]=useState('');
    const [admin,setAdmin]=useState(false);
    useEffect(()=>{
        fetch('/api/me').then(r=>r.ok?r.json():null)
            .then(u=>setAdmin(!!u?.roles?.includes('ROLE_ADMIN')))
            .catch(()=>{});
    },[]);
    async function supprimerDoc(doc){
        if(!window.confirm('Supprimer définitivement « '+doc.titre+' » ?')) return;
        try{
            const r=await fetch('/api/ged/documents/'+doc.id,{method:'DELETE'});
            if(!r.ok){
                const j=await r.json().catch(()=>({}));
                throw new Error(j.error||'Suppression impossible');
            }
            setRevision(v=>v+1);
        }catch(e){ window.alert(e.message); }
    }

    useEffect(()=>{

        let active=true;

        api('/options')
        .then(d=>{
            if(active)setOptions(d);
        })
        .catch(e=>{
            if(active)setError(e.message);
        });

        return ()=>{active=false;};

    },[revision]);

    useEffect(()=>{

        let active=true;

        const controller=new AbortController();

        const timer=setTimeout(
            ()=>controller.abort(),15000
        );

        setLoading(true);
        setError('');

        const params=new URLSearchParams();

        Object.entries(filters).forEach(([k,v])=>{
            if(v)params.set(k,v);
        });

        api('/documents?'+params,{
            signal:controller.signal
        })
        .then(d=>{

            if(active){
                setData(d);
                setPage(1);
            }
        })
        .catch(e=>{

            if(active)setError(e.message);
        })
        .finally(()=>{

            clearTimeout(timer);

            if(active)setLoading(false);
        });

        return ()=>{

            active=false;

            clearTimeout(timer);

            controller.abort();
        };

    },[filters,revision]);

    const update=(k,v)=>{
        setForm(old=>({...old,[k]:v}));
    };

    const filter=(k,v)=>{
        setFilters(old=>({...old,[k]:v}));
    };

    const rows=data?.documents||[];
    const stats=data?.stats;

    const targets=form.source==='Equipement'
        ?options?.materiels||[]
        :options?.cabinets||[];

    const targetLabel=t=>{

        if(form.source==='Cabinet'){
            return '#'+t.id+' — '+t.nom;
        }

        return [
            '#'+t.id,
            t.camera_modele||t.pc_modele||t.categorie,
            t.camera_sn||t.pc_sn||'SN non renseigné',
            t.cabinet||'Stock'
        ].join(' — ');
    };

    const visibleTargets=targets.filter(t=>
        targetLabel(t).toLowerCase().includes(
            searchTarget.toLowerCase()
        )||String(t.id)===form.rattachement_id
    );

    async function submit(e){

        e.preventDefault();

        if(saving)return;

        setUploadError('');
        setSuccess('');

        if(!file){
            setUploadError('Sélectionner un PDF.');
            return;
        }

        if(file.size>10485760){
            setUploadError('Taille maximale : 10 Mo.');
            return;
        }

        setSaving(true);

        try{

            const body=new FormData();

            Object.entries(form).forEach(([k,v])=>{
                body.append(k,v);
            });

            body.append('fichier',file);

            const d=await api('/documents',{
                method:'POST',
                body
            });

            setSuccess(
                'Document #'+d.id+' archivé avec succès.'
            );

            setForm({...EMPTY});
            setFile(null);
            setShowForm(false);
            setSearchTarget('');
            setRevision(x=>x+1);

        }catch(e){

            setUploadError(e.message);

        }finally{

            setSaving(false);
        }
    }

    function exportCsv(){

        const columns=[
            'id','source','type_document',
            'titre','nom_original',
            'materiel_id','cabinet_id',
            'cabinet','region',
            'camera_sn','pc_sn',
            'intervenant','date_ajout',
            'taille_octets','sha256'
        ];

        const escape=v=>{

            let s=String(v??'');

            if(
                /^\s*[=+\-@]/.test(s)||
                /^[\t\r\n]/.test(s)
            ){
                s="'"+s;
            }

            return '"'+s.replaceAll('"','""')+'"';
        };

        const csv=[
            columns.map(escape).join(';'),
            ...rows.map(r=>
                columns.map(k=>escape(r[k])).join(';')
            )
        ].join('\r\n');

        const url=URL.createObjectURL(
            new Blob(['\uFEFF',csv],{
                type:'text/csv;charset=utf-8'
            })
        );

        const a=document.createElement('a');

        a.href=url;
        a.download='SMILE_GED_DOCUMENTS.csv';
        a.click();

        setTimeout(()=>URL.revokeObjectURL(url),1000);
    }

    return (
        <section className="m6-ged">

            <header className="m6-header">

                <div>
                    <h1>Documents généraux</h1>
                    <p>Archives des équipements et cabinets</p>
                </div>

                <button onClick={()=>setRevision(x=>x+1)}>
                    Actualiser
                </button>

                <button
                    disabled={loading||!!error||!rows.length}
                    onClick={exportCsv}
                >
                    Export CSV
                </button>

                <button
                    className="m6-primary"
                    disabled={!options}
                    onClick={()=>setShowForm(true)}
                >
                    + Ajouter un document
                </button>

            </header>

            {success&&(
                <p className="m6-success" role="status">
                    {success}
                </p>
            )}

            {error&&(
                <div className="m6-error" role="alert">
                    {error}
                    <button onClick={()=>setRevision(x=>x+1)}>
                        Réessayer
                    </button>
                </div>
            )}

            {stats&&!loading&&!error&&(
                <div className="m6-kpis">

                    {[
                        ['Documents',stats.total],
                        ['Documents équipements',stats.equipements],
                        ['Documents cabinets',stats.cabinets],
                        ['Volume',formatSize(stats.taille_octets)]
                    ].map(([label,value])=>(
                        <article key={label}>
                            <small>{label}</small>
                            <strong>{value}</strong>
                        </article>
                    ))}

                </div>
            )}

            <div className="m6-filters">

                <label>
                    Rechercher
                    <input
                        type="search"
                        maxLength={255}
                        value={filters.q}
                        onChange={e=>filter('q',e.target.value)}
                    />
                </label>

                <label>
                    Rattachement
                    <select
                        value={filters.source}
                        onChange={e=>filter('source',e.target.value)}
                    >
                        <option value="">Tous</option>
                        <option value="Equipement">Équipement</option>
                        <option value="Cabinet">Cabinet</option>
                    </select>
                </label>

                <label>
                    Type
                    <select
                        value={filters.type_document}
                        onChange={e=>filter('type_document',e.target.value)}
                    >
                        <option value="">Tous</option>

                        {(options?.types||[]).map(t=>(
                            <option key={t}>{t}</option>
                        ))}

                    </select>
                </label>

                {['debut','fin'].map(k=>(
                    <label key={k}>
                        {k==='debut'?'Du':'Au'}

                        <input
                            type="date"
                            value={filters[k]}
                            onChange={e=>filter(k,e.target.value)}
                        />
                    </label>
                ))}

                <button onClick={()=>setFilters({...FILTERS})}>
                    Réinitialiser
                </button>

            </div>

            {loading&&<p>Chargement...</p>}

            {!loading&&!error&&(
                <>

                    <h2>{rows.length} document(s)</h2>

                    {!rows.length?(
                        <div className="m6-empty">
                            Aucun document général correspondant.
                        </div>
                    ):(
                        <div className="m6-table">
                            <table>

                                <thead>
                                    <tr>
                                        {[
                                            'Titre','Type','Source',
                                            'Rattachement','Cabinet',
                                            'Date','Taille','Actions'
                                        ].map(t=>(
                                            <th key={t}>{t}</th>
                                        ))}
                                    </tr>
                                </thead>

                                <tbody>
                                    {rows.slice(
                                        (page-1)*20,page*20
                                    ).map(r=>(
                                        <tr key={r.id}>
                                            <td>{r.titre}</td>
                                            <td>{r.type_document}</td>
                                            <td>{r.source}</td>

                                            <td>
                                                #{r.materiel_id??r.cabinet_id}
                                                <small>
                                                    {r.camera_sn||r.pc_sn||'—'}
                                                </small>
                                            </td>

                                            <td>{r.cabinet||'—'}</td>
                                            <td>{r.date_ajout}</td>
                                            <td>{formatSize(r.taille_octets)}</td>

                                            <td>
                                                <button onClick={()=>setDetail(r)}>
                                                    Détails
                                                </button>

                                                <a href={
                                                    '/api/ged/documents/'
                                                    +r.id+'/telecharger'
                                                }>
                                                    Télécharger
                                                </a>
{admin && <button type="button" style={{color:'#b91c1c',marginLeft:6}} onClick={()=>supprimerDoc(r)}>Supprimer</button>}
                                            </td>

                                        </tr>
                                    ))}
                                </tbody>

                            </table>
                        </div>
                    )}

                    <div className="m6-pagination">

                        <button
                            disabled={page<=1}
                            onClick={()=>setPage(p=>p-1)}
                        >
                            Précédent
                        </button>

                        <span>
                            Page {page} / {Math.max(
                                1,Math.ceil(rows.length/20)
                            )}
                        </span>

                        <button
                            disabled={page*20>=rows.length}
                            onClick={()=>setPage(p=>p+1)}
                        >
                            Suivant
                        </button>

                    </div>

                </>
            )}

            {showForm&&(
                <div className="m6-overlay">

                    <section
                        className="m6-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Ajouter un document"
                    >

                        <header>
                            <h2>Archiver un document</h2>

                            <button
                                disabled={saving}
                                onClick={()=>setShowForm(false)}
                            >
                                Fermer
                            </button>
                        </header>

                        <form className="m6-upload" onSubmit={submit}>

                            <label>
                                Rattachement

                                <select
                                    value={form.source}
                                    disabled={saving}
                                    onChange={e=>{

                                        setForm(old=>({
                                            ...old,
                                            source:e.target.value,
                                            rattachement_id:''
                                        }));

                                        setSearchTarget('');
                                    }}
                                >
                                    <option value="Equipement">
                                        Équipement
                                    </option>

                                    <option value="Cabinet">
                                        Cabinet
                                    </option>

                                </select>
                            </label>

                            <label>
                                Rechercher le rattachement

                                <input
                                    value={searchTarget}
                                    onChange={e=>setSearchTarget(e.target.value)}
                                />
                            </label>

                            <label>
                                Équipement ou cabinet

                                <select
                                    required
                                    value={form.rattachement_id}
                                    onChange={e=>update(
                                        'rattachement_id',
                                        e.target.value
                                    )}
                                >
                                    <option value="">
                                        Sélectionner
                                    </option>

                                    {visibleTargets.map(t=>(
                                        <option key={t.id} value={t.id}>
                                            {targetLabel(t)}
                                        </option>
                                    ))}

                                </select>

                            </label>

                            {!targets.length&&(
                                <p className="m6-note">
                                    Aucun rattachement disponible.
                                    Les cabinets doivent exister
                                    dans l'annuaire.
                                </p>
                            )}

                            <label>
                                Type documentaire

                                <select
                                    required
                                    value={form.type_document}
                                    onChange={e=>update(
                                        'type_document',
                                        e.target.value
                                    )}
                                >
                                    <option value="">Sélectionner</option>

                                    {(options?.types||[]).map(t=>(
                                        <option key={t}>{t}</option>
                                    ))}

                                </select>
                            </label>

                            <label>
                                Titre

                                <input
                                    required
                                    maxLength={255}
                                    value={form.titre}
                                    onChange={e=>update('titre',e.target.value)}
                                />
                            </label>

                            <label>
                                Intervenant

                                <input
                                    required
                                    maxLength={150}
                                    value={form.intervenant}
                                    onChange={e=>update(
                                        'intervenant',
                                        e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Remarque

                                <textarea
                                    maxLength={2000}
                                    value={form.remarque}
                                    onChange={e=>update(
                                        'remarque',
                                        e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Fichier PDF — 10 Mo maximum

                                <input
                                    required
                                    type="file"
                                    accept=".pdf,application/pdf"
                                    onChange={e=>setFile(
                                        e.target.files?.[0]||null
                                    )}
                                />
                            </label>

                            {uploadError&&(
                                <p className="m6-error" role="alert">
                                    {uploadError}
                                </p>
                            )}

                            <button
                                className="m6-primary"
                                type="submit"
                                disabled={saving||!targets.length}
                            >
                                {saving?'Archivage...':'Archiver le PDF'}
                            </button>

                        </form>

                    </section>
                </div>
            )}

            {detail&&(
                <div className="m6-overlay">

                    <section
                        className="m6-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Détails document"
                    >

                        <header>
                            <h2>Document #{detail.id}</h2>

                            <button onClick={()=>setDetail(null)}>
                                Fermer
                            </button>
                        </header>

                        <dl>
                            {[
                                ['Titre',detail.titre],
                                ['Fichier',detail.nom_original],
                                ['Type',detail.type_document],
                                ['Source',detail.source],
                                ['Matériel',detail.materiel_id],
                                ['Cabinet ID',detail.cabinet_id],
                                ['Cabinet',detail.cabinet],
                                ['Région',detail.region],
                                ['Intervenant',detail.intervenant],
                                ['Date',detail.date_ajout],
                                ['Remarque',detail.remarque],
                                ['Taille',formatSize(detail.taille_octets)],
                                ['SHA256',detail.sha256]
                            ].map(([k,v])=>(
                                <div key={k}>
                                    <dt>{k}</dt>
                                    <dd>{v??'—'}</dd>
                                </div>
                            ))}
                        </dl>

                        <a href={
                            '/api/ged/documents/'
                            +detail.id+'/telecharger'
                        }>
                            Télécharger le PDF
                        </a>

                    </section>

                </div>
            )}

        </section>
    );
}
