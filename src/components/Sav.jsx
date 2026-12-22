import SavOperations from './SavOperations';
import React, { useEffect, useState } from 'react';
import './Sav.css';

const initial = {
    materiel_id:'',
    cabinet_nom:'',
    technicien_nom:'',
    technicien_id:'',
    titre:'',
    description:'',
    type_incident:'',
    priorite:'Normale',
    statut:'Ouvert',
    telephone_rappel:'',
    diagnostic:'',
    solution:'',
    pieces_changees:'',
    cout:'0.00',
    intervenant:''
};

const euros = value => Number(value || 0)
    .toLocaleString('fr-FR',{
        style:'currency',
        currency:'EUR'
    });

async function api(path, options={}) {
    const response = await fetch('/api/sav'+path,{
        ...options,
        headers:{
            'Content-Type':'application/json',
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.error || 'Erreur HTTP '+response.status
        );
    }

    return data;
}

export default function Sav() {
    const [data,setData] = useState({
        tickets:[],stats:{}
    });
    const [options,setOptions] = useState({
        materiels:[],cabinets:[],techniciens:[],
        statuts:[],priorites:[]
    });
    const [form,setForm] = useState(null);
    const [historique,setHistorique] = useState([]);
    const [search,setSearch] = useState('');
    const [statut,setStatut] = useState('');
    const [priorite,setPriorite] = useState('');
    const [error,setError] = useState('');
    const [message,setMessage] = useState('');
    const [busy,setBusy] = useState(false);

    async function load() {
        try {
            const [a,b] = await Promise.all([
                api(''),api('/options')
            ]);
            setData(a);
            setOptions(b);
        } catch(e) {
            setError(e.message);
        }
    }

    useEffect(()=>{load();},[]);

    function change(key,value) {
        setForm(f=>({...f,[key]:value}));
    }

    async function ouvrir(id) {
        try {
            setError('');
            setMessage('');
            const result = await api('/'+id);
            setForm({
                ...initial,
                ...result.ticket,
                intervenant:''
            });
            setHistorique(result.historique);
        } catch(e) {
            setError(e.message);
        }
    }

    function nouveau() {
        setForm({...initial});
        setHistorique([]);
        setError('');
        setMessage('');
    }

    async function enregistrer(e) {
        e.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');

        try {
            const result = await api(
                form.id ? '/'+form.id : '',
                {
                    method:form.id?'PUT':'POST',
                    body:JSON.stringify(form)
                }
            );

            setMessage(
                result.ticket.numero_ticket+
                ' enregistré avec succès.'
            );
            setForm(null);
            await load();
        } catch(e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }


    // SAV_SUPPRESSION_V1

    async function supprimerTicket() {

        if (!form?.id || busy) return;

        const auteur=(form.intervenant||'').trim();

        if (!auteur) {
            setError(
                'Renseignez le champ Intervenant avant la suppression.'
            );
            return;
        }

        if (!window.confirm(
            'Supprimer définitivement ce ticket SAV ? '+
            'Une trace sera conservée dans l’historique général.'
        )) return;

        setBusy(true);
        setError('');
        setMessage('');

        try {
            const result=await api('/'+form.id,{
                method:'DELETE',
                body:JSON.stringify({
                    intervenant:auteur
                })
            });

            setForm(null);
            setHistorique([]);
            setMessage(result.message);
            await load();

        } catch(e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    // SAV_ETAT_PERSISTE_V1

    const ticketEnregistre = form?.id
        ? data.tickets.find(
            t=>String(t.id)===String(form.id)
        )
        : null;

    const suppressionPossible =
        Boolean(ticketEnregistre) &&
        ticketEnregistre.statut==='Ouvert' &&
        historique.length===1 &&
        historique[0]?.action==='Création' &&
        !ticketEnregistre.camera_pret_id &&
        !ticketEnregistre.date_resolution &&
        !(ticketEnregistre.diagnostic||'').trim() &&
        !(ticketEnregistre.solution||'').trim() &&
        !(ticketEnregistre.pieces_changees||'').trim() &&
        Number(ticketEnregistre.cout||0)===0;

    const tickets = data.tickets.filter(t=>{
        const haystack = [
            t.numero_ticket,t.cabinet,t.titre,
            t.camera_sn,t.camera_modele,
            t.technicien_nom
        ].join(' ').toLowerCase();

        return haystack.includes(search.toLowerCase())
            && (!statut || t.statut===statut)
            && (!priorite || t.priorite===priorite);
    });

    const s = data.stats;
    const verrouille = ticketEnregistre?.statut==='Clôturé';

    return (
        <section className="sav-v1">
            <header className="sav-heading">
                <div>
                    <h1>Service après-vente</h1>
                    <p>Gestion des incidents et interventions</p>
                </div>
                <button onClick={nouveau}>
                    + Nouveau ticket
                </button>
            </header>

            <div className="sav-kpis">
                {[
                    ['Tickets',s.total||0],
                    ['Ouverts',s.ouverts||0],
                    ['En cours',s.en_cours||0],
                    ['Urgents',s.urgents||0],
                    ['Résolus / clôturés',s.resolus||0],
                    ['Coût total',euros(s.cout_total)],
                    ['Délai moyen',
                        s.delai_moyen==null
                        ? '—'
                        : s.delai_moyen+' j']
                ].map(([label,value])=>(
                    <article key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                    </article>
                ))}
            </div>

            {error && <div role="alert"
                className="sav-error">{error}</div>}

            {message && <div role="status"
                className="sav-success">{message}</div>}

            <div className="sav-filtres">
                <input
                    placeholder="Rechercher un ticket"
                    value={search}
                    onChange={e=>setSearch(e.target.value)}
                />
                <select value={statut}
                    onChange={e=>setStatut(e.target.value)}>
                    <option value="">Tous les statuts</option>
                    {options.statuts.map(v=>
                        <option key={v}>{v}</option>
                    )}
                </select>
                <select value={priorite}
                    onChange={e=>setPriorite(e.target.value)}>
                    <option value="">Toutes les priorités</option>
                    {options.priorites.map(v=>
                        <option key={v}>{v}</option>
                    )}
                </select>
            </div>

            <div className="sav-table-wrap">
                <table className="sav-table">
                    <thead>
                        <tr>
                            {[
                                'Ticket','Cabinet','Caméra',
                                'Incident','Priorité','Statut',
                                'Technicien','Coût','Délai',
                                'Action'
                            ].map(v=><th key={v}>{v}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {tickets.map(t=>(
                            <tr key={t.id}>
                                <td>{t.numero_ticket}</td>
                                <td>{t.cabinet}</td>
                                <td>
                                    {t.camera_modele}
                                    <small>{t.camera_sn}</small>
                                </td>
                                <td>{t.titre}</td>
                                <td>
                                    <span className={
                                        'sav-pill '+(
                                            t.priorite==='Urgente'
                                            ? 'urgent':''
                                        )
                                    }>{t.priorite}</span>
                                </td>
                                <td>{t.statut}</td>
                                <td>{t.technicien_nom||'—'}</td>
                                <td>{euros(t.cout)}</td>
                                <td>{
                                    t.delai_jours==null
                                    ? '—':t.delai_jours+' j'
                                }</td>
                                <td>
                                    <button
                                        onClick={()=>ouvrir(t.id)}>
                                        Détail
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {!tickets.length && <tr>
                            <td colSpan="10">
                                Aucun ticket SAV
                            </td>
                        </tr>}
                    </tbody>
                </table>
            </div>

            {form && (
                <div className="sav-overlay">
                    <form className="sav-form"
                        onSubmit={enregistrer}>
                        <header className="sav-heading">
                            <h2>{form.numero_ticket
                                ||'Nouveau ticket SAV'}</h2>
                            <button type="button"
                                onClick={()=>setForm(null)}>
                                Fermer
                            </button>
                        </header>

                        {error && <div role="alert"
                            className="sav-error">{error}</div>}

                        
            {form?.id && suppressionPossible && (
                <button
                    type="button"
                    disabled={busy}
                    onClick={supprimerTicket}
                    style={{
                        background:'#b91c1c',
                        color:'#fff',
                        padding:'10px 16px',
                        borderRadius:'6px',
                        border:0,
                        cursor:'pointer'
                    }}
                >
                    Supprimer le ticket
                </button>
            )}
<fieldset disabled={busy||verrouille}>
                            <div className="sav-grid">
                                <label>Caméra *
                                    <select required
                                        value={form.materiel_id||''}
                                        onChange={e=>{
                                            const id=e.target.value;
                                            const m=options.materiels
                                                .find(x=>String(x.id)===id);
                                            setForm(f=>({
                                                ...f,
                                                materiel_id:id,
                                                cabinet_nom:m?.cabinet
                                                    ||f.cabinet_nom
                                            }));
                                        }}>
                                        <option value="">
                                            Sélectionner
                                        </option>
                                        {options.materiels.map(m=>(
                                            <option key={m.id}
                                                value={m.id}>
                                                {m.camera_modele}
                                                {' — '}{m.camera_sn}
                                                {' — '}{m.cabinet}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label>Cabinet *
                                    <input required
                                        list="sav-cabinets"
                                        value={form.cabinet_nom||''}
                                        onChange={e=>change(
                                            'cabinet_nom',e.target.value
                                        )}/>
                                    <datalist id="sav-cabinets">
                                        {options.cabinets.map(c=>
                                            <option key={c} value={c}/>
                                        )}
                                    </datalist>
                                </label>

                                <label>Technicien
                                    <select
                                        value={form.technicien_id||''}
                                        onChange={e=>change(
                                            'technicien_id',e.target.value
                                        )}>
                                        <option value="">
                                            Saisie manuelle
                                        </option>
                                        {options.techniciens.map(t=>
                                            <option key={t.id} value={t.id}>
                                                {t.nom} {t.prenom}
                                            </option>
                                        )}
                                    </select>
                                </label>

                                {[
                                    ['technicien_nom','Nom du technicien'],
                                    ['titre','Titre *'],
                                    ['type_incident','Type d’incident *'],
                                    ['telephone_rappel','Téléphone'],
                                    ['cout','Coût total (€)'],
                                    ['intervenant','Intervenant *']
                                ].map(([key,label])=>(
                                    <label key={key}>{label}
                                        <input
                                            required={[
                                                'titre','type_incident',
                                                'intervenant'
                                            ].includes(key)}
                                            value={form[key]??''}
                                            onChange={e=>change(
                                                key,e.target.value
                                            )}
                                        />
                                    </label>
                                ))}

                                <label>Priorité
                                    <select value={form.priorite}
                                        onChange={e=>change(
                                            'priorite',e.target.value
                                        )}>
                                        {options.priorites.map(v=>
                                            <option key={v}>{v}</option>
                                        )}
                                    </select>
                                </label>

                                <label>Statut
                                    <select disabled={!form.id}
                                        value={form.statut}
                                        onChange={e=>change(
                                            'statut',e.target.value
                                        )}>
                                        {options.statuts.map(v=>
                                            <option key={v}>{v}</option>
                                        )}
                                    </select>
                                </label>
                            </div>

                            {[
                                ['description','Description *'],
                                ['diagnostic','Diagnostic'],
                                ['solution','Solution'],
                                ['pieces_changees','Pièces changées']
                            ].map(([key,label])=>(
                                <label key={key}>{label}
                                    <textarea
                                        required={key==='description'}
                                        rows={3}
                                        value={form[key]||''}
                                        onChange={e=>change(
                                            key,e.target.value
                                        )}
                                    />
                                </label>
                            ))}

                            <div className="sav-actions">
                                <button type="button"
                                    onClick={()=>setForm(null)}>
                                    Annuler
                                </button>
                                <button type="submit"
                                    disabled={busy||verrouille}>
                                    {busy
                                        ?'Enregistrement...'
                                        :'Enregistrer'}
                                </button>
                            </div>
                        </fieldset>

                        
        {form.id && ticketEnregistre && (
            <SavOperations
                key={form.id}
                ticket={{
                    ...ticketEnregistre,
                    camera_pret_id:form.camera_pret_id
                }}
                onChanged={async()=>{
                    const r = await api('/'+form.id);
                    setHistorique(r.historique);
                    setForm(f=>({
                        ...f,
                        camera_pret_id:r.ticket.camera_pret_id
                    }));
                    await load();
                }}
            />
        )}

        {form.id && (
                            <section>
                                <h3>Historique des interventions</h3>
                                {historique.map(h=>(
                                    <article className="sav-history"
                                        key={h.id}>
                                        <strong>{h.action}</strong>
                                        <span>
                                            {h.date_action}
                                            {' — '}{h.intervenant}
                                        </span>
                                    </article>
                                ))}
                            </section>
                        )}
                    </form>
                </div>
            )}
        </section>
    );
}
