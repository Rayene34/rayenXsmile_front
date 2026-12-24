// ACTIONS_PARC_MODULE2
import {useEffect,useMemo,useState} from 'react';
import './parc-actif.css';

const VIDE='Non renseigné';

const FILTRES=[
    ['marque','Marque'],
    ['cameraModele','Modèle'],
    ['cabinet','Cabinet'],
    ['region','Région'],
    ['statut','Statut']
];

const INITIAL={
    marque:'',
    cameraModele:'',
    cabinet:'',
    region:'',
    statut:'',
    garantie:''
};

function texte(v){
    return v===null || v===undefined || v===''
        ? VIDE : String(v);
}

function normaliser(v){
    return String(v ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g,'')
        .toLowerCase()
        .trim();
}

function date(v){
    if(!v) return VIDE;

    const s=String(v).slice(0,10);

    if(/^\d{4}-\d{2}-\d{2}$/.test(s)){
        return s.split('-').reverse().join('/');
    }

    return texte(v);
}

function garantie(m){

    if(!m.garantieFin) return 'Non renseignée';

    const fin=new Date(
        String(m.garantieFin).slice(0,10)+'T23:59:59'
    );

    if(Number.isNaN(fin.getTime())){
        return 'Non renseignée';
    }

    const jours=(fin.getTime()-Date.now())/86400000;

    if(jours<0) return 'Expirée';
    if(jours<=30) return 'Expire sous 30 jours';

    return 'Valide';
}

function pcSerie(m){
    return m.pcAssocie?.pcSn ||
           m.pcAssocie?.pc_sn ||
           m.pcSn ||
           '';
}

function pcModele(m){
    return m.pcAssocie?.pcModele ||
           m.pcAssocie?.pc_modele ||
           m.pcModele ||
           m.pcMarque ||
           '';
}

async function get(route){

    const r=await fetch(route,{
        headers:{Accept:'application/json'},
        redirect:'error',
        signal:AbortSignal.timeout(15000)
    });

    if(!r.ok){
        throw new Error('HTTP '+r.status);
    }

    return r.json();
}

function imprimer(titre,contenu,css=''){

    const fenetre=window.open(
        '',
        '_blank',
        'width=1000,height=800'
    );

    if(!fenetre){
        throw new Error(
            'Autorisez les fenêtres contextuelles.'
        );
    }

    fenetre.opener=null;

    const doc=fenetre.document;

    doc.title=titre;

    const style=doc.createElement('style');

    style.textContent=`
        @page {size:A4;margin:12mm}
        * {box-sizing:border-box}
        body {
            font-family:Arial,sans-serif;
            font-size:12px;
            color:#171c25;
            margin:0;
        }
        h1 {font-size:22px;margin:12px 0}
        h2 {font-size:15px;margin-top:24px}
        table {width:100%;border-collapse:collapse}
        td,th {
            border:1px solid #aaa;
            padding:8px;
            text-align:left;
        }
        tr {break-inside:avoid}
        .entete {
            border-bottom:3px solid #DEB435;
            padding:10px 0;
            font-size:22px;
            font-weight:bold;
        }
        .signatures {
            display:grid;
            grid-template-columns:1fr 1fr;
            gap:20px;
            margin-top:30px;
            break-inside:avoid;
        }
        .signature {
            border:1px solid #aaa;
            padding:12px;
            min-height:100px;
        }
        .note {color:#555;font-size:11px}
        ${css}
    `;

    doc.head.appendChild(style);

    const root=doc.createElement('main');

    root.appendChild(
        doc.importNode(contenu,true)
    );

    doc.body.replaceChildren(root);

    fenetre.focus();

    setTimeout(()=>{
        if(!fenetre.closed){
            fenetre.print();
        }
    },300);
}

function element(tag,value,classe){

    const e=document.createElement(tag);

    if(value!==undefined){
        e.textContent=String(value);
    }

    if(classe) e.className=classe;

    return e;
}

function tableau(paires){

    const t=element('table');

    for(const [nom,valeur] of paires){

        const tr=element('tr');

        tr.append(
            element('th',nom),
            element('td',texte(valeur))
        );

        t.appendChild(tr);
    }

    return t;
}

