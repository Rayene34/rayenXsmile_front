import {useEffect,useState} from 'react';
import ContratsDossier from './ContratsDossier.jsx';
import './Contrats.css';

const EMPTY={
    q:'',
    cabinet:'',
    region:'',
    type_contrat:'',
    periodicite_ca:'',
    etat_contrat:'',
    document:''
};

const value=v=>v==null||v===''?'Non renseigné':v;

const euro=v=>v==null
    ? 'Non renseigné'
    : new Intl.NumberFormat('fr-FR',{
        style:'currency',
        currency:'EUR'
    }).format(v);

const pct=v=>v==null?'—':v+' %';

function Badge({ok,children}){
    return <span className={
        'm5-badge '+(ok?'m5-ok':'m5-warn')
    }>{children}</span>;
}

function Kpi({label,number,detail}){
    return <article className="m5-kpi">
        <span>{label}</span>
        <strong>{number}</strong>
        {detail&&<small>{detail}</small>}
    </article>;
}

function exportCsv(rows){

    const columns=[
        ['id','Affectation'],
        ['cabinet','Cabinet'],
        ['region','Région'],
        ['camera_sn','SN caméra'],
        ['camera_modele','Modèle'],
        ['etat_contrat','État'],
        ['type_contrat','Type contrat'],
        ['reference_contrat','Référence'],
        ['ca_minimum','CA minimum'],
        ['periodicite_ca','Périodicité'],
        ['ca_mensuel_equivalent','Équivalent mensuel'],
        ['date_affectation','Affectation'],
        ['date_restitution','Restitution'],
        ['contrats_pdf','Contrats PDF'],
        ['pv_reception','PV réception'],
        ['pv_restitution','PV restitution']
    ];

    const cell=v=>{

        let s=String(v??'');

        if(/^[\s]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)){
            s="'"+s;
        }

        return '"'+s.replaceAll('"','""')+'"';
    };

    const csv=[
        columns.map(c=>cell(c[1])).join(';'),
        ...rows.map(r=>columns.map(c=>cell(r[c[0]])).join(';'))
    ].join('\r\n');

    const url=URL.createObjectURL(
        new Blob(['\uFEFF',csv],{
            type:'text/csv;charset=utf-8'
        })
    );

    const a=document.createElement('a');

    a.href=url;
    a.download='Smile-Contrats-'+
        new Date().toISOString().slice(0,10)+'.csv';

    a.click();

    setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export default function Contrats(){

    const [filters,setFilters]=useState({...EMPTY});
    const [data,setData]=useState(null);
    const [loading,setLoading]=useState(true);
    const [error,setError]=useState('');
    const [revision,setRevision]=useState(0);
    const [page,setPage]=useState(1);
    const [selected,setSelected]=useState(null);

    useEffect(()=>{

        const controller=new AbortController();

        const timer=setTimeout(
            ()=>controller.abort(),15000
        );

        let active=true;

        setLoading(true);
        setError('');

        const query=new URLSearchParams(
            Object.entries(filters).filter(([,v])=>v!=='')
        );

        fetch('/api/contrats?'+query,{
            signal:controller.signal,
            cache:'no-store',
            redirect:'error'
        })
        .then(async r=>{

            const d=await r.json();

            if(!r.ok){
                throw new Error(d.error||'HTTP '+r.status);
            }

            if(d.version_contrats!==1){
                throw new Error('Version API incorrecte.');
            }

            return d;
        })
        .then(d=>{
            if(active)setData(d);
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

    const change=(key,v)=>{
        setFilters(old=>({...old,[key]:v}));
        setPage(1);
    };

    const close=()=>{
        setSelected(null);
        setRevision(x=>x+1);
    };

    const rows=data?.contrats??[];
    const stats=data?.stats;
    const pages=Math.max(1,Math.ceil(rows.length/20));
    const currentPage=Math.min(page,pages);

    const visible=rows.slice(
        (currentPage-1)*20,currentPage*20
    );

    function select(key,label,options){

        return <label className="m5-field">

            <span>{label}</span>

            <select
                value={filters[key]}
                onChange={e=>change(key,e.target.value)}
            >

                <option value="">Tous</option>

                {options.map(o=>{

                    const item=typeof o==='string'
                        ? {value:o,label:o}:o;

                    return <option
                        key={item.value}
                        value={item.value}
                    >{item.label}</option>;
                })}

            </select>

        </label>;
    }

    return <section className="m5-page">

        <header className="m5-header">

            <div>
                <small>PARC SMILE · MODULE 05</small>
                <h1>Gestion des contrats</h1>
                <p>
                    Contrats, objectifs, documents et historique.
                </p>
            </div>

            <div className="m5-actions">

                <button onClick={()=>setRevision(x=>x+1)}>
                    Actualiser
                </button>

                <button
                    className="m5-primary"
                    disabled={!rows.length||loading||!!error}
                    onClick={()=>exportCsv(rows)}
                >
                    Exporter CSV
                </button>

            </div>

        </header>

        {error&&<div role="alert" className="m5-error">
            {error}
            <button onClick={()=>setRevision(x=>x+1)}>
                Réessayer
            </button>
        </div>}

        <div className="m5-filters">

            <label className="m5-field">

                <span>Recherche</span>

                <input
                    value={filters.q}
                    maxLength={255}
                    placeholder="Cabinet, SN, référence..."
                    onChange={e=>change('q',e.target.value)}
                />

            </label>

            {select('etat_contrat','État',[
                {value:'Actif',label:'Actif'},
                {value:'Cloture',label:'Clôturé'}
            ])}

            {select(
                'cabinet','Cabinet',
                data?.options.cabinet??[]
            )}

            {select(
                'region','Région',
                data?.options.region??[]
            )}

            {select(
                'type_contrat','Type de contrat',
                data?.options.type_contrat??[]
            )}

            {select('periodicite_ca','Périodicité',[
                'Mensuelle','Trimestrielle','Annuelle'
            ])}

            {select('document','Documents',[
                {value:'complet',label:'Dossier complet'},
                {value:'incomplet',label:'Dossier incomplet'},
                {value:'sans_contrat',label:'Contrat absent'},
                {value:'sans_pv',label:'PV réception absent'},
                {
                    value:'sans_pv_restitution',
                    label:'PV restitution absent'
                }
            ])}

            <button onClick={()=>{
                setFilters({...EMPTY});
                setPage(1);
            }}>
                Réinitialiser
            </button>

        </div>

        {loading&&<p role="status">Chargement…</p>}

        {stats&&!error&&!loading&&<>

            <div className="m5-kpis">

                <Kpi label="Dossiers contractuels"
                    number={stats.total}/>

                <Kpi label="Affectations actives"
                    number={stats.actifs}/>

                <Kpi label="Affectations clôturées"
                    number={stats.clotures}/>

                <Kpi label="Dossiers complets"
                    number={stats.dossiers_complets}
                    detail={pct(stats.conformite_documentaire_pct)}/>

                <Kpi label="Contrats PDF manquants"
                    number={stats.contrats_manquants}/>

                <Kpi label="PV réception manquants"
                    number={stats.pv_reception_manquants}/>

                <Kpi label="PV restitution manquants"
                    number={stats.pv_restitution_manquants}/>

                <Kpi label="CA minimum mensuel connu"
                    number={euro(stats.ca_minimum_mensuel)}
                    detail={'Couverture : '+pct(stats.couverture_ca_pct)}/>

                <Kpi label="CA minimum annuel connu"
                    number={euro(stats.ca_minimum_annuel)}
                    detail={stats.ca_manquants+' objectifs actifs manquants'}/>

            </div>

            <div className="m5-note">
                Un dossier correspond à une affectation.
                La présence des documents ne vaut pas validation juridique.
                Les objectifs de CA ne représentent pas le CA réalisé.
            </div>

            <div className="m5-tablebox">

                <div className="m5-tableheading">
                    <strong>Liste des dossiers</strong>
                    <span>{rows.length} résultat(s)</span>
                </div>

                <div className="m5-scroll">

                    <table className="m5-table">

                        <thead>
                            <tr>
                                <th>Cabinet</th>
                                <th>Caméra / SN</th>
                                <th>État</th>
                                <th>Contrat</th>
                                <th>CA minimum</th>
                                <th>Documents</th>
                                <th>Affectation</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>

                        {visible.map(r=><tr key={r.id}>

                            <td>
                                <strong>{value(r.cabinet)}</strong>
                                <small>{value(r.region)}</small>
                            </td>

                            <td>
                                {value(r.camera_modele)}
                                <small>{value(r.camera_sn)}</small>
                            </td>

                            <td>
                                <Badge ok={r.actif===1}>
                                    {r.actif===1?'Actif':'Clôturé'}
                                </Badge>
                            </td>

                            <td>
                                {value(r.type_contrat)}
                                <small>{value(r.reference_contrat)}</small>
                            </td>

                            <td>
                                {euro(r.ca_minimum)}
                                <small>{value(r.periodicite_ca)}</small>
                            </td>

                            <td>

                                <Badge ok={r.contrats_pdf>0}>
                                    Contrat {r.contrats_pdf>0?'OK':'absent'}
                                </Badge>

                                <Badge ok={r.pv_reception>0}>
                                    PV réception {r.pv_reception>0?'OK':'absent'}
                                </Badge>

                                {r.actif===0&&
                                    <Badge ok={r.pv_restitution>0}>
                                        PV retour {r.pv_restitution>0?'OK':'absent'}
                                    </Badge>
                                }

                            </td>

                            <td>
                                {value(r.date_affectation)}
                                {r.date_restitution&&
                                    <small>
                                        Retour : {r.date_restitution}
                                    </small>
                                }
                            </td>

                            <td>
                                <button onClick={()=>setSelected(r)}>
                                    Ouvrir
                                </button>
                            </td>

                        </tr>)}

                        {!visible.length&&
                            <tr>
                                <td colSpan={8}>
                                    Aucun dossier correspondant.
                                </td>
                            </tr>
                        }

                        </tbody>

                    </table>

                </div>

                <div className="m5-pagination">

                    <button
                        disabled={currentPage<=1}
                        onClick={()=>setPage(currentPage-1)}
                    >
                        Précédent
                    </button>

                    <span>Page {currentPage} / {pages}</span>

                    <button
                        disabled={currentPage>=pages}
                        onClick={()=>setPage(currentPage+1)}
                    >
                        Suivant
                    </button>

                </div>

            </div>

        </>}

        {selected&&

            <div className="m5-overlay">

                <section
                    className="m5-modal"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Dossier contractuel"
                >

                    <header>

                        <div>
                            <h2>{value(selected.cabinet)}</h2>
                            <p>
                                Affectation #{selected.id}
                                {' · '}
                                {value(selected.camera_sn)}
                            </p>
                        </div>

                        <button onClick={close}>Fermer</button>

                    </header>

                    <ContratsDossier
                        key={selected.id}
                        cameraId={selected.camera_id}
                        affectationId={selected.id}
                        initialTab="contrat"
                    />

                </section>

            </div>
        }

    </section>;
}
