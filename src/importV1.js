export async function previsualiserImportV1(file, csrf = '') {
    if (!file) {
        throw new Error('Selectionnez un fichier Excel.');
    }

    const form = new FormData();
    form.append('fichier', file);

    const headers = {};

    if (csrf) {
        headers['X-Smile-CSRF'] = csrf;
    }

    const response = await fetch(
        '/api/inventaire/import-v1/previsualiser',
        {
            method: 'POST',
            body: form,
            headers,
            credentials: 'same-origin',
            cache: 'no-store'
        }
    );

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error('Reponse API invalide.');
    }

    if (!response.ok) {
        throw new Error(
            data.error || `Erreur HTTP ${response.status}`
        );
    }

    return data;
}