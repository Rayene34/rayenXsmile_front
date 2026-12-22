import {
    useEffect,
    useMemo,
    useState
} from 'react';

import './Analytics.css';

const LABELS = {
    marque: 'Marque',
    modele: 'Modèle',
    region: 'Région',
    cabinet: 'Cabinet',
    statut: 'Statut',
    categorie: 'Catégorie'
};

const EMPTY = {
    marque:'',
    modele:'',
    region:'',
    cabinet:'',
    statut:'',
    categorie:''
};

const dateLocale = () => {
    const d = new Date();

    return [
        d.getFullYear(),
        String(d.getMonth()+1).padStart(2,'0'),
        String(d.getDate()).padStart(2,'0')
    ].join('-');
};

const number = v =>
    v === null || v === undefined
    ? 'Non renseigné'
    : new Intl.NumberFormat('fr-FR',{
        maximumFractionDigits:2
    }).format(v);

const percent = v =>
    v === null || v === undefined
    ? 'Non calculable'
    : number(v)+' %';

const euro = v =>
    v === null || v === undefined
    ? 'Non renseigné'
    : new Intl.NumberFormat('fr-FR',{
        style:'currency',
        currency:'EUR'
    }).format(v);

function Kpi({label,value,detail}){
    return (
        <div className="a4-kpi">
            <span>{label}</span>
            <strong>{value}</strong>
            {detail && <small>{detail}</small>}
        </div>
    );
}

function Panel({title,children}){
    return (
        <section className="a4-panel">
            <h3>{title}</h3>
            {children}
        </section>
    );
}

function Bars({items=[],field='total'}){
    const max = Math.max(
        1,...items.map(x=>Number(x[field]||0))
    );

    if(!items.length){
        return (
            <p className="a4-empty">
                Aucune donnée disponible.
            </p>
        );
    }

    return (
        <div className="a4-bars">
            {items.map((item,i)=>(
                <div
                    className="a4-bar-row"
                    key={i}
                >
                    <div className="a4-bar-label">
                        <span>{item.libelle}</span>
                        <strong>
                            {number(item[field])}
                        </strong>
                    </div>

                    <div className="a4-track">
                        <div
                            className="a4-fill"
                            style={{
                                width:
                                    100*
                                    Number(item[field]||0)
                                    /max+'%'
                            }}
                        />
                    </div>
                </div>
            ))}
        </div>
    );
}

