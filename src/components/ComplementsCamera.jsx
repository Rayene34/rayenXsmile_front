import {useEffect,useState} from 'react';
import './ComplementsCamera.css';

export default function ComplementsCamera({materiel}) {
    const [data,setData] = useState(null);
    const [error,setError] = useState('');

    useEffect(()=>{
        if (!materiel?.id ||
            materiel.categorie === 'stock_pc') return;

        const controller = new AbortController();

        setData(null);
        setError('');

        fetch(`/api/materiels/${materiel.id}/complements`,{
            signal:controller.signal
        })
        .then(async r=>{
            const d = await r.json();
            if (!r.ok) throw new Error(d.error);
            return d;
        })
        .then(setData)
        .catch(e=>{
            if(e.name !== 'AbortError') setError(e.message);
        });

        return ()=>controller.abort();

    },[materiel?.id,materiel?.categorie]);

    if (!materiel || materiel.categorie === 'stock_pc') {
        return null;
    }

    return (
        <section className="cc-section">
            <h3>Accessoires, consommables et pièces</h3>

            {error && <p className="cc-error">{error}</p>}

            {!data && !error && <p>Chargement...</p>}

            {data && (
                <>
                    <h4>Accessoires actuellement associés</h4>

                    <div className="cc-scroll">
                        <table className="cc-table">
                            <thead>
                                <tr>
                                    <th>N° interne</th>
                                    <th>Désignation</th>
                                    <th>Marque</th>
                                    <th>État</th>
                                    <th>Date affectation</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.accessoires.map(a=>(
                                    <tr key={a.id}>
                                        <td>{a.numero_interne}</td>
                                        <td>{a.designation}</td>
                                        <td>{a.marque || '—'}</td>
                                        <td>{a.etat_physique || '—'}</td>
                                        <td>{a.date_affectation}</td>
                                    </tr>
                                ))}

                                {!data.accessoires.length && (
                                    <tr>
                                        <td colSpan="5">
                                            Aucun accessoire associé.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <h4>Consommables et pièces — mouvements</h4>

                    <div className="cc-scroll">
                        <table className="cc-table">
                            <thead>
                                <tr>
                                    <th>Référence</th>
                                    <th>Désignation</th>
                                    <th>Mouvement</th>
                                    <th>Quantité</th>
                                    <th>Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.mouvements_consommables.map(c=>(
                                    <tr key={c.id}>
                                        <td>{c.reference_interne}</td>
                                        <td>{c.designation}</td>
                                        <td>{c.type_mouvement}</td>
                                        <td>{c.quantite}</td>
                                        <td>{c.date_mouvement}</td>
                                    </tr>
                                ))}

                                {!data.mouvements_consommables.length && (
                                    <tr>
                                        <td colSpan="5">
                                            Aucun mouvement enregistré.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <details>
                        <summary>
                            Historique des affectations accessoires
                            ({data.historique_accessoires.length})
                        </summary>

                        {data.historique_accessoires.map(a=>(
                            <div className="cc-history" key={a.id}>
                                <strong>
                                    {a.numero_interne} — {a.designation}
                                </strong>
                                <p>Affectation : {a.date_affectation}</p>
                                <p>Cabinet : {a.cabinet}</p>
                                <p>Technicien : {a.technicien}</p>
                                <p>
                                    Restitution :
                                    {' '}
                                    {a.date_restitution || 'En cours'}
                                </p>
                            </div>
                        ))}
                    </details>
                </>
            )}
        </section>
    );
}
