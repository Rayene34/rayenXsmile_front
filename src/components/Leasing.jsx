import {useEffect,useState} from 'react';
import './Leasing.css';

const money=v=>v==null?'—':Number(v).toLocaleString(
    'fr-FR',{style:'currency',currency:'EUR'}
);

const empty=()=>({
    reference_contrat:'',
    organisme_nom:'',
    montant_mensuel:'',
    duree_mois:36,
    date_debut:new Date().toISOString().slice(0,10),
    valeur_rachat:'',
    statut:'En cours',
    document_ged_id:'',
    remarque:'',
    equipements:[]
});

async function api(path='',method='GET',body){
    const r=await fetch('/api/leasing'+path,{
        method,
        ...(body!==undefined?{
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify(body)
        }:{})
    });

    const data=await r.json();

    if(!r.ok)throw new Error(data.error||`HTTP ${r.status}`);

    return data;
}

function endDate(date,months){
    if(!date||!months)return '—';

    const [y,m,d]=date.split('-').map(Number);
    const target=new Date(Date.UTC(y,m-1+Number(months),1));

    if(Number.isNaN(target.getTime()))return '—';

    const last=new Date(Date.UTC(
        target.getUTCFullYear(),
        target.getUTCMonth()+1,0
    )).getUTCDate();

    target.setUTCDate(Math.min(d,last));

    return target.toISOString().slice(0,10);
}

