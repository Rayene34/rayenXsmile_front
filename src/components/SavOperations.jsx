import React,{useEffect,useState} from 'react';

const euros = n => n==null
    ? 'Non renseigné'
    : Number(n).toLocaleString('fr-FR',{
        style:'currency',currency:'EUR'
    });

export default function SavOperations({
    ticket,
    onChanged
}) {
    const [data,setData] = useState({
        prets:[],pieces:[],cout_pieces:{}
    });
    const [options,setOptions] = useState({
        cameras:[],pieces:[]
    });
    const [camera,setCamera] = useState('');
    const [piece,setPiece] = useState('');
    const [quantite,setQuantite] = useState('1');
    const [auteur,setAuteur] = useState('');
    const [busy,setBusy] = useState(false);
    const [error,setError] = useState('');
    const [message,setMessage] = useState('');
    const [cle,setCle] = useState(
        ()=>crypto.randomUUID()
    );

    const base = '/api/sav/'+ticket.id+'/operations';

    async function api(path,body) {
        const r = await fetch(base+path,
            body===undefined
            ? {}
            : {
                method:'POST',
                headers:{
                    'Content-Type':'application/json'
                },
                body:JSON.stringify(body)
            }
        );

        const d = await r.json();

        if (!r.ok) {
            throw new Error(d.error||'Erreur HTTP '+r.status);
        }

        return d;
    }

    async function load() {
        const [a,b] = await Promise.all([
            api(''),api('/options')
        ]);

        setData(a);
        setOptions(b);
    }

    useEffect(()=>{
        load().catch(e=>setError(e.message));
    },[ticket.id]);

    async function action(path,payload) {

        if (!auteur.trim()) {
            setError('Renseigner l’intervenant.');
            return;
        }

        if (busy) return;

        setBusy(true);
        setError('');
        setMessage('');

        try {
            await api(path,{
                ...payload,
                intervenant:auteur.trim()
            });

            if (path==='/piece') {
                setCle(crypto.randomUUID());
            }

            setCamera('');
            setPiece('');
            setQuantite('1');

            await load();

            setMessage('Opération enregistrée.');

            if (onChanged) await onChanged();

        } catch(e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    const pret = data.prets.find(
        p=>p.date_retour===null
    );

    const ferme = ticket.statut==='Clôturé';
    const termine = ferme||ticket.statut==='Résolu';

    return (
        <section className="sav-operations">
            <h3>Caméras de prêt et pièces de rechange</h3>

            {error && <div role="alert"
                className="sav-error">{error}</div>}

            {message && <div role="status"
                className="sav-success">{message}</div>}

            {!ferme && <label>
                Intervenant des opérations
                <input value={auteur}
                    onChange={e=>setAuteur(e.target.value)}
                    placeholder="Nom de l’intervenant"/>
            </label>}

            <article className="sav-operation-card">
                <h4>Caméra de prêt</h4>

                {pret ? (
                    <>
                        <p>
                            <strong>{pret.camera_modele}</strong>
                            {' — '}{pret.camera_sn}
                        </p>
                        <p>Prêt depuis : {pret.date_pret}</p>

                        {!ferme && <button type="button"
                            disabled={busy}
                            onClick={()=>{
                                if (window.confirm(
                                    'Confirmer la restitution ?'
                                )) action('/retour',{});
                            }}>
                            Restituer la caméra
                        </button>}
                    </>
                ) : (
                    <>
                        <p>Aucune caméra prêtée actuellement.</p>

                        {!termine && <>
                            <select value={camera}
                                onChange={e=>setCamera(e.target.value)}>
                                <option value="">
                                    Sélectionner une caméra disponible
                                </option>
                                {options.cameras.map(c=>(
                                    <option key={c.id} value={c.id}>
                                        {c.camera_modele}
                                        {' — '}{c.camera_sn}
                                    </option>
                                ))}
                            </select>

                            <button type="button"
                                disabled={busy||!camera}
                                onClick={()=>action('/pret',{
                                    camera_id:camera
                                })}>
                                Enregistrer le prêt
                            </button>
                        </>}
                    </>
                )}

                {data.prets.map(p=>(
                    <div className="sav-history" key={p.id}>
                        <strong>
                            {p.camera_modele} — {p.camera_sn}
                        </strong>
                        <span>Prêt : {p.date_pret}</span>
                        <span>
                            Retour : {p.date_retour||'En cours'}
                        </span>
                    </div>
                ))}
            </article>

            <article className="sav-operation-card">
                <h4>Pièces et consommables utilisés</h4>

                {!termine && <>
                    <select value={piece}
                        onChange={e=>{
                            setPiece(e.target.value);
                            setCle(crypto.randomUUID());
                        }}>
                        <option value="">
                            Sélectionner une pièce
                        </option>
                        {options.pieces.map(p=>(
                            <option key={p.id} value={p.id}>
                                {p.designation}
                                {' — Stock : '}{p.quantite_stock}
                                {' — '}{euros(p.prix_unitaire)}
                            </option>
                        ))}
                    </select>

                    <label>Quantité
                        <input type="number" min="1" step="1"
                            value={quantite}
                            onChange={e=>{
                                setQuantite(e.target.value);
                                setCle(crypto.randomUUID());
                            }}/>
                    </label>

                    <button type="button"
                        disabled={
                            busy||!piece||
                            Number(quantite)<1||
                            !Number.isInteger(Number(quantite))
                        }
                        onClick={()=>{
                            if (window.confirm(
                                'Confirmer la sortie du stock ?'
                            )) action('/piece',{
                                consommable_id:piece,
                                quantite,
                                cle_operation:cle
                            });
                        }}>
                        Enregistrer la consommation
                    </button>
                </>}

                <div className="sav-table-wrap">
                    <table className="sav-table">
                        <thead>
                            <tr>
                                <th>Pièce</th>
                                <th>Quantité</th>
                                <th>Prix unitaire</th>
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.pieces.map(p=>(
                                <tr key={p.id}>
                                    <td>{p.designation}</td>
                                    <td>{p.quantite}</td>
                                    <td>{euros(p.prix_unitaire)}</td>
                                    <td>{euros(p.total)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <p>
                    <strong>
                        Coût des pièces renseignées :
                        {' '}{euros(data.cout_pieces.total_connu)}
                    </strong>
                </p>

                {Number(data.cout_pieces.prix_manquants)>0 &&
                    <p>Attention : certains prix sont inconnus.</p>}

                <small>
                    Le coût total du ticket reste saisi séparément.
                    Aucun double comptage automatique.
                </small>
            </article>
        </section>
    );
}