function etiquette(m){

    const e=element('article',undefined,'etiquette');

    e.append(
        element('strong','LABORATOIRE SMILE'),
        element('div',texte(m.cameraModele)),
        element('div','S/N : '+texte(m.cameraSn)),
        element('div',texte(m.cabinet)),
        element(
            'div',
            'Affectation : '+date(m.dateInstallation)
        )
    );

    return e;
}

function imprimerEtiquettes(rows){

    if(!rows.length){
        throw new Error('Aucun matériel à imprimer.');
    }

    if(rows.some(m=>!m.cameraSn)){
        throw new Error(
            'Une caméra sans numéro de série est sélectionnée.'
        );
    }

    const grille=element('div',undefined,'etiquettes');

    rows.forEach(m=>{
        grille.appendChild(etiquette(m));
    });

    imprimer(
        'Étiquettes du parc actif',
        grille,
        `
        .etiquettes {
            display:grid;
            grid-template-columns:repeat(3,1fr);
            gap:3mm;
        }
        .etiquette {
            border:1px solid #222;
            padding:3mm;
            min-height:35mm;
            font-size:10px;
            line-height:1.4;
            overflow-wrap:anywhere;
            break-inside:avoid;
        }
        .etiquette strong {
            font-size:11px;
            display:block;
            margin-bottom:2mm;
        }
        `
    );
}

function imprimerPV(m,type){

    const root=element('div');

    root.append(
        element('div','LABORATOIRE SMILE','entete'),
        element('h1','Modèle de PV de '+type),
        element(
            'p',
            'Document à compléter et signer lors de la remise physique.',
            'note'
        ),
        tableau([
            ['Cabinet',m.cabinet],
            ['Région',m.region],
            ['Référence matériel',m.id],
            ['Marque caméra',m.marque],
            ['Modèle caméra',m.cameraModele],
            ['Numéro de série caméra',m.cameraSn],
            ['Modèle PC',pcModele(m)],
            ['Numéro de série PC',pcSerie(m)],
            ['Date affectation',date(m.dateInstallation)],
            ['Fin garantie',date(m.garantieFin)],
            ['Technicien enregistré',m.technicien]
        ]),
        element('h2','Vérifications lors de la remise'),
        tableau([
            ['Date réelle','________________________'],
            ['Caméra remise','Oui / Non'],
            ['PC remis','Oui / Non / Sans objet'],
            ['Accessoires remis','________________________'],
            ['État physique','________________________'],
            ['Observations','________________________'],
            ['Référence du contrat','________________________']
        ])
    );

    const signatures=element(
        'div',undefined,'signatures'
    );

    signatures.append(
        element(
            'div',
            'Nom et signature du représentant Smile',
            'signature'
        ),
        element(
            'div',
            'Nom et signature du représentant du cabinet',
            'signature'
        )
    );

    root.appendChild(signatures);

    imprimer('PV de '+type,root);
}

export default function ParcActif({
    rows=[], onView, onEdit, onRestituer, onDossier
}){

    const [query,setQuery]=useState('');
    const [filtres,setFiltres]=useState(INITIAL);
    const [selection,setSelection]=useState([]);
    const [erreur,setErreur]=useState('');
    const [complements,setComplements]=useState(null);
    const [chargement,setChargement]=useState(false);

    const actifs=useMemo(
        ()=>rows.filter(m=>m.categorie==='deploye'),
        [rows]
    );

    const visibles=useMemo(()=>{

        const q=normaliser(query);

        return actifs.filter(m=>{

            const recherche=[
                m.cabinet,
                m.marque,
                m.cameraModele,
                m.cameraSn,
                pcSerie(m),
                pcModele(m),
                m.region,
                m.statut
            ].some(v=>normaliser(v).includes(q));

            const champs=FILTRES.every(
                ([k])=>!filtres[k] ||
                    String(m[k] ?? '')===filtres[k]
            );

            const g=!filtres.garantie ||
                garantie(m)===filtres.garantie;

            return recherche && champs && g;
        });

    },[actifs,query,filtres]);

    useEffect(()=>{

        const ids=new Set(visibles.map(m=>m.id));

        setSelection(old=>
            old.filter(id=>ids.has(id))
        );

    },[visibles]);

    const choisis=visibles.filter(
        m=>selection.includes(m.id)
    );

    const tous=visibles.length>0 &&
        visibles.every(m=>selection.includes(m.id));

    const cabinets=new Set(
        actifs.map(m=>normaliser(m.cabinet))
            .filter(Boolean)
    );

    function action(fn){

        try{
            setErreur('');
            fn();
        }catch(e){
            setErreur(e.message);
        }
    }

    async function voirComplements(m){

        setErreur('');
        setChargement(true);
        setComplements(null);

        try{

            const data=await get(
                '/api/materiels/'+m.id+'/complements'
            );

            setComplements({materiel:m,data});

        }catch(e){

            setErreur(e.message);

        }finally{

            setChargement(false);
        }
    }

    return (
        <section className="pa-module">

            <header className="pa-header">
                <div>
                    <h2>Parc actif</h2>
                    <p>Matériel déployé chez les praticiens</p>
                </div>

                <button onClick={()=>action(
                    ()=>imprimerEtiquettes(visibles)
                )}>
                    Imprimer les étiquettes filtrées
                </button>
            </header>

            <div className="pa-kpis">

                {[
                    ['Matériels déployés',actifs.length],
                    ['Cabinets distincts',cabinets.size],
                    ['Avec PC identifié',
                        actifs.filter(pcSerie).length],
                    ['Garantie expirée',
                        actifs.filter(
                            m=>garantie(m)==='Expirée'
                        ).length]
                ].map(([label,valeur])=>(
                    <article key={label}>
                        <span>{label}</span>
                        <strong>{valeur}</strong>
                    </article>
                ))}

            </div>

            <div className="pa-filtres">

                <input
                    value={query}
                    placeholder="Cabinet, caméra, numéro de série..."
                    onChange={e=>setQuery(e.target.value)}
                />

                {FILTRES.map(([k,label])=>(
                    <label key={k}>
                        {label}

                        <select
                            value={filtres[k]}
                            onChange={e=>setFiltres(old=>({
                                ...old,
                                [k]:e.target.value
                            }))}
                        >
                            <option value="">Tous</option>

                            {[...new Set(
                                actifs.map(m=>m[k])
                                    .filter(Boolean)
                            )].sort((a,b)=>
                                String(a).localeCompare(
                                    String(b),'fr'
                                )
                            ).map(v=>(
                                <option key={v} value={v}>
                                    {v}
                                </option>
                            ))}

                        </select>
                    </label>
                ))}

                <label>
                    Garantie

                    <select
                        value={filtres.garantie}
                        onChange={e=>setFiltres(old=>({
                            ...old,
                            garantie:e.target.value
                        }))}
                    >
                        <option value="">Toutes</option>
                        {[
                            'Valide',
                            'Expirée',
                            'Expire sous 30 jours',
                            'Non renseignée'
                        ].map(v=>(
                            <option key={v}>{v}</option>
                        ))}
                    </select>
                </label>

                <button onClick={()=>{
                    setQuery('');
                    setFiltres(INITIAL);
                    setSelection([]);
                }}>
                    Réinitialiser
                </button>

            </div>

            {erreur && (
                <p role="alert" className="pa-erreur">
                    {erreur}
                </p>
            )}

            <div className="pa-actions">

                <span>
                    {visibles.length} résultat(s) —
                    {' '}{choisis.length} sélectionné(s)
                </span>

                <button
                    disabled={!choisis.length}
                    onClick={()=>action(
                        ()=>imprimerEtiquettes(choisis)
                    )}
                >
                    Imprimer la sélection
                </button>

            </div>

            <div className="pa-table-wrap">

                <table className="pa-table">

                    <thead>
                        <tr>
                            <th>
                                <input
                                    type="checkbox"
                                    aria-label="Sélectionner les résultats"
                                    checked={tous}
                                    onChange={e=>setSelection(
                                        e.target.checked
                                            ? visibles.map(m=>m.id)
                                            : []
                                    )}
                                />
                            </th>
                            <th>Cabinet</th>
                            <th>Caméra</th>
                            <th>S/N caméra</th>
                            <th>S/N PC</th>
                            <th>Région</th>
                            <th>Statut</th>
                            <th>Affectation</th>
                            <th>Fin garantie</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>

                        {visibles.map(m=>(
                            <tr key={m.id}>

                                <td>
                                    <input
                                        type="checkbox"
                                        aria-label={'Sélection '+m.id}
                                        checked={selection.includes(m.id)}
                                        onChange={e=>setSelection(old=>
                                            e.target.checked
                                                ? [...new Set([...old,m.id])]
                                                : old.filter(id=>id!==m.id)
                                        )}
                                    />
                                </td>

                                <td>
                                    <strong>{texte(m.cabinet)}</strong>
                                </td>

                                <td>
                                    {texte(m.marque)}
                                    <small>
                                        {texte(m.cameraModele)}
                                    </small>
                                </td>

                                <td>{texte(m.cameraSn)}</td>
                                <td>{texte(pcSerie(m))}</td>
                                <td>{texte(m.region)}</td>
                                <td>{texte(m.statut)}</td>
                                <td>{date(m.dateInstallation)}</td>

                                <td>
                                    {date(m.garantieFin)}
                                    <small>{garantie(m)}</small>
                                </td>

                                <td>
                                    <div className="pa-row-actions">
<label className="pa-plus"><input type="checkbox" aria-label="Voir plus d’actions" /></label>

                                        <button onClick={()=>onView?.(m)}>
                                            Fiche
                                        </button>

                                        <button onClick={()=>onEdit?.(m)}>
                                            Modifier
                                        </button>

                                        <button
                                            disabled={chargement}
                                            onClick={()=>voirComplements(m)}
                                        >
                                            Accessoires
                                        </button>

                                        <button onClick={()=>action(
                                            ()=>imprimerEtiquettes([m])
                                        )}>
                                            Étiquette
                                        </button>

                                        <button
        type="button"
        onClick={()=>onDossier(m,'contrat')}
    >
        Contrat
    </button>

    <button
        type="button"
        onClick={()=>onDossier(m,'documents')}
    >
        Documents
    </button>

    <button
        type="button"
        onClick={()=>onDossier(m,'historique')}
    >
        Historique
    </button>

    <button
        type="button"
        className="pa-restitution"
        onClick={()=>onRestituer(m)}
    >
        Restituer
    </button>

    <button onClick={()=>action(
                                            ()=>imprimerPV(m,'réception')
                                        )}>
                                            PV réception
                                        </button>

                                        <button onClick={()=>action(
                                            ()=>imprimerPV(m,'restitution')
                                        )}>
                                            PV restitution
                                        </button>
<button type="button" onClick={()=>{
    const id=String(m.teamviewerId||'').replace(/\D/g,'');
    if(!id) return window.alert('Aucun identifiant TeamViewer : clique sur Modifier pour le renseigner.');
    window.open('https://start.teamviewer.com/'+id,'_blank','noopener');
}}>
    Connexion RMM
</button>

                                    </div>
                                </td>

                            </tr>
                        ))}

                        {!visibles.length && (
                            <tr>
                                <td colSpan={10}>
                                    Aucun matériel correspondant.
                                </td>
                            </tr>
                        )}

                    </tbody>

                </table>

            </div>

            {complements && (
                <div className="pa-overlay">
                    <section
                        className="pa-dialog"
                        role="dialog"
                        aria-modal="true"
                    >
                        <header className="pa-header">
                            <h3>
                                Compléments — {
                                    texte(complements.materiel.cabinet)
                                }
                            </h3>
                            <button onClick={()=>setComplements(null)}>
                                Fermer
                            </button>
                        </header>

                        {Object.entries(complements.data)
                            .filter(([,v])=>Array.isArray(v))
                            .map(([nom,liste])=>(
                                <section key={nom}>
                                    <h4>{nom.replaceAll('_',' ')}</h4>

                                    {!liste.length && (
                                        <p>Aucun élément.</p>
                                    )}

                                    {liste.map((a,i)=>(
                                        <article
                                            className="pa-complement"
                                            key={a.id ?? i}
                                        >
                                            <strong>
                                                {texte(
                                                    a.designation ||
                                                    a.numero_interne ||
                                                    a.reference_interne ||
                                                    a.type_mouvement
                                                )}
                                            </strong>

                                            <p>
                                                {a.numero_interne ||
                                                 a.reference_interne || ''}
                                                {' '}
                                                {a.statut || ''}
                                            </p>

                                            {a.quantite!==undefined && (
                                                <p>Quantité : {a.quantite}</p>
                                            )}
                                        </article>
                                    ))}
                                </section>
                            ))}

                    </section>
                </div>
            )}

        </section>
    );
}
