import {useState,useEffect} from 'react';
import './StockComplementaire.css';

export default function KpiComplements() {
    const [data,setData] = useState(null);
    const [error,setError] = useState('');

    useEffect(()=>{
        const controller = new AbortController();

        fetch('/api/dashboard/complements',{
            signal:controller.signal
        })
        .then(async r=>{
            const d = await r.json();
            if(!r.ok) throw new Error(d.error || 'Erreur KPI');
            return d;
        })
        .then(setData)
        .catch(e=>{
            if(e.name!=='AbortError') setError(e.message);
        });

        return ()=>controller.abort();
    },[]);

    if(error) return <p className="sc-error">{error}</p>;

    if(!data) return <p>Chargement des stocks...</p>;

    const fields = [
        ['accessoires_total','Total accessoires'],
        ['accessoires_stock','Accessoires disponibles'],
        ['accessoires_affectes','Accessoires affectés'],
        ['accessoires_controle','Accessoires à contrôler'],
        ['accessoires_maintenance','Accessoires en maintenance'],
        ['consommables_stock','Quantité consommables'],
        ['pieces_stock','Quantité pièces de rechange'],
        ['references_epuisees','Références épuisées'],
        ['pcs_a_controler','PC en attente / maintenance']
    ];

    return (
        <section className="sc-container">
            <h2>Stocks complémentaires et maintenance</h2>

            <div className="sc-kpis">
                {fields.map(([key,label])=>(
                    <div className="sc-kpi" key={key}>
                        <span>{label}</span>
                        <strong>{data[key]}</strong>
                    </div>
                ))}
            </div>
        </section>
    );
}
