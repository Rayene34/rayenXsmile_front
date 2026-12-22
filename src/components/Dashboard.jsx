import {useEffect,useState} from 'react';
import './Dashboard.css';

const number=new Intl.NumberFormat('fr-FR');

const euros=new Intl.NumberFormat('fr-FR',{
    style:'currency',
    currency:'EUR'
});

const n=v=>v==null?'Non renseigné':number.format(v);

const money=v=>v==null
    ?'Non renseigné'
    :euros.format(v);

function date(v){
    if(!v)return 'Non renseignée';

    const d=new Date(String(v).replace(' ','T'));

    return Number.isNaN(d.getTime())
        ?String(v)
        :d.toLocaleDateString('fr-FR');
}

function KPI({
    label,value,detail,action,warning=false
}){
    return (
        <div className={
            'm3-kpi'+(warning?' m3-warning':'')
        }>
            <span>{label}</span>
            <strong>{value}</strong>

            {detail&&<small>{detail}</small>}

            {action&&(
                <button
                    className="m3-link"
                    onClick={action}
                >
                    Consulter
                </button>
            )}
        </div>
    );
}

function Bars({items,labelKey}){
    const max=Math.max(
        1,...items.map(x=>Number(x.total))
    );

    if(!items.length){
        return <p>Aucune donnée enregistrée.</p>;
    }

    return (
        <div className="m3-bars">
            {items.map((item,i)=>(
                <div
                    className="m3-bar-row"
                    key={i}
                >
                    <span>
                        {item[labelKey]||
                         'Non renseigné'}
                    </span>

                    <div className="m3-track">
                        <div style={{
                            width:
                                Number(item.total)/
                                max*100+'%'
                        }}/>
                    </div>

                    <b>{n(item.total)}</b>
                </div>
            ))}
        </div>
    );
}

function Panel({title,children}){
    return (
        <section className="m3-panel">
            <h3>{title}</h3>
            {children}
        </section>
    );
}

function Alert({label,value,action}){
    return (
        <div className="m3-alert">
            <span>{label}</span>
            <b className={
                value>0?'m3-alert-number':'m3-ok'
            }>
                {n(value)}
            </b>
            {action&&(
                <button
                    className="m3-link"
                    onClick={action}
                >
                    Voir
                </button>
            )}
        </div>
    );
}

