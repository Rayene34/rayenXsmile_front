import { useEffect, useState } from 'react';

export default function ListeMarques() {
  const [marques, setMarques] = useState([]);

  useEffect(() => {
    fetch('/api/referentiels')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setMarques(d.marque || []))
      .catch(() => setMarques([]));
  }, []);

  return (
    <datalist id="liste-marques">
      {marques.map((m) => <option key={m.id} value={m.nom} />)}
    </datalist>
  );
}
