// GED_DOCUMENTS_GENERAUX_V1
import GedDocuments from './GedDocuments.jsx';
import {useEffect,useState} from 'react';
import './Ged.css';

const EMPTY={
    q:'',
    type_document:'',
    cabinet:'',
    region:'',
    camera_modele:'',
    etat_contrat:'',
    debut:'',
    fin:''
};

const LABELS={
    type_document:'Type de document',
    cabinet:'Cabinet',
    region:'Région',
    camera_modele:'Modèle caméra',
    etat_contrat:'État du contrat'
};

const label=value=>({
    'PV reception':'PV de réception',
    'PV restitution':'PV de restitution',
    'Cloture':'Clôturé'
}[value]||value);

const size=value=>{
    if(value<1024)return value+' o';
    if(value<1048576)return (value/1024).toFixed(1)+' Ko';
    return (value/1048576).toFixed(2)+' Mo';
};

const date=value=>{
    if(!value)return '—';
    const d=new Date(value.replace(' ','T'));
    return Number.isNaN(d.getTime())
        ?value
        :d.toLocaleDateString('fr-FR');
};

function GedContrats(){

    const [filters,setFilters]=useState({...EMPTY});
    const [data,setData]=useState(null);
    const [loading,setLoading]=useState(true);
    const [error,setError]=useState('');
    const [revision,setRevision]=useState(0);
    const [page,setPage]=useState(1);
    const [detail,setDetail]=useState(null);

    useEffect(()=>{

        const controller=new AbortController();

        let active=true;

        const timer=setTimeout(
            ()=>controller.abort(),15000
        );

        setLoading(true);
        setError('');

        const params=new URLSearchParams();

        Object.entries(filters).forEach(([k,v])=>{
            if(v!=='')params.set(k,v);
        });

        fetch('/api/ged?'+params,{
            signal:controller.signal,
            cache:'no-store'
        })
        .then(async r=>{

            const d=await r.json();

            if(!r.ok){
                throw new Error(d.error||'Erreur HTTP '+r.status);
            }

            if(
                d.version_ged!==1||
                !Array.isArray(d.documents)
            ){
                throw new Error('Réponse GED invalide');
            }

            return d;
        })
        .then(d=>{

            if(active){
                setData(d);
                setPage(1);
            }
        })
        .catch(e=>{

            if(active){
                setError(
                    e.name==='AbortError'
                    ?'Délai de réponse dépassé'
                    :e.message
                );
            }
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

    useEffect(()=>{

        if(!detail)return;

        const close=e=>{
            if(e.key==='Escape')setDetail(null);
        };

        window.addEventListener('keydown',close);

        return ()=>window.removeEventListener('keydown',close);

    },[detail]);

    const update=(k,v)=>{
        setFilters(old=>({...old,[k]:v}));
    };

    const rows=data?.documents||[];
    const stats=data?.stats;
    const pages=Math.max(1,Math.ceil(rows.length/20));

    function exportCsv(){

        const columns=[
            ['id','ID'],
            ['type_document','Type'],
            ['nom_original','Document'],
            ['cabinet','Cabinet'],
            ['region','Région'],
            ['camera_sn','SN caméra'],
            ['camera_modele','Modèle'],
            ['reference_contrat','Contrat'],
            ['affectation_id','Affectation'],
            ['date_ajout','Date'],
            ['intervenant','Intervenant'],
            ['taille_octets','Taille octets'],
            ['sha256','SHA256']
        ];

        const escape=value=>{

            let s=String(value??'');

            if(/^[\s]*[=+\-@]/.test(s)||
               /^[\t\r\n]/.test(s)){
                s="'"+s;
            }

            return '"'+s.replaceAll('"','""')+'"';
        };

        const csv=[
            columns.map(x=>escape(x[1])).join(';'),
            ...rows.map(row=>
                columns.map(x=>escape(row[x[0]])).join(';')
            )
        ].join('\r\n');

        const url=URL.createObjectURL(
            new Blob(['\uFEFF',csv],{
                type:'text/csv;charset=utf-8'
            })
        );

        const a=document.createElement('a');

        a.href=url;
        a.download='SMILE_GED.csv';

        a.click();

        setTimeout(()=>URL.revokeObjectURL(url),1000);
    }

    return (
        <section className="m6-ged">

            <header className="m6-header">
                <div>
                    <h1>Gestion électronique des documents</h1>
                    <p>Laboratoire Smile — Archives documentaires</p>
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
            </header>

            <p className="m6-note">
                Les contrats et PV des affectations sont
                centralisés automatiquement, sans duplication.
            </p>

            {loading&&<p>Chargement des documents...</p>}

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
                        ['Contrats',stats.contrats],
                        ['PV réception',stats.pv_reception],
                        ['PV restitution',stats.pv_restitution],
                        ['Cabinets',stats.cabinets],
                        ['Équipements',stats.equipements],
                        ['Archives actives',stats.documents_actifs],
                        ['Archives historiques',stats.documents_clotures],
                        ['Volume total',size(stats.taille_octets)]
                    ].map(([name,value])=>(
                        <article key={name}>
                            <small>{name}</small>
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
                        placeholder="Document, cabinet, SN..."
                        value={filters.q}
                        onChange={e=>update('q',e.target.value)}
                    />
                </label>

                {Object.entries(LABELS).map(([k,name])=>(
                    <label key={k}>
                        {name}

                        <select
                            value={filters[k]}
                            onChange={e=>update(k,e.target.value)}
                        >
                            <option value="">Tous</option>

                            {(k==='etat_contrat'
                                ?['Actif','Cloture']
                                :k==='type_document'
                                ?['Contrat','PV reception','PV restitution']
                                :data?.options?.[k]||[]
                            ).map(v=>(
                                <option key={v} value={v}>
                                    {label(v)}
                                </option>
                            ))}

                        </select>
                    </label>
                ))}

                <label>
                    Du
                    <input
                        type="date"
                        value={filters.debut}
                        onChange={e=>update('debut',e.target.value)}
                    />
                </label>

                <label>
                    Au
                    <input
                        type="date"
                        value={filters.fin}
                        onChange={e=>update('fin',e.target.value)}
                    />
                </label>

                <button onClick={()=>setFilters({...EMPTY})}>
                    Réinitialiser
                </button>

            </div>

            {!loading&&!error&&data&&(
                <>
                    <h2>{rows.length} document(s)</h2>

                    {!rows.length?(
                        <div className="m6-empty">
                            Aucun document correspondant.
                        </div>
                    ):(
                        <div className="m6-table">
                            <table>
                                <thead>
                                    <tr>
                                        {[
                                            'Type','Document','Cabinet',
                                            'Caméra','État','Date',
                                            'Taille','Actions'
                                        ].map(x=>(
                                            <th key={x}>{x}</th>
                                        ))}
                                    </tr>
                                </thead>

                                <tbody>
                                    {rows.slice(
                                        (page-1)*20,page*20
                                    ).map(row=>(
                                        <tr key={row.id}>
                                            <td>{label(row.type_document)}</td>
                                            <td>{row.nom_original}</td>
                                            <td>{row.cabinet||'—'}</td>
                                            <td>
                                                {row.camera_modele||'—'}
                                                <small>{row.camera_sn||'—'}</small>
                                            </td>
                                            <td>
                                                <span className={
                                                    row.actif===1
                                                    ?'m6-active'
                                                    :'m6-closed'
                                                }>
                                                    {label(row.etat_contrat)}
                                                </span>
                                            </td>
                                            <td>{date(row.date_ajout)}</td>
                                            <td>{size(row.taille_octets)}</td>
                                            <td>
                                                <button onClick={()=>setDetail(row)}>
                                                    Détails
                                                </button>

                                                <a href={
                                                    '/api/parc-actif/documents/'
                                                    +row.id+'/telecharger'
                                                }>
                                                    Télécharger
                                                </a>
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
                            onClick={()=>setPage(x=>x-1)}
                        >
                            Précédent
                        </button>

                        <span>Page {page} / {pages}</span>

                        <button
                            disabled={page>=pages}
                            onClick={()=>setPage(x=>x+1)}
                        >
                            Suivant
                        </button>
                    </div>
                </>
            )}

            {detail&&(
                <div className="m6-overlay">
                    <section
                        className="m6-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Fiche documentaire"
                    >
                        <header>
                            <h2>Fiche documentaire #{detail.id}</h2>

                            <button
                                autoFocus
                                onClick={()=>setDetail(null)}
                            >
                                Fermer
                            </button>
                        </header>

                        <dl>
                            {[
                                ['Document',detail.nom_original],
                                ['Type',label(detail.type_document)],
                                ['Cabinet',detail.cabinet],
                                ['Région',detail.region],
                                ['Caméra',detail.camera_modele],
                                ['Numéro de série',detail.camera_sn],
                                ['Matériel',detail.camera_id],
                                ['Affectation',detail.affectation_id],
                                ['Référence contrat',detail.reference_contrat],
                                ['Intervenant',detail.intervenant],
                                ['Date',date(detail.date_ajout)],
                                ['Taille',size(detail.taille_octets)],
                                ['SHA256',detail.sha256]
                            ].map(([name,value])=>(
                                <div key={name}>
                                    <dt>{name}</dt>
                                    <dd>{value??'Non renseigné'}</dd>
                                </div>
                            ))}
                        </dl>

                        <a href={
                            '/api/parc-actif/documents/'
                            +detail.id+'/telecharger'
                        }>
                            Télécharger le document
                        </a>

                    </section>
                </div>
            )}

        </section>
    );
}


export default function Ged(){

    const [section,setSection]=useState('contrats');

    return (
        <div className="m6-root">

            <nav className="m6-subnav">

                <button
                    className={section==='contrats'?'active':''}
                    onClick={()=>setSection('contrats')}
                >
                    Contrats et PV
                </button>

                <button
                    className={section==='documents'?'active':''}
                    onClick={()=>setSection('documents')}
                >
                    Documents généraux
                </button>

            </nav>

            {section==='contrats'
                ?<GedContrats />
                :<GedDocuments />
            }

        </div>
    );
}
