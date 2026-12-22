import React, { useState } from 'react';
import App from './App.jsx';
import InventaireImportV1 from './components/InventaireImportV1.jsx';

export default function AppModule11() {
    const [page, setPage] = useState('application');

    return (
        <>
            <nav className="module11-navigation">
                <button onClick={() => setPage('application')}>
                    Application Smile
                </button>

                <button onClick={() => setPage('import')}>
                    Module 11 - Import Excel
                </button>
            </nav>

            <div hidden={page !== 'application'}>
                <App />
            </div>

            {page === 'import' && (
                <InventaireImportV1 />
            )}
        </>
    );
}