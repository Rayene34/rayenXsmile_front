import React, { useState } from 'react';
import { previsualiserImportV1 } from '../importV1';
import './InventaireImportV1.css';

export default function InventaireImportV1({ csrf = '' }) {
    const [file, setFile] = useState(null);
    const [resultat, setResultat] = useState(null);
    const [erreur, setErreur] = useState('');
    const [loading, setLoading] = useState(false);

    function selectionner(event) {
        setResultat(null);
        setErreur('');

        const selected = event.target.files?.[0] || null;

        if (selected && !/\.(xlsx|csv)$/i.test(selected.name)) {
            setFile(null);
            setErreur('Format accepte : XLSX ou CSV.');
            event.target.value = '';
            return;
        }

        setFile(selected);
    }

    async function analyser(event) {
        event.preventDefault();

        if (!file || loading) return;

        setLoading(true);
        setErreur('');
        setResultat(null);

        try {
            const data = await previsualiserImportV1(file, csrf);
            setResultat(data);
        } catch (error) {
            setErreur(error.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="import-v1">
            <h2>Import inventaire Excel</h2>

            <p>
                Module 11 - Previsualisation et rapprochement
                des materiels.
            </p>

            <div className="import-v1-warning">
                Mode previsualisation.
                La confirmation reste verrouillee.
            </div>

            <form onSubmit={analyser}>
                <label htmlFor="import-v1-file">
                    Fichier inventaire
                </label>

                <input
                    id="import-v1-file"
                    type="file"
                    accept=".xlsx,.csv"
                    onChange={selectionner}
                    disabled={loading}
                />

                <button
                    type="submit"
                    disabled={!file || loading}
                >
                    {loading
                        ? 'Analyse en cours...'
                        : 'Previsualiser'}
                </button>
            </form>

            {erreur && (
                <div role="alert" className="import-v1-error">
                    {erreur}
                </div>
            )}

            {resultat !== null && (
                <div className="import-v1-result">
                    <h3>Resultat du rapprochement</h3>

                    <pre>
                        {JSON.stringify(resultat, null, 2)}
                    </pre>

                    <button disabled type="button">
                        Confirmation verrouillee
                    </button>

                    <p>
                        Validation metier obligatoire avant import.
                    </p>
                </div>
            )}
        </section>
    );
}