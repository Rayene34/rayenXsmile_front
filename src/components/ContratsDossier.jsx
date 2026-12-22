// CONTRATS_MODULE5_DOSSIER_VERROUILLE
import {useEffect,useState} from 'react';
import './GestionAffectation.css';

const BASE='/api/parc-actif';

async function api(path,options={}){
    const r=await fetch(BASE+path,{
        ...options,
        redirect:'error'
    });

    const data=await r.json();

    if(!r.ok){
        throw new Error(data.error||data.message||'HTTP '+r.status);
    }

    return data;
}

const champs=[
    ['type_contrat','Type de contrat'],
    ['reference_contrat','Référence du contrat'],
    ['ca_minimum','CA minimum (€)'],
    ['periodicite_ca','Périodicité'],
    ['remarque','Remarques'],
    ['intervenant','Intervenant']
];

export default function ContratsDossier({
    cameraId,
    affectationId,
    initialTab='contrat'
}){

    const [liste,setListe]=useState([]);
    const [journal,setJournal]=useState([]);
    const [id,setId]=useState('');
    const [fiche,setFiche]=useState(null);
    const [form,setForm]=useState({});
    const [tab,setTab]=useState(initialTab);
    const [type,setType]=useState('Contrat');
    const [file,setFile]=useState(null);
    const [intervenant,setIntervenant]=useState('');
    const [erreur,setErreur]=useState('');
    const [message,setMessage]=useState('');
    const [busy,setBusy]=useState(false);
    const [loading,setLoading]=useState(true);
    const [revision,setRevision]=useState(0);

    useEffect(()=>{
        let ok=true;

        setLoading(true);

        api('/historique/'+cameraId).then(r=>{
            if(!ok)return;

            const selection=r.affectations.filter(
                x=>Number(x.id)===Number(affectationId)
            );

            if(selection.length!==1){
                setListe([]);
                setJournal([]);
                setId('');
                throw new Error('Dossier contractuel introuvable.');
            }

            setListe(selection);

            setJournal(r.historique.filter(
                h=>Number(h.affectation_id)===Number(affectationId)
            ));

            setId(String(affectationId));

        }).catch(e=>{
            if(ok)setErreur(e.message);
        }).finally(()=>{
            if(ok)setLoading(false);
        });

        return ()=>{ok=false};

    },[cameraId,affectationId,revision]);

    useEffect(()=>{
        let ok=true;

        setFiche(null);
        setFile(null);

        if(!id)return;

        api('/'+id).then(r=>{
            if(!ok)return;

            if(
                Number(r.affectation.id)!==Number(affectationId)
                || Number(r.affectation.camera_id)!==Number(cameraId)
            ){
                throw new Error('Dossier incoherent : operation bloquee.');
            }

            setFiche(r);

            const f={};

            champs.forEach(([k])=>{
                f[k]=r.affectation[k]??'';
            });

            f.intervenant='';

            setForm(f);

            if(Number(r.affectation.actif)===1){
                setType(t=>t==='PV restitution'?'Contrat':t);
            }

        }).catch(e=>{
            if(ok)setErreur(e.message);
        });

        return ()=>{ok=false};

    },[id,cameraId,affectationId,revision]);

    const a=fiche?.affectation;
    const active=Number(a?.actif)===1;

    function changer(k,v){
        setForm(old=>({...old,[k]:v}));
    }

    async function action(fn,msg){
        if(busy)return;

        setBusy(true);
        setErreur('');
        setMessage('');

        try{
            await fn();
            setMessage(msg);
            setRevision(v=>v+1);
        }catch(e){
            setErreur(e.message);
        }finally{
            setBusy(false);
        }
    }

    // IMPRESSION_CONTRAT_MODULE2

    function imprimerContrat(){

        if(!a)return;

        const w=window.open(
            '',
            '_blank',
            'width=900,height=800'
        );

        if(!w){
            setErreur('Autorisez les fenêtres contextuelles.');
            return;
        }

        w.opener=null;

        const d=w.document;

        d.title='SMILE - Fiche contractuelle';

        const style=d.createElement('style');

        style.textContent=
            '@page{size:A4;margin:15mm}'+
            'body{font-family:Arial;color:#171c25}'+
            'h1{border-bottom:4px solid #deb435;padding:15px 0}'+
            'table{width:100%;border-collapse:collapse}'+
            'th,td{border:1px solid #bbb;padding:10px;text-align:left}'+
            'th{background:#f7f6f2;width:35%}'+
            'td{white-space:pre-wrap;overflow-wrap:anywhere}';

        d.head.appendChild(style);

        const h=d.createElement('h1');

        h.textContent='SMILE — Fiche contractuelle';

        d.body.appendChild(h);

        const table=d.createElement('table');

        const lignes=[
            ['Affectation',a.id],
            ['Cabinet',a.cabinet],
            ['Région',a.region],
            ['Modèle caméra',a.camera_modele],
            ['Numéro de série',a.camera_sn],
            ['Date affectation',a.date_affectation],
            ['Date restitution',a.date_restitution],
            ['Statut',active?'Active':'Clôturée'],
            ['Type de contrat',a.type_contrat],
            ['Référence',a.reference_contrat],
            ['CA minimum (€)',a.ca_minimum],
            ['Périodicité',a.periodicite_ca],
            ['Technicien',a.technicien],
            ['Remarques',a.remarque]
        ];

        for(const [nom,valeur] of lignes){

            const tr=d.createElement('tr');
            const th=d.createElement('th');
            const td=d.createElement('td');

            th.textContent=nom;

            td.textContent=valeur===null||
                valeur===undefined||valeur===''?
                'Non renseigné':String(valeur);

            tr.append(th,td);
            table.appendChild(tr);
        }

        d.body.appendChild(table);

        const note=d.createElement('p');

        note.textContent=
            'Synthèse des données enregistrées. '+
            'Ne remplace pas le contrat signé.';

        d.body.appendChild(note);

        w.focus();
        w.print();
    }

    function contrat(e){
        e.preventDefault();

        if(
            !active ||
            Number(id)!==Number(affectationId) ||
            Number(a?.id)!==Number(affectationId)
        )return;

        if(form.ca_minimum!==''&&!form.periodicite_ca){
            setErreur('Périodicité obligatoire.');
            return;
        }

        action(()=>api('/'+id+'/contrat',{
            method:'PUT',
            headers:{
                'Content-Type':'application/json'
            },
            body:JSON.stringify({
                ...form,
                ca_minimum:form.ca_minimum===''?
                    null:form.ca_minimum,
                periodicite_ca:form.periodicite_ca||null
            })
        }),'Contrat enregistré.');
    }

    function document(e){
        e.preventDefault();

        if(
            Number(id)!==Number(affectationId) ||
            Number(a?.id)!==Number(affectationId)
        )return;

        if(!file||file.size<1||
           file.size>10485760||
           !file.name.toLowerCase().endsWith('.pdf')){
            setErreur('PDF valide de 10 Mo maximum obligatoire.');
            return;
        }

        if(active&&type==='PV restitution'){
            setErreur('La restitution doit être clôturée.');
            return;
        }

        const data=new FormData();

        data.append('file',file);
        data.append('type_document',type);
        data.append('intervenant',intervenant);

        action(()=>api('/'+id+'/documents',{
            method:'POST',
            body:data
        }),'Document archivé.');
    }

    return (
        <section className="ga-module">

            <h2>Dossier contractuel #{affectationId}</h2>

            {erreur&&<p role="alert" className="ga-error">
                {erreur}
            </p>}

            {message&&<p role="status" className="ga-success">
                {message}
            </p>}

            {loading&&<p>Chargement...</p>}

            {!loading&&!liste.length&&
                <p>Aucune affectation enregistrée.</p>
            }

            {liste.length>0&&(
                <select
                    value={id}
                    disabled={true}
                    onChange={e=>{
                        setFiche(null);
                        setId(e.target.value);
                        setMessage('');
                        setErreur('');
                    }}
                >
                    {liste.map(x=>(
                        <option key={x.id} value={x.id}>
                            #{x.id} — {x.cabinet} —
                            {Number(x.actif)===1?' Active':' Clôturée'}
                        </option>
                    ))}
                </select>
            )}

            <nav className="ga-tabs">
                {[
                    ['contrat','Contrat'],
                    ['documents','Documents'],
                    ['historique','Historique']
                ].map(([k,label])=>(
                    <button
                        type="button"
                        key={k}
                        disabled={busy}
                        className={tab===k?'ga-primary':''}
                        onClick={()=>setTab(k)}
                    >{label}</button>
                ))}
            </nav>

            {a&&(
                <article className="ga-card">
                    <strong>{a.cabinet}</strong>

    <button
        type="button"
        disabled={busy}
        onClick={imprimerContrat}
    >
        Imprimer la fiche contractuelle
    </button>
                    <span>{active?'Affectation active':'Affectation clôturée'}</span>
                    <span>Affectation : {a.date_affectation||'Non renseignée'}</span>
                    <span>Restitution : {a.date_restitution||'Non renseignée'}</span>
                </article>
            )}

            {a&&tab==='contrat'&&(
                <form className="ga-form" onSubmit={contrat}>

                    {champs.filter(
                        ([k])=>active||k!=='intervenant'
                    ).map(([k,label])=>(
                        <label key={k}>
                            {label}

                            {k==='periodicite_ca'?
                                <select
                                    disabled={!active||busy}
                                    value={form[k]??''}
                                    onChange={e=>changer(k,e.target.value)}
                                >
                                    <option value="">Non renseignée</option>
                                    <option>Mensuelle</option>
                                    <option>Trimestrielle</option>
                                    <option>Annuelle</option>
                                </select>
                            :k==='remarque'?
                                <textarea
                                    disabled={!active||busy}
                                    value={form[k]??''}
                                    onChange={e=>changer(k,e.target.value)}
                                />
                            :
                                <input
                                    type={k==='ca_minimum'?'number':'text'}
                                    min={k==='ca_minimum'?0:undefined}
                                    max={k==='ca_minimum'?9999999999.99:undefined}
                                    step={k==='ca_minimum'?'0.01':undefined}
                                    maxLength={150}
                                    required={k==='intervenant'}
                                    disabled={!active||busy}
                                    value={form[k]??''}
                                    onChange={e=>changer(k,e.target.value)}
                                />
                            }
                        </label>
                    ))}

                    {active?
                        <button
                            type="submit"
                            className="ga-primary"
                            disabled={busy}
                        >
                            Enregistrer le contrat
                        </button>
                    :
                        <p>Contrat clôturé — lecture seule.</p>
                    }

                </form>
            )}

            {a&&tab==='documents'&&(
                <>
                    <form
                        key={id+'-'+revision}
                        className="ga-form"
                        onSubmit={document}
                    >
                        <label>Type de document
                            <select
                                disabled={busy}
                                value={type}
                                onChange={e=>setType(e.target.value)}
                            >
                                <option>Contrat</option>
                                <option value="PV reception">
                                    PV de réception
                                </option>
                                <option
                                    value="PV restitution"
                                    disabled={active}
                                >
                                    PV de restitution
                                </option>
                            </select>
                        </label>

                        <label>Document PDF
                            <input
                                required
                                disabled={busy}
                                type="file"
                                accept=".pdf,application/pdf"
                                onChange={e=>setFile(e.target.files?.[0]??null)}
                            />
                        </label>

                        <label>Intervenant
                            <input
                                required
                                maxLength={150}
                                disabled={busy}
                                value={intervenant}
                                onChange={e=>setIntervenant(e.target.value)}
                            />
                        </label>

                        <button
                            type="submit"
                            disabled={busy}
                            className="ga-primary"
                        >
                            Archiver le PDF
                        </button>

                    </form>

                    <h3>Documents archivés</h3>

                    {!fiche.documents.length&&
                        <p>Aucun document.</p>
                    }

                    {fiche.documents.map(d=>(
                        <article key={d.id} className="ga-card">
                            <strong>{d.type_document}</strong>
                            <span>{d.nom_original}</span>
                            <small>{d.date_ajout} — {d.intervenant}</small>
                            <a href={BASE+'/documents/'+d.id+'/telecharger'}>
                                Télécharger le PDF
                            </a>
                        </article>
                    ))}
                </>
            )}

            {tab==='historique'&&(
                <>
                    <h3>Historique des cabinets</h3>

                    {liste.map(x=>(
                        <article key={x.id} className="ga-card">
                            <strong>{x.cabinet}</strong>
                            <span>
                                {x.date_affectation||'Date inconnue'}
                                {' → '}
                                {x.date_restitution||
                                    (Number(x.actif)===1?'En cours':'Date inconnue')}
                            </span>
                            <span>
                                CA minimum : {x.ca_minimum??'Non renseigné'}
                                {' '}{x.periodicite_ca||''}
                            </span>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={()=>{
                                    setId(String(x.id));
                                    setTab('documents');
                                }}
                            >
                                Consulter les documents
                            </button>
                        </article>
                    ))}

                    <h3>Journal des opérations</h3>

                    {journal.map(h=>(
                        <article key={h.id} className="ga-card">
                            <strong>{h.action}</strong>
                            <span>Affectation #{h.affectation_id}</span>
                            <small>{h.date_action} — {h.intervenant}</small>
                        </article>
                    ))}
                </>
            )}

        </section>
    );
}