function Table({headers,rows}){
    return (
        <div className="a4-table-wrap">
            <table className="a4-table">
                <thead>
                    <tr>
                        {headers.map((h,i)=>(
                            <th key={i}>{h}</th>
                        ))}
                    </tr>
                </thead>

                <tbody>
                    {rows.length ? rows.map(
                        (row,i)=>(
                            <tr key={i}>
                                {row.map((v,j)=>(
                                    <td key={j}>{v}</td>
                                ))}
                            </tr>
                        )
                    ):(
                        <tr>
                            <td
                                colSpan={headers.length}
                                className="a4-empty"
                            >
                                Aucune donnée disponible.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}

function csvCell(value){
    let s = String(value ?? '');

    // Protection contre les formules CSV.
    if(
        typeof value === 'string' &&
        /^[\s]*[=+\-@]/.test(s)
    ){
        s = "'"+s;
    }

    return '"'+s.replace(/"/g,'""')+'"';
}

function downloadCsv(name,headers,rows){
    const csv = '\uFEFF'+[
        headers,...rows
    ].map(
        row=>row.map(csvCell).join(';')
    ).join('\r\n');

    const url = URL.createObjectURL(
        new Blob([csv],{
            type:'text/csv;charset=utf-8'
        })
    );

    const a = document.createElement('a');

    a.href=url;
    a.download=name;

    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(
        ()=>URL.revokeObjectURL(url),
        1000
    );
}

export default function Analytics(){

    const [filtres,setFiltres] =
        useState({...EMPTY});

    const [debut,setDebut] = useState(
        new Date().getFullYear()+'-01-01'
    );

    const [fin,setFin] =
        useState(dateLocale());

    const [appliques,setAppliques] =
        useState({
            ...EMPTY,
            debut:new Date().getFullYear()+'-01-01',
            fin:dateLocale()
        });

    const [data,setData] = useState(null);
    const [loading,setLoading] = useState(true);
    const [error,setError] = useState('');
    const [refresh,setRefresh] = useState(0);
    const [onglet,setOnglet] = useState('parc');
    const [dimension,setDimension] =
        useState('marque');

    const [recherche,setRecherche] =
        useState('');

    const [page,setPage] = useState(1);

    useEffect(()=>{
        const controller = new AbortController();

        const timeout = setTimeout(
            ()=>controller.abort(),
            15000
        );

        let actif = true;

        setLoading(true);
        setError('');
        setData(null);
        setPage(1);

        const params = new URLSearchParams(
            appliques
        );

        fetch('/api/analytics?'+params,{
            signal:controller.signal,
            cache:'no-store'
        })
        .then(async r=>{
            const json = await r.json();

            if(!r.ok){
                throw new Error(
                    json.error || 'Erreur HTTP '+r.status
                );
            }

            if(json.version_analytics!==1){
                throw new Error(
                    'Version Analytics incompatible'
                );
            }

            return json;
        })
        .then(json=>{
            if(actif){
                setData(json);
            }
        })
        .catch(e=>{
            if(actif){
                setError(
                    e.name==='AbortError'
                    ? 'Délai de réponse dépassé.'
                    : e.message
                );
            }
        })
        .finally(()=>{
            clearTimeout(timeout);

            if(actif){
                setLoading(false);
            }
        });

        return ()=>{
            actif=false;
            clearTimeout(timeout);
            controller.abort();
        };

    },[appliques,refresh]);

    const lignes = useMemo(()=>{
        const q = recherche
            .trim()
            .toLowerCase();

        return (data?.materiels || [])
            .filter(r=>
                !q ||
                [
                    r.marque,
                    r.modele,
                    r.cabinet,
                    r.region,
                    r.numero_serie,
                    r.statut
                ].some(v=>
                    String(v||'')
                    .toLowerCase()
                    .includes(q)
                )
            );

    },[data,recherche]);

    const pages = Math.max(
        1,Math.ceil(lignes.length/25)
    );

    const appliquer = e=>{
        e.preventDefault();

        setAppliques({
            ...filtres,debut,fin
        });
    };

    const reset = ()=>{
        const d =
            new Date().getFullYear()+'-01-01';

        const f = dateLocale();

        setFiltres({...EMPTY});
        setDebut(d);
        setFin(f);
        setRecherche('');
        setAppliques({
            ...EMPTY,debut:d,fin:f
        });
    };

    const exporter = ()=>{
        downloadCsv(
            'Smile-Analytics-'+dateLocale()+'.csv',
            [
                'ID',
                'Catégorie',
                'Marque',
                'Modèle',
                'Numéro de série',
                'Cabinet',
                'Région',
                'Statut',
                'Affectation active',
                'CA minimum mensuel connu',
                'Contrat PDF présent',
                'PV réception présent',
                'Dernier contrôle',
                'Résultat contrôle'
            ],
            lignes.map(r=>[
                r.id,
                r.categorie,
                r.marque,
                r.modele,
                r.numero_serie,
                r.cabinet,
                r.region,
                r.statut,
                r.affectation_active?'Oui':'Non',
                r.ca_mensuel===null
                    ? ''
                    : r.ca_mensuel.toFixed(2)
                        .replace('.',','),
                r.contrat_document?'Oui':'Non',
                r.pv_reception?'Oui':'Non',
                r.dernier_controle,
                r.resultat_controle
            ])
        );
    };

    const exporterGroupes = ()=>{
        downloadCsv(
            'Smile-Analyse-'+dimension+'.csv',
            [
                LABELS[dimension],
                'Total',
                'Caméras',
                'Déployées',
                'Immobilisées techniques',
                'Taux déploiement (%)',
                'CA minimum mensuel connu',
                'Couverture CA (%)'
            ],
            data.graphiques[dimension].map(r=>[
                r.libelle,
                r.total,
                r.cameras,
                r.deployees,
                r.immobilisees,
                r.taux_deploiement,
                r.ca_minimum_mensuel,
                r.couverture_ca_pct
            ])
        );
    };

    const p = data?.parc;
    const f = data?.finances;
    const c = data?.conformite;
    const s = data?.sav;

    return (
        <div className="a4-root">

            <header className="a4-header">
                <div>
                    <span className="a4-eyebrow">
                        PARC SMILE · MODULE 04
                    </span>
                    <h2>Analytics</h2>
                    <p>
                        Analyse du parc, des contrats,
                        des incidents et de la conformité.
                    </p>
                </div>

                <button
                    type="button"
                    className="a4-primary"
                    disabled={loading}
                    onClick={()=>setRefresh(x=>x+1)}
                >
                    Actualiser
                </button>
            </header>

            <form
                className="a4-filters"
                onSubmit={appliquer}
            >
                {Object.keys(LABELS).map(key=>(
                    <label key={key}>
                        {LABELS[key]}

                        <select
                            value={filtres[key]}
                            onChange={e=>
                                setFiltres(old=>({
                                    ...old,
                                    [key]:e.target.value
                                }))
                            }
                        >
                            <option value="">
                                Tous
                            </option>

                            {Array.from(new Set([
                                ...(data?.options[key]||[]),
                                ...(filtres[key]
                                    ? [filtres[key]]
                                    : [])
                            ])).map(v=>(
                                <option
                                    key={v}
                                    value={v}
                                >
                                    {v}
                                </option>
                            ))}
                        </select>
                    </label>
                ))}

                <label>
                    SAV — Du
                    <input
                        type="date"
                        value={debut}
                        required
                        max={fin}
                        onChange={e=>
                            setDebut(e.target.value)
                        }
                    />
                </label>

                <label>
                    SAV — Au
                    <input
                        type="date"
                        value={fin}
                        required
                        min={debut}
                        max={dateLocale()}
                        onChange={e=>
                            setFin(e.target.value)
                        }
                    />
                </label>

                <div className="a4-actions">
                    <button
                        type="submit"
                        className="a4-primary"
                        disabled={loading}
                    >
                        Appliquer
                    </button>

                    <button
                        type="button"
                        className="a4-secondary"
                        onClick={reset}
                    >
                        Réinitialiser
                    </button>
                </div>
            </form>

            <p className="a4-note">
                Les données du parc et les contrats
                représentent leur état actuel.
                Les dates filtrent uniquement les tickets SAV.
            </p>

            {loading && (
                <p className="a4-empty">
                    Chargement des analyses…
                </p>
            )}

            {error && (
                <div
                    className="a4-error"
                    role="alert"
                >
                    {error}

                    <button
                        className="a4-secondary"
                        onClick={()=>setRefresh(x=>x+1)}
                    >
                        Réessayer
                    </button>
                </div>
            )}

            {data && !loading && (
                <>
                    <div className="a4-tabs">
                        {[
                            ['parc','Parc matériel'],
                            ['finance','Finances et CA'],
                            ['sav','Pannes et SAV'],
                            ['conformite','Conformité'],
                            ['detail','Données détaillées']
                        ].map(([id,label])=>(
                            <button
                                key={id}
                                type="button"
                                className={
                                    onglet===id
                                    ? 'active'
                                    : ''
                                }
                                onClick={()=>setOnglet(id)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {onglet==='parc' && (
                        <>
                            <div className="a4-kpis">
                                <Kpi
                                    label="Matériels"
                                    value={number(p.total)}
                                />

                                <Kpi
                                    label="Caméras"
                                    value={number(p.cameras)}
                                />

                                <Kpi
                                    label="Affectations actives"
                                    value={number(
                                        p.affectations_actives
                                    )}
                                />

                                <Kpi
                                    label="Taux de déploiement"
                                    value={percent(
                                        p.taux_deploiement
                                    )}
                                />

                                <Kpi
                                    label="Caméras disponibles"
                                    value={number(
                                        p.cameras_disponibles
                                    )}
                                />

                                <Kpi
                                    label="PC disponibles"
                                    value={number(
                                        p.pc_disponibles
                                    )}
                                />

                                <Kpi
                                    label="Immobilisation technique"
                                    value={number(
                                        p.immobilisees_techniques
                                    )}
                                />

                                <Kpi
                                    label="Utilisation selon statut"
                                    value={percent(
                                        p.taux_utilisation_cdc
                                    )}
                                    detail="Statut En disposition"
                                />
                            </div>

                            <div className="a4-grid">
                                <Panel title="Répartition par marque">
                                    <Bars items={
                                        data.graphiques.marque
                                    }/>
                                </Panel>

                                <Panel title="Répartition par statut">
                                    <Bars items={
                                        data.graphiques.statut
                                    }/>
                                </Panel>

                                <Panel title="Répartition par modèle">
                                    <Bars items={
                                        data.graphiques.modele
                                    }/>
                                </Panel>

                                <Panel title="Répartition par région">
                                    <Bars items={
                                        data.graphiques.region
                                    }/>
                                </Panel>

                                <Panel title="Répartition par cabinet">
                                    <Bars items={
                                        data.graphiques.cabinet
                                    }/>
                                </Panel>

                                <Panel title="Catégories">
                                    <Bars items={
                                        data.graphiques.categorie
                                    }/>
                                </Panel>
                            </div>

                            <Panel title="Analyse comparative">
                                <div className="a4-actions">
                                    <select
                                        value={dimension}
                                        onChange={e=>
                                            setDimension(
                                                e.target.value
                                            )
                                        }
                                    >
                                        {Object.entries(
                                            LABELS
                                        ).map(([k,v])=>(
                                            <option
                                                key={k}
                                                value={k}
                                            >
                                                {v}
                                            </option>
                                        ))}
                                    </select>

                                    <button
                                        className="a4-secondary"
                                        onClick={exporterGroupes}
                                    >
                                        Exporter l'analyse CSV
                                    </button>
                                </div>

                                <Table
                                    headers={[
                                        LABELS[dimension],
                                        'Total',
                                        'Caméras',
                                        'Déployées',
                                        'Immobilisées',
                                        'Déploiement',
                                        'CA mensuel connu'
                                    ]}
                                    rows={
                                        data.graphiques[
                                            dimension
                                        ].map(r=>[
                                            r.libelle,
                                            r.total,
                                            r.cameras,
                                            r.deployees,
                                            r.immobilisees,
                                            percent(
                                                r.taux_deploiement
                                            ),
                                            euro(
                                                r.ca_minimum_mensuel
                                            )
                                        ])
                                    }
                                />
                            </Panel>
                        </>
                    )}

                    {onglet==='finance' && f?.message_ca && (
        <div role="status" style={{
            padding:'12px 16px',
            marginBottom:12,
            border:'1px solid #DEB435',
            borderRadius:8
        }}>
            <strong>Perimetre financier : </strong>
            {f.perimetre_ca}
            <div>{f.message_ca}</div>
            <div>Mois du CA : {f.periode_ca}</div>
            {f.marge_partielle && f.marge != null && (
                <div>Attention : marge calculee sur un CA partiel.</div>
            )}
        </div>
    )}
    {onglet==='finance' && (
                        <>
                            <div className="a4-kpis">
                                <Kpi
                                    label="CA minimum mensuel connu"
                                    value={euro(
                                        f.ca_minimum_mensuel
                                    )}
                                    detail={
                                        f.objectif_complet
                                        ? 'Objectif complet'
                                        : 'Objectif incomplet'
                                    }
                                />

                                <Kpi
                                    label="CA minimum annuel estimé"
                                    value={euro(
                                        f.ca_minimum_annuel
                                    )}
                                />

                                <Kpi
                                    label="Couverture contractuelle"
                                    value={percent(
                                        f.couverture_ca_pct
                                    )}
                                />

                                <Kpi
                                    label="Objectifs CA manquants"
                                    value={number(
                                        f.ca_manquants
                                    )}
                                />

                                <Kpi
                                    label="CA réel"
                                    value={euro(f.ca_reel)}
                                />

                                <Kpi
                                    label="Écart CA"
                                    value={euro(f.ecart_ca)}
                                />

                                <Kpi
                                    label="Leasing mensuel"
                                    value={euro(
                                        f.leasing_mensuel
                                    )}
                                />

                                <Kpi
                                    label="Marge"
                                    value={euro(f.marge)}
                                />

                                <Kpi
                                    label="ROI"
                                    value={percent(f.roi_pct)}
                                />

                                <Kpi
                                    label="Conformité CA"
                                    value={percent(
                                        f.conformite_ca_pct
                                    )}
                                />
                            </div>

                            <p className="a4-note">
                                Les montants connus sont des
                                équivalents mensuels actuels.
                                Ils ne représentent pas
                                des factures ou un CA encaissé.
                            </p>

                            <Panel title="Objectifs CA par cabinet">
                                <Bars
                                    items={
                                        data.graphiques.cabinet
                                            .filter(r=>
                                                r.ca_minimum_mensuel
                                                !==null
                                            )
                                    }
                                    field="ca_minimum_mensuel"
                                />

                                <Table
                                    headers={[
                                        'Cabinet',
                                        'Affectations',
                                        'Objectifs connus',
                                        'CA minimum mensuel',
                                        'Couverture'
                                    ]}
                                    rows={
                                        data.graphiques.cabinet
                                            .filter(r=>
                                                r.affectations>0
                                            )
                                            .map(r=>[
                                                r.libelle,
                                                r.affectations,
                                                r.ca_renseignes,
                                                euro(
                                                    r.ca_minimum_mensuel
                                                ),
                                                percent(
                                                    r.couverture_ca_pct
                                                )
                                            ])
                                    }
                                />
                            </Panel>

                            <Panel title="Suivi mensuel du CA">
                                <p className="a4-note">
                                    En attente du module Suivi CA.
                                    Aucun historique financier
                                    n'est reconstitué artificiellement.
                                </p>

                                <Table
                                    headers={[
                                        'Mois',
                                        'Objectif historique',
                                        'CA réel',
                                        'Écart'
                                    ]}
                                    rows={data.mensuel.map(r=>[
                                        r.mois,
                                        euro(
                                            r.ca_minimum_historique
                                        ),
                                        euro(r.ca_reel),
                                        'Non calculable'
                                    ])}
                                />
                            </Panel>
                        </>
                    )}

                    {onglet==='sav' && (
                        <>
                            <div className="a4-kpis">
                                <Kpi
                                    label="Tickets de la période"
                                    value={number(s.tickets)}
                                />

                                <Kpi
                                    label="Pannes déclarées"
                                    value={number(
                                        s.pannes_declarees
                                    )}
                                />

                                <Kpi
                                    label="Matériels avec panne"
                                    value={number(
                                        s.materiels_avec_panne
                                    )}
                                />

                                <Kpi
                                    label="Caméras en panne actuellement"
                                    value={number(
                                        p.cameras_en_panne
                                    )}
                                />

                                <Kpi
                                    label="Immobilisation selon CDC"
                                    value={number(
                                        p.immobilisees_cdc
                                    )}
                                    detail="En panne + Au laboratoire"
                                />

                                <Kpi
                                    label="Délai moyen de résolution"
                                    value={
                                        s.delai_moyen_jours===null
                                        ? 'Non calculable'
                                        : number(
                                            s.delai_moyen_jours
                                        )+' j'
                                    }
                                />

                                <Kpi
                                    label="Coûts SAV connus"
                                    value={euro(
                                        s.cout_total_connu
                                    )}
                                    detail={
                                        s.cout_renseigne+
                                        ' ticket(s) renseigné(s)'
                                    }
                                />

                                <Kpi
                                    label="Tickets sans matériel identifié"
                                    value={number(
                                        s.tickets_sans_materiel_identifie
                                    )}
                                />
                            </div>

                            <div className="a4-grid">
                                <Panel title="Types d'incidents">
                                    <Bars items={
                                        Object.entries(
                                            s.types
                                        ).map(([libelle,total])=>({
                                            libelle,total
                                        }))
                                    }/>
                                </Panel>

                                <Panel title="Statuts SAV">
                                    <Bars items={
                                        Object.entries(
                                            s.statuts
                                        ).map(([libelle,total])=>({
                                            libelle,total
                                        }))
                                    }/>
                                </Panel>
                            </div>

                            <Panel title="Évolution mensuelle des incidents">
                                <Bars items={
                                    data.mensuel.map(r=>({
                                        libelle:r.mois,
                                        total:r.tickets
                                    }))
                                }/>

                                <Table
                                    headers={[
                                        'Mois',
                                        'Tickets ouverts',
                                        'Pannes déclarées'
                                    ]}
                                    rows={data.mensuel.map(r=>[
                                        r.mois,
                                        r.tickets,
                                        r.pannes
                                    ])}
                                />
                            </Panel>

                            <p className="a4-note">
                                Les pannes sont identifiées
                                par leur type d'incident.
                                Les filtres utilisent le
                                rattachement actuel du matériel.
                            </p>
                        </>
                    )}

                    {onglet==='conformite' && (
                        <>
                            <div className="a4-kpis">
                                <Kpi
                                    label="Conformité documentaire"
                                    value={percent(
                                        c.taux_documentaire_pct
                                    )}
                                    detail="Contrat et PV de réception présents"
                                />

                                <Kpi
                                    label="Dossiers complets"
                                    value={number(
                                        c.dossiers_complets
                                    )}
                                />

                                <Kpi
                                    label="Contrats PDF manquants"
                                    value={number(
                                        c.contrats_manquants
                                    )}
                                />

                                <Kpi
                                    label="PV réception manquants"
                                    value={number(
                                        c.pv_reception_manquants
                                    )}
                                />

                                <Kpi
                                    label="Couverture contrôles"
                                    value={percent(
                                        c.couverture_controles_pct
                                    )}
                                />

                                <Kpi
                                    label="Sans contrôle enregistré"
                                    value={number(
                                        c.sans_controle
                                    )}
                                />

                                <Kpi
                                    label="Séries manquantes"
                                    value={number(
                                        c.series_manquantes
                                    )}
                                />

                                <Kpi
                                    label="Statuts manquants"
                                    value={number(
                                        c.statuts_manquants
                                    )}
                                />

                                <Kpi
                                    label="Garanties inconnues"
                                    value={number(
                                        c.garanties_inconnues
                                    )}
                                />
                            </div>

                            <div className="a4-grid">
                                <Panel title="Contrats">
                                    <Bars items={[
                                        {
                                            libelle:'Présents',
                                            total:c.contrats_presents
                                        },
                                        {
                                            libelle:'Manquants',
                                            total:c.contrats_manquants
                                        }
                                    ]}/>
                                </Panel>

                                <Panel title="PV de réception">
                                    <Bars items={[
                                        {
                                            libelle:'Présents',
                                            total:c.pv_reception_presents
                                        },
                                        {
                                            libelle:'Manquants',
                                            total:c.pv_reception_manquants
                                        }
                                    ]}/>
                                </Panel>

                                <Panel title="Derniers contrôles techniques">
                                    <Bars items={
                                        Object.entries(
                                            c.resultats_controle
                                        ).map(([libelle,total])=>({
                                            libelle,total
                                        }))
                                    }/>
                                </Panel>
                            </div>

                            <Panel title="Dossiers actifs incomplets">
                                <Table
                                    headers={[
                                        'Cabinet',
                                        'Caméra',
                                        'N° série',
                                        'Contrat',
                                        'PV réception'
                                    ]}
                                    rows={
                                        data.materiels
                                            .filter(r=>
                                                r.affectation_active &&
                                                (
                                                    !r.contrat_document ||
                                                    !r.pv_reception
                                                )
                                            )
                                            .map(r=>[
                                                r.cabinet,
                                                r.modele,
                                                r.numero_serie,
                                                r.contrat_document
                                                    ?'Présent'
                                                    :'Manquant',
                                                r.pv_reception
                                                    ?'Présent'
                                                    :'Manquant'
                                            ])
                                    }
                                />
                            </Panel>

                            <p className="a4-note">
                                La présence d'un document
                                enregistré ne certifie pas
                                sa signature ni sa validité juridique.
                            </p>
                        </>
                    )}

                    {onglet==='detail' && (
                        <Panel title="Données détaillées du parc">
                            <div className="a4-actions">
                                <input
                                    type="search"
                                    placeholder="Rechercher..."
                                    value={recherche}
                                    onChange={e=>{
                                        setRecherche(
                                            e.target.value
                                        );
                                        setPage(1);
                                    }}
                                />

                                <button
                                    className="a4-primary"
                                    onClick={exporter}
                                >
                                    Exporter CSV
                                </button>

                                <span>
                                    {lignes.length} résultat(s)
                                </span>
                            </div>

                            <Table
                                headers={[
                                    'Marque',
                                    'Modèle',
                                    'N° série',
                                    'Cabinet',
                                    'Région',
                                    'Statut',
                                    'CA minimum mensuel'
                                ]}
                                rows={
                                    lignes.slice(
                                        (page-1)*25,
                                        page*25
                                    ).map(r=>[
                                        r.marque,
                                        r.modele,
                                        r.numero_serie,
                                        r.cabinet,
                                        r.region,
                                        r.statut,
                                        euro(r.ca_mensuel)
                                    ])
                                }
                            />

                            <div className="a4-actions">
                                <button
                                    className="a4-secondary"
                                    disabled={page<=1}
                                    onClick={()=>setPage(
                                        x=>x-1
                                    )}
                                >
                                    Précédent
                                </button>

                                <span>
                                    Page {page} / {pages}
                                </span>

                                <button
                                    className="a4-secondary"
                                    disabled={page>=pages}
                                    onClick={()=>setPage(
                                        x=>x+1
                                    )}
                                >
                                    Suivant
                                </button>
                            </div>
                        </Panel>
                    )}
                </>
            )}
        </div>
    );
}