function Activities({items}){
    if(!items.length){
        return <p>Aucune activité enregistrée.</p>;
    }

    return (
        <div className="m3-table-scroll">
            <table className="m3-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Action</th>
                        <th>Objet</th>
                        <th>Résumé</th>
                    </tr>
                </thead>
                <tbody>
                    {items.map(item=>(
                        <tr key={item.id}>
                            <td>
                                {date(item.created_at)}
                            </td>
                            <td>{item.action}</td>
                            <td>
                                {item.objet||'—'}
                            </td>
                            <td>
                                {item.resume||'—'}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function Dashboard({
    onNavigate=()=>{}
}){
    const [data,setData]=useState(null);
    const [error,setError]=useState('');
    const [revision,setRevision]=useState(0);
    const [loading,setLoading]=useState(true);
    const [updated,setUpdated]=useState(null);

    useEffect(()=>{
        const controller=new AbortController();

        let active=true;

        const timeout=setTimeout(
            ()=>controller.abort(),15000
        );

        setLoading(true);
        setError('');

        fetch('/api/dashboard',{
            signal:controller.signal,
            cache:'no-store',
            redirect:'error'
        })
        .then(r=>{
            if(!r.ok){
                throw new Error(
                    `Erreur HTTP ${r.status}`
                );
            }
            return r.json();
        })
        .then(d=>{
            if(!active)return;

            if(d.version_dashboard!==1){
                throw new Error(
                    'Version Dashboard incompatible'
                );
            }

            setData(d);
            setUpdated(new Date());
        })
        .catch(e=>{
            if(!active)return;

            setError(
                e.name==='AbortError'
                ?'Délai de réponse dépassé.'
                :e.message
            );
        })
        .finally(()=>{
            clearTimeout(timeout);
            if(active)setLoading(false);
        });

        return ()=>{
            active=false;
            clearTimeout(timeout);
            controller.abort();
        };
    },[revision]);

    const refresh=()=>setRevision(v=>v+1);
    const go=tab=>()=>onNavigate(tab);

    if(!data){
        return (
            <div className="m3-dashboard">
                <p role="status">
                    {error
                        ?`Erreur Dashboard : ${error}`
                        :'Chargement du tableau de bord...'}
                </p>

                {error&&(
                    <button onClick={refresh}>
                        Réessayer
                    </button>
                )}
            </div>
        );
    }

    const f=data.finances;
    const g=data.garanties;
    const q=data.qualite_donnees;

    const pct=data.total_cameras>0
        ?Number(data.taux_utilisation)
        :0;

    return (
        <div className="m3-dashboard">

            <header className="m3-header">
                <div>
                    <h2>Tableau de bord</h2>
                    <p>
                        Vue générale du parc Smile
                    </p>
                    <small>
                        Dernière actualisation :
                        {' '}
                        {updated?.toLocaleString('fr-FR')}
                    </small>
                </div>

                <button
                    className="m3-refresh"
                    disabled={loading}
                    onClick={refresh}
                >
                    {loading
                        ?'Actualisation...'
                        :'Actualiser'}
                </button>
            </header>

            {error&&(
                <p className="m3-error" role="alert">
                    Actualisation impossible : {error}.
                    Les données précédentes restent affichées.
                </p>
            )}

            <h3>Parc matériel</h3>

            <div className="m3-grid">

                <KPI
                    label="Caméras inventoriées"
                    value={n(data.total_cameras)}
                />

                <KPI
                    label="Caméras déployées"
                    value={n(data.deploye)}
                    action={go('deploye')}
                />

                <KPI
                    label="Caméras en stock"
                    value={n(data.stock_camera)}
                    detail={
                        n(data.cameras_disponibles)+
                        ' disponibles'
                    }
                    action={go('stock_camera')}
                />

                <KPI
                    label="PC et iPad disponibles"
                    value={n(data.pcs_disponibles)}
                    action={go('stock_pc')}
                />

                <KPI
                    label="Affectations actives"
                    value={n(data.affectations_actives)}
                    action={go('deploye')}
                />

                <KPI
                    label="PC associés"
                    value={n(data.pcs_affectes)}
                    detail={
                        n(data.liaisons_actives)+
                        ' liaisons actives'
                    }
                />

                <KPI
                    label="Équipements à vérifier"
                    value={n(data.equipements_a_verifier)}
                    warning={data.equipements_a_verifier>0}
                    action={go('indisponibles')}
                />

                <KPI
                    label="Caméras immobilisées"
                    value={n(data.cameras_immobilisees)}
                    detail="Selon les statuts renseignés"
                    warning={data.cameras_immobilisees>0}
                    action={go('controle')}
                />

                <KPI
                    label="Total des fiches"
                    value={n(data.total_materiels)}
                />

                <KPI
                    label="Libellés de cabinets"
                    value={n(data.cabinet_libelles)}
                    detail="Noms distincts du parc déployé"
                />

                <KPI
                    label="Tickets SAV ouverts"
                    value={n(data.tickets_ouverts)}
                />

                <KPI
                    label="Documents d'affectation"
                    value={n(data.documents_affectation)}
                    action={go('deploye')}
                />

                <KPI
                    label="Techniciens enregistrés"
                    value={n(data.techniciens)}
                />

                <KPI
                    label="Fournisseurs enregistrés"
                    value={n(data.fournisseurs)}
                />

            </div>

            <div className="m3-panels">

                <Panel title="Taux de déploiement">
                    <div className="m3-percent">
                        {data.total_cameras>0
                            ?n(pct)+' %'
                            :'Non calculable'}
                    </div>

                    <div className="m3-progress">
                        <div style={{
                            width:pct+'%'
                        }}/>
                    </div>

                    <p>
                        {n(data.deploye)} déployées
                        {' / '}
                        {n(data.total_cameras)}
                        {' '}inventoriées
                    </p>
                </Panel>

                <Panel title="Répartition par marque">
                    <Bars
                        items={data.marques}
                        labelKey="marque"
                    />
                </Panel>

                <Panel title="Répartition par statut">
                    <Bars
                        items={data.statuts}
                        labelKey="statut"
                    />
                </Panel>

                <Panel title="Répartition par région">
                    <Bars
                        items={data.regions}
                        labelKey="libelle"
                    />
                </Panel>

                <Panel title="Répartition par cabinet">
                    <div className="m3-cabinets-scroll">
                        <Bars
                            items={data.cabinets}
                            labelKey="libelle"
                        />
                    </div>
                </Panel>

                <Panel title="Répartition par modèle">
                    <Bars
                        items={data.modeles}
                        labelKey="modele"
                    />
                </Panel>

            </div>

            <h3>Indicateurs financiers</h3>

            <p className="m3-note">
                CA minimum calculé uniquement à partir
                des contrats actifs renseignés.
                Les montants mensuels sont des équivalents
                calculés selon leur périodicité contractuelle.
            </p>

            <div className="m3-grid">

                <KPI
                    label="CA minimum mensuel"
                    value={money(f.ca_minimum_mensuel)}
                    detail={
                        f.ca_minimum_complet
                        ?'Couverture complète'
                        :'Données contractuelles incomplètes'
                    }
                    action={go('deploye')}
                />

                <KPI
                    label="CA minimum annuel"
                    value={money(f.ca_minimum_annuel)}
                />

                <KPI
                    label="Couverture contractuelle"
                    value={
                        f.couverture_ca_pct==null
                        ?'Non applicable'
                        :n(f.couverture_ca_pct)+' %'
                    }
                    detail={
                        f.contrats_ca_renseignes+
                        ' / '+f.contrats_actifs+
                        ' affectations'
                    }
                />

                <KPI
                    label="CA réel"
                    value={money(f.ca_reel)}
                    detail={
                        (f.periode_ca||'')+' — '+
                        (f.ca_reel_complet
                            ?'Couverture complète'
                            :'Données partielles ou absentes')
                    }
                    action={go('suivi_ca')}
                />

                <KPI
                    label="Leasing mensuel"
                    value={money(f.leasing_mensuel)}
                    detail="Mensualités HT des contrats en cours"
                />

                <KPI
                    label="Marge après leasing"
                    detail={f.marge_partielle
                        ?'Calcul sur CA partiel'
                        :'CA réel moins leasing'}
                    value={
                        f.marge==null
                        ?'Non calculable'
                        :money(f.marge)
                    }
                />

                <KPI
                    label="Écart de CA"
                    value={
                        f.ecart_ca==null
                        ?'Non calculable'
                        :money(f.ecart_ca)
                    }
                />

                <KPI
                    label="ROI"
                    value={
                        f.roi_pct==null
                        ?'Non calculable'
                        :n(f.roi_pct)+' %'
                    }
                />

            </div>

            <div className="m3-panels">

                <Panel title="Alertes de chiffre d'affaires">
                    <Alert
                        label="Cabinets sous objectif"
                        value={(f.alertes_ca||[]).length}
                        action={go('suivi_ca')}
                    />
                    {(f.alertes_ca||[]).map(r=>
                        <div className="m3-alert" key={r.cabinet}>
                            <span>{r.cabinet}</span>
                            <b className="m3-alert-number">
                                {money(r.ecart)}
                            </b>
                        </div>
                    )}
                </Panel>

                <Panel title="Garanties et échéances">

                    <Alert
                        label="Garanties non renseignées"
                        value={g.inconnues}
                        action={go('controle')}
                    />

                    <Alert
                        label="Garanties expirées"
                        value={g.expirees}
                        action={go('controle')}
                    />

                    <Alert
                        label="Expiration sous 30 jours"
                        value={g.expiration_30_jours}
                        action={go('controle')}
                    />

                    {data.alertes_garanties.map(m=>(
                        <div
                            className="m3-alert"
                            key={m.id}
                        >
                            <span>
                                {m.camera_modele||'Caméra'}
                                {' — '}
                                {m.camera_sn||'SN inconnu'}
                            </span>
                            <b>{date(m.garantie_fin)}</b>
                        </div>
                    ))}

                </Panel>

                <Panel title="Qualité des données">

                    <Alert
                        label="Numéros de série manquants"
                        value={q.camera_sn_manquant}
                        action={go('controle')}
                    />

                    <Alert
                        label="Statuts non renseignés"
                        value={q.statut_manquant}
                        action={go('controle')}
                    />

                    <Alert
                        label="Cabinets non renseignés"
                        value={q.cabinet_manquant}
                        action={go('deploye')}
                    />

                    <Alert
                        label="CA contractuel manquant"
                        value={q.contrat_ca_manquant}
                        action={go('deploye')}
                    />

                    <Alert
                        label="Déploiements sans affectation"
                        value={q.deploiement_sans_affectation}
                        action={go('controle')}
                    />

                    <Alert
                        label="Affectations incohérentes"
                        value={q.affectation_incoherente}
                        action={go('controle')}
                    />

                </Panel>

                <Panel title="Suivi SAV">

                    <Alert
                        label="Tickets enregistrés"
                        value={data.tickets_sav}
                    />

                    <Alert
                        label="Tickets ouverts"
                        value={data.tickets_ouverts}
                    />

                    <p>
                        Délai moyen de résolution :
                        {' '}
                        <b>
                            {data.sav_indicateurs
                                .delai_moyen_jours==null
                                ?'Non calculable'
                                :n(
                                    data.sav_indicateurs
                                    .delai_moyen_jours
                                )+' jours'}
                        </b>
                    </p>

                </Panel>

            </div>

            <Panel title="Dernières entrées enregistrées">
                <Activities
                    items={data.dernieres_entrees}
                />
            </Panel>

            <Panel title="Dernières activités">
                <Activities items={data.mouvements}/>
                <button
                    className="m3-link"
                    onClick={go('historique')}
                >
                    Consulter tout l'historique
                </button>
            </Panel>

        </div>
    );
}