export default function Leasing(){

    const [data,setData]=useState({stats:{},contrats:[]});

    const [opts,setOpts]=useState({
        materiels:[],documents:[],organismes:[],anomalies:[]
    });

    const [form,setForm]=useState(empty);
    const [editing,setEditing]=useState(null);
    const [show,setShow]=useState(false);
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState('');
    const [success,setSuccess]=useState('');
    const [query,setQuery]=useState('');
    const [status,setStatus]=useState('');
    const [search,setSearch]=useState('');
    const [detail,setDetail]=useState(null);
    const [pdfTarget,setPdfTarget]=useState(null);
    const [pdfFile,setPdfFile]=useState(null);
    const [intervenant,setIntervenant]=useState('');

    async function uploadPdf(e){

        e.preventDefault();

        if(!pdfFile||!intervenant.trim())return;

        setBusy(true);
        setError('');

        try{

            const body=new FormData();

            body.append('fichier',pdfFile);
            body.append('intervenant',intervenant);

            const r=await fetch(
                '/api/leasing/'+pdfTarget.id+'/document',
                {method:'POST',body}
            );

            const data=await r.json();

            if(!r.ok)throw new Error(
                data.error||'Erreur PDF'
            );

            setPdfTarget(null);
            setPdfFile(null);
            setSuccess('Contrat PDF archivé.');

            await load();

        }catch(e){
            setError(e.message);
        }finally{
            setBusy(false);
        }
    }

    async function load(){
        try{
            setData(await api());
        }catch(e){
            setError(e.message);
        }
    }

    useEffect(()=>{load();},[]);

    function change(k,v){
        setForm(old=>({...old,[k]:v}));
    }

    async function open(row=null){

        setError('');
        setSuccess('');

        try{

            setOpts(await api(
                '/options'+(row?`?contrat_id=${row.id}`:'')
            ));

            setEditing(row?.id||null);

            setForm(row?{
                ...empty(),
                ...row,
                valeur_rachat:row.valeur_rachat??'',
                document_ged_id:row.document_ged_id??'',
                equipements:row.equipements.map(m=>({
                    type:m.type_materiel,
                    id:Number(m.materiel_id??m.accessoire_id)
                }))
            }:empty());

            setSearch('');
            setShow(true);

        }catch(e){
            setError(e.message);
        }
    }

    function selected(m){
        return form.equipements.some(
            x=>x.type===m.type&&x.id===m.id
        );
    }

    function toggle(m){

        setForm(old=>({
            ...old,
            document_ged_id:'',
            equipements:old.equipements.some(
                x=>x.type===m.type&&x.id===m.id
            )?old.equipements.filter(
                x=>!(x.type===m.type&&x.id===m.id)
            ):[...old.equipements,{type:m.type,id:m.id}]
        }));
    }

    async function save(e){

        e.preventDefault();
        setBusy(true);
        setError('');

        try{

            await api(
                editing?`/${editing}`:'',
                editing?'PUT':'POST',
                form
            );

            setShow(false);
            setSuccess(editing?'Contrat modifié.':'Contrat créé.');

            await load();

        }catch(e){
            setError(e.message);
        }finally{
            setBusy(false);
        }
    }

    async function remove(row){

        if(!window.confirm(
            `Supprimer définitivement ${row.reference_contrat} ?`
        ))return;

        setBusy(true);
        setError('');

        try{

            await api(`/${row.id}`,'DELETE');

            setSuccess('Contrat supprimé.');
            setDetail(null);

            await load();

        }catch(e){
            setError(e.message);
        }finally{
            setBusy(false);
        }
    }

    const rows=data.contrats.filter(r=>
        (!status||r.statut===status)&&
        [
            r.reference_contrat,
            r.organisme_nom,
            ...r.equipements.map(m=>m.identifiant_physique)
        ].join(' ').toLowerCase().includes(query.toLowerCase())
    );

    const total=Number(form.montant_mensuel||0)*
        Number(form.duree_mois||0);

    const docs=opts.documents.filter(d=>
        (editing!==null &&
            Number(d.leasing_id)===editing) ||
        form.equipements.some(m=>
            m.type!=='Accessoire'&&
            m.id===Number(d.materiel_id)
        )
    );

    return (
        <section className="leasing-v1">

            <header className="leasing-toolbar">
                <div>
                    <h2>Leasing</h2>
                    <p>Contrats de financement du parc Smile</p>
                </div>

                <button onClick={()=>open()} disabled={busy}>
                    + Nouveau contrat
                </button>
            </header>

            {error&&<div role="alert" className="leasing-error">
                {error}
            </div>}

            {success&&<div className="leasing-success">
                {success}
            </div>}

            <div className="leasing-kpis">
                {[
                    ['Contrats',data.stats.total],
                    ['En cours',data.stats.en_cours],
                    ['Terminés',data.stats.termines],
                    ['En retard',data.stats.en_retard],
                    ['Équipements financés',
                        data.stats.equipements_finances],
                    ['Leasing mensuel HT',
                        money(data.stats.leasing_mensuel)],
                    ['Coût total HT',
                        money(data.stats.cout_total)]
                ].map(([label,value])=>(
                    <article key={label}>
                        <small>{label}</small>
                        <strong>{value??'—'}</strong>
                    </article>
                ))}
            </div>

            <div className="leasing-toolbar">
                <input
                    placeholder="Référence, organisme ou numéro de série"
                    value={query}
                    onChange={e=>setQuery(e.target.value)}
                />

                <select
                    value={status}
                    onChange={e=>setStatus(e.target.value)}
                >
                    <option value="">Tous les statuts</option>
                    {['En cours','Terminé','En retard'].map(s=>(
                        <option key={s}>{s}</option>
                    ))}
                </select>

                <button onClick={load}>Actualiser</button>
            </div>

            {show&&(
                <form className="leasing-form" onSubmit={save}>

                    <h3>{editing?
                        'Modifier le contrat':
                        'Nouveau contrat de leasing'}</h3>

                    <div className="leasing-fields">

                        {[
                            ['reference_contrat','Référence','text'],
                            ['organisme_nom','Organisme','text'],
                            ['montant_mensuel','Mensualité HT (€)','number'],
                            ['duree_mois','Durée (mois)','number'],
                            ['date_debut','Date de début','date'],
                            ['valeur_rachat','Valeur de rachat (€)','number']
                        ].map(([key,label,type])=>(
                            <label key={key}>
                                {label}
                                <input
                                    type={type}
                                    required={key!=='valeur_rachat'}
                                    value={form[key]}
                                    min={key==='duree_mois'?1:
                                        key==='montant_mensuel'?0.01:
                                        key==='valeur_rachat'?0:undefined}
                                    max={key==='duree_mois'?120:undefined}
                                    step={type==='number'?
                                        key==='duree_mois'?1:0.01:undefined}
                                    onChange={e=>change(key,e.target.value)}
                                    list={key==='organisme_nom'?
                                        'leasing-organismes':undefined}
                                />
                            </label>
                        ))}

                        <datalist id="leasing-organismes">
                            {opts.organismes.map(o=>(
                                <option key={o} value={o}/>
                            ))}
                        </datalist>

                        <label>
                            Statut
                            <select
                                value={form.statut}
                                onChange={e=>change(
                                    'statut',e.target.value
                                )}
                            >
                                {['En cours','Terminé','En retard']
                                    .map(s=><option key={s}>{s}</option>)}
                            </select>
                        </label>

                        <article className="leasing-calcul">
                            <small>Coût total HT</small>
                            <strong>{money(total)}</strong>
                            <span>
                                Date de fin : {
                                    endDate(
                                        form.date_debut,
                                        form.duree_mois
                                    )
                                }
                            </span>
                        </article>

                    </div>

                    <h3>
                        Équipements financés ({form.equipements.length})
                    </h3>

                    {opts.anomalies.length>0&&(
                        <p className="leasing-warning">
                            {opts.anomalies.length} équipement(s)
                            exclu(s) en raison de numéros en doublon.
                        </p>
                    )}

                    <input
                        placeholder="Rechercher caméra, PC ou accessoire"
                        value={search}
                        onChange={e=>setSearch(e.target.value)}
                    />

                    <div className="leasing-equipment">

                        {opts.materiels.filter(m=>
                            `${m.type} ${m.label}`.toLowerCase()
                                .includes(search.toLowerCase())
                        ).map(m=>(
                            <label key={`${m.type}:${m.id}`}>
                                <input
                                    type="checkbox"
                                    checked={selected(m)}
                                    onChange={()=>toggle(m)}
                                />
                                <span>
                                    <b>{m.type}</b> — {m.label}
                                </span>
                            </label>
                        ))}

                    </div>

                    <label>
                        PDF déjà archivé dans la GED
                        <select
                            value={form.document_ged_id}
                            onChange={e=>change(
                                'document_ged_id',e.target.value
                            )}
                        >
                            <option value="">Aucun document</option>
                            {docs.map(d=>(
                                <option key={d.id} value={d.id}>
                                    {d.titre} — {d.nom_original}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Remarque
                        <textarea
                            maxLength={5000}
                            value={form.remarque||''}
                            onChange={e=>change(
                                'remarque',e.target.value
                            )}
                        />
                    </label>

                    <div className="leasing-toolbar">
                        <button
                            type="submit"
                            disabled={busy||!form.equipements.length}
                        >
                            Enregistrer le contrat
                        </button>

                        <button
                            type="button"
                            onClick={()=>setShow(false)}
                            disabled={busy}
                        >
                            Annuler
                        </button>
                    </div>

                </form>
            )}

            {pdfTarget&&(
        <form className="leasing-form" onSubmit={uploadPdf}>

            <h3>Archiver le contrat PDF</h3>

            <p>{pdfTarget.reference_contrat}</p>

            <label>
                Fichier PDF (10 Mio maximum)
                <input
                    type="file"
                    accept="application/pdf,.pdf"
                    required
                    onChange={e=>setPdfFile(
                        e.target.files[0]||null
                    )}
                />
            </label>

            <label>
                Intervenant
                <input
                    required
                    maxLength={150}
                    value={intervenant}
                    onChange={e=>setIntervenant(e.target.value)}
                />
            </label>

            <button type="submit" disabled={busy}>
                Archiver le PDF
            </button>

            <button
                type="button"
                disabled={busy}
                onClick={()=>setPdfTarget(null)}
            >
                Annuler
            </button>

        </form>
    )}

    {detail&&(
                <article className="leasing-form">
                    <h3>{detail.reference_contrat}</h3>
                    <p>{detail.organisme_nom}</p>

                    <p>Matériel financé :</p>

                    {detail.equipements.map(m=>(
                        <p key={m.id}>
                            {m.type_materiel} — {m.designation} —
                            {m.identifiant_physique}
                        </p>
                    ))}

                    <p>Remarque : {detail.remarque||'—'}</p>

                    <button onClick={()=>setDetail(null)}>
                        Fermer
                    </button>
                </article>
            )}

            <div className="leasing-table">
                <table>
                    <thead>
                        <tr>
                            {[
                                'Référence','Organisme','Matériels',
                                'Mensualité HT','Durée','Début','Fin',
                                'Coût total','Rachat','Statut','Actions'
                            ].map(t=><th key={t}>{t}</th>)}
                        </tr>
                    </thead>

                    <tbody>
                        {rows.map(r=>(
                            <tr key={r.id}>
                                <td>{r.reference_contrat}</td>
                                <td>{r.organisme_nom}</td>
                                <td>{r.equipements.length}</td>
                                <td>{money(r.montant_mensuel)}</td>
                                <td>{r.duree_mois} mois</td>
                                <td>{r.date_debut}</td>
                                <td>{r.date_fin}</td>
                                <td>{money(r.cout_total)}</td>
                                <td>{money(r.valeur_rachat)}</td>
                                <td>
                                    <span className={
                                        'leasing-status '+
                                        (r.statut==='En retard'?'late':
                                            r.statut==='Terminé'?
                                                'closed':'active')
                                    }>
                                        {r.statut}
                                    </span>
                                </td>
                                <td>
                                    <button onClick={()=>setDetail(r)}>
                                        Détails
                                    </button>
                                    <button onClick={()=>open(r)}>
                                        Modifier
                                    </button>

                                    {!r.document_ged_id&&(
        <button onClick={()=>{
            setPdfFile(null);
            setIntervenant('');
            setPdfTarget(r);
        }}>
            Ajouter PDF
        </button>
    )}

    {r.document_ged_id&&(
                                        <a href={
                                            '/api/ged/documents/'+
                                            r.document_ged_id+
                                            '/telecharger'
                                        }>PDF</a>
                                    )}

                                    <button
                                        disabled={busy}
                                        onClick={()=>remove(r)}
                                    >
                                        Supprimer
                                    </button>
                                </td>
                            </tr>
                        ))}

                        {!rows.length&&(
                            <tr>
                                <td colSpan={11}>
                                    Aucun contrat de leasing
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
