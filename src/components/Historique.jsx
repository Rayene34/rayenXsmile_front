import React, { useEffect, useState } from 'react';
import './HistoriqueV1.css';

const SOURCES = {
    materiel: 'Matériels',
    accessoire: 'Accessoires',
    affectation: 'Affectations',
    demande: 'Demandes praticiens',
    reference: 'Références stock',
    sav: 'SAV',
    ca: 'Imports CA',
    consommable: 'Consommables'
};

const EMPTY = {
    q: '',
    source: '',
    action: '',
    debut: '',
    fin: ''
};

const API = '/api/historique/global';

async function charger(params, signal) {
    const query = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value !== '' && value != null) {
            query.set(key, value);
        }
    });

    const response = await fetch(
        API + '?' + query.toString(),
        { signal, cache: 'no-store' }
    );

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));

        throw new Error(
            error.error || `Erreur HTTP ${response.status}`
        );
    }

    return response.json();
}

function afficherValeur(value) {
    if (value == null || value === '') {
        return 'Non renseigné';
    }

    try {
        return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
        return String(value);
    }
}

function celluleCSV(value) {
    let text = String(value ?? '');

    if (/^[\s]*[=+\-@]/.test(text) ||
        /^[\t\r\n]/.test(text)) {
        text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
}

export default function Historique() {

    const [filtres, setFiltres] = useState({...EMPTY});
    const [actifs, setActifs] = useState({...EMPTY});
    const [page, setPage] = useState(1);
    const [limite, setLimite] = useState(20);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [detail, setDetail] = useState(null);
    const [exporting, setExporting] = useState(false);
    const [exportError, setExportError] = useState('');
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {

        const controller = new AbortController();

        setLoading(true);
        setError('');

        charger(
            {...actifs, page, limite},
            controller.signal
        )
        .then(result => {
            if (!controller.signal.aborted) {
                setData(result);
            }
        })
        .catch(e => {
            if (!controller.signal.aborted) {
                setError(e.message);
            }
        })
        .finally(() => {
            if (!controller.signal.aborted) {
                setLoading(false);
            }
        });

        return () => controller.abort();

    }, [actifs, page, limite, refresh]);

    useEffect(() => {

        if (!detail) return;

        const close = event => {
            if (event.key === 'Escape') {
                setDetail(null);
            }
        };

        window.addEventListener('keydown', close);

        return () => {
            window.removeEventListener('keydown', close);
        };

    }, [detail]);

    const update = (key, value) => {
        setFiltres(previous => ({
            ...previous,
            [key]: value
        }));
    };

    const appliquer = event => {
        event.preventDefault();
        setPage(1);
        setActifs({...filtres});
    };

    const reset = () => {
        setFiltres({...EMPTY});
        setActifs({...EMPTY});
        setPage(1);
    };

    const filtrerSource = source => {
        const next = {...actifs, source};

        setFiltres(next);
        setActifs(next);
        setPage(1);
    };

    async function exporter() {

        setExporting(true);
        setExportError('');

        try {

            const first = await charger({
                ...actifs,
                page: 1,
                limite: 200
            });

            const items = [...first.items];

            for (let p = 2; p <= first.pages; p++) {
                const result = await charger({
                    ...actifs,
                    page: p,
                    limite: 200
                });

                items.push(...result.items);
            }

            const unique = new Map(
                items.map(item => [item.uid, item])
            );

            if (unique.size !== first.total ||
                items.length !== first.total) {
                throw new Error(
                    'Historique modifié pendant export. Réessayez.'
                );
            }

            const headers = [
                'Identifiant',
                'Date',
                'Source',
                'Action',
                'Objet',
                'Détail',
                'Intervenant',
                'Avant',
                'Après'
            ];

            const rows = [...unique.values()].map(item => [
                item.uid,
                item.date_action,
                SOURCES[item.source] || item.source,
                item.action,
                item.objet,
                item.detail,
                item.intervenant,
                item.avant,
                item.apres
            ]);

            const csv = [headers, ...rows]
                .map(row => row.map(celluleCSV).join(';'))
                .join('\r\n');

            const blob = new Blob(
                ['\uFEFF', csv],
                {type: 'text/csv;charset=utf-8;'}
            );

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');

            link.href = url;
            link.download =
                'Smile_Historique_' +
                new Date().toISOString().slice(0,10) +
                '.csv';

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => URL.revokeObjectURL(url), 1000);

        } catch (e) {
            setExportError(e.message);
        } finally {
            setExporting(false);
        }
    }

    const items = data?.items || [];
    const sources = data?.sources || {};

    const totalGlobal = Object.values(sources)
        .reduce((sum, n) => sum + Number(n), 0);

    return (
        <section className="m10-history">

            <header className="m10-header">
                <div>
                    <div className="m10-eyebrow">
                        PARC SMILE · MODULE 10
                    </div>
                    <h1>Historique global</h1>
                    <p>
                        Traçabilité des opérations
                        et événements du parc Smile.
                    </p>
                </div>

                <div className="m10-actions">
                    <button
                        type="button"
                        onClick={() => setRefresh(n => n+1)}
                        disabled={loading}
                    >
                        Actualiser
                    </button>

                    <button
                        type="button"
                        className="m10-primary"
                        onClick={exporter}
                        disabled={loading || exporting || !!error}
                    >
                        {exporting
                            ? 'Export en cours...'
                            : 'Exporter CSV'}
                    </button>
                </div>
            </header>

            <div className="m10-kpis">

                <button
                    className="m10-kpi"
                    onClick={() => filtrerSource('')}
                    type="button"
                >
                    <span>Total des événements</span>
                    <strong>{totalGlobal}</strong>
                </button>

                {Object.entries(SOURCES).map(([key,label]) => (
                    <button
                        type="button"
                        key={key}
                        onClick={() => filtrerSource(key)}
                        className={
                            'm10-kpi ' +
                            (actifs.source === key
                                ? 'm10-selected'
                                : '')
                        }
                    >
                        <span>{label}</span>
                        <strong>{sources[key] ?? 0}</strong>
                    </button>
                ))}
            </div>

            <form
                className="m10-filters"
                onSubmit={appliquer}
            >
                <label className="m10-search">
                    Recherche
                    <input
                        value={filtres.q}
                        maxLength={255}
                        placeholder="Objet, action, intervenant..."
                        onChange={e => update('q',e.target.value)}
                    />
                </label>

                <label>
                    Source
                    <select
                        value={filtres.source}
                        onChange={e =>
                            update('source',e.target.value)}
                    >
                        <option value="">
                            Toutes les sources
                        </option>

                        {Object.entries(SOURCES).map(([key,label]) =>
                            <option key={key} value={key}>
                                {label}
                            </option>
                        )}
                    </select>
                </label>

                <label>
                    Action exacte
                    <input
                        value={filtres.action}
                        maxLength={255}
                        placeholder="Toutes les actions"
                        onChange={e =>
                            update('action',e.target.value)}
                    />
                </label>

                <label>
                    Date de début
                    <input
                        type="date"
                        value={filtres.debut}
                        onChange={e =>
                            update('debut',e.target.value)}
                    />
                </label>

                <label>
                    Date de fin
                    <input
                        type="date"
                        value={filtres.fin}
                        onChange={e =>
                            update('fin',e.target.value)}
                    />
                </label>

                <div className="m10-actions">
                    <button
                        type="submit"
                        className="m10-primary"
                    >
                        Appliquer
                    </button>

                    <button type="button" onClick={reset}>
                        Réinitialiser
                    </button>
                </div>
            </form>

            {exportError && (
                <div role="alert" className="m10-error">
                    {exportError}
                </div>
            )}

            {error && (
                <div role="alert" className="m10-error">
                    {error}
                </div>
            )}

            <div className="m10-toolbar">
                <strong aria-live="polite">
                    {loading
                        ? 'Chargement...'
                        : `${data?.total ?? 0} événement(s)`}
                </strong>

                <label>
                    Par page
                    <select
                        value={limite}
                        onChange={e => {
                            setLimite(Number(e.target.value));
                            setPage(1);
                        }}
                    >
                        {[10,20,50,100].map(n => (
                            <option key={n} value={n}>{n}</option>
                        ))}
                    </select>
                </label>
            </div>

            <div className="m10-table-wrap">
                <table className="m10-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Source</th>
                            <th>Action</th>
                            <th>Objet</th>
                            <th>Intervenant</th>
                            <th>Détail</th>
                        </tr>
                    </thead>

                    <tbody>
                        {!loading && !error && items.map(item => (
                            <tr key={item.uid}>
                                <td>{item.date_action || '—'}</td>
                                <td>
                                    <span className="m10-source">
                                        {SOURCES[item.source]
                                            || item.source}
                                    </span>
                                </td>
                                <td>{item.action}</td>
                                <td>{item.objet || '—'}</td>
                                <td>{item.intervenant || '—'}</td>
                                <td>
                                    <button
                                        type="button"
                                        onClick={() => setDetail(item)}
                                    >
                                        Consulter
                                    </button>
                                </td>
                            </tr>
                        ))}

                        {!loading && !error &&
                            items.length === 0 && (
                            <tr>
                                <td colSpan={6}>
                                    Aucun événement trouvé.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <footer className="m10-pagination">

                <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage(p => p-1)}
                >
                    Précédent
                </button>

                <span>
                    Page {data?.pages ? page : 0}
                    {' / '}
                    {data?.pages ?? 0}
                </span>

                <button
                    type="button"
                    disabled={
                        loading ||
                        page >= (data?.pages || 0)
                    }
                    onClick={() => setPage(p => p+1)}
                >
                    Suivant
                </button>

            </footer>

            {detail && (
                <div
                    className="m10-overlay"
                    onClick={() => setDetail(null)}
                >
                    <section
                        className="m10-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Détail historique"
                        onClick={e => e.stopPropagation()}
                    >
                        <header className="m10-header">
                            <div>
                                <div className="m10-eyebrow">
                                    {detail.uid}
                                </div>
                                <h2>{detail.action}</h2>
                            </div>

                            <button
                                type="button"
                                autoFocus
                                onClick={() => setDetail(null)}
                            >
                                Fermer
                            </button>
                        </header>

                        <dl className="m10-detail">
                            <dt>Date</dt>
                            <dd>{detail.date_action || '—'}</dd>

                            <dt>Source</dt>
                            <dd>{SOURCES[detail.source]}</dd>

                            <dt>Objet</dt>
                            <dd>{detail.objet || '—'}</dd>

                            <dt>Intervenant</dt>
                            <dd>{detail.intervenant || '—'}</dd>

                            <dt>Description</dt>
                            <dd>{detail.detail || '—'}</dd>
                        </dl>

                        <div className="m10-comparison">
                            <div>
                                <h3>Avant</h3>
                                <pre>
                                    {afficherValeur(detail.avant)}
                                </pre>
                            </div>

                            <div>
                                <h3>Après</h3>
                                <pre>
                                    {afficherValeur(detail.apres)}
                                </pre>
                            </div>
                        </div>
                    </section>
                </div>
            )}

        </section>
    );
}
