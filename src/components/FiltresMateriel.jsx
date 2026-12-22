import React from 'react';
import './FiltresMateriel.css';

export const FILTRES_VIDES = {
    marque:'',
    modele:'',
    region:'',
    statut:'',
    cabinet:''
};

export function valeurFiltre(m,champ) {

    switch(champ) {

        case 'marque':
            return m.categorie === 'stock_pc'
                ? m.pcMarque || ''
                : m.marque || '';

        case 'modele':
            return m.categorie === 'stock_pc'
                ? m.pcModele || ''
                : m.cameraModele || '';

        default:
            return m[champ] || '';
    }
}

export function correspondFiltres(m,filtres) {

    return Object.entries(filtres).every(
        ([champ,valeur]) => {
            if (!valeur) return true;

            const actuel = valeurFiltre(m,champ);

            return valeur === '__VIDE__'
                ? !actuel
                : actuel === valeur;
        }
    );
}

export default function FiltresMateriel({
    materiels,
    filtres,
    onChange,
    total
}) {

    const champs = [
        ['marque','Marque'],
        ['modele','Modèle'],
        ['region','Région'],
        ['statut','Statut'],
        ['cabinet','Cabinet / emplacement']
    ];

    return (
        <div className="pm-filtres">

            <div className="pm-filtres-titre">
                <strong>Filtres du parc matériel</strong>
                <span>{total} résultat(s)</span>
            </div>

            <div className="pm-filtres-grid">

                {champs.map(([champ,label])=>{

                    const options = [...new Set(
                        materiels
                            .map(m=>valeurFiltre(m,champ))
                            .filter(Boolean)
                    )].sort(
                        (a,b)=>a.localeCompare(b,'fr')
                    );

                    return (
                        <label key={champ}>

                            <span>{label}</span>

                            <select
                                value={filtres[champ]}
                                onChange={e=>onChange({
                                    ...filtres,
                                    [champ]:e.target.value
                                })}
                            >
                                <option value="">
                                    Tous
                                </option>

                                <option value="__VIDE__">
                                    Non renseigné
                                </option>

                                {options.map(v=>(
                                    <option key={v} value={v}>
                                        {v}
                                    </option>
                                ))}

                            </select>

                        </label>
                    );
                })}

            </div>

            <button
                type="button"
                className="pm-reset"
                onClick={()=>onChange({
                    ...FILTRES_VIDES
                })}
            >
                Réinitialiser les filtres
            </button>

        </div>
    );
}
