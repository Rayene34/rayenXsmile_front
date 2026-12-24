import { useState } from 'react';
import './Assistant.css';

const norme = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const AIDE = [
  [/document|ged|facture/, 'Administratif → GED → Documents généraux → « Ajouter un document ».'],
  [/contrat|\bpv\b/, 'Matériel → Parc → Caméras déployées → Voir plus → Documents.'],
  [/compte|utilisateur|droit/, 'Paramètres → Comptes (administrateur seulement).'],
  [/restitu/, 'Caméras déployées → « Restituer ». À utiliser seulement pour un vrai retour.'],
  [/cabinet.*ajout|ajout.*cabinet|annuaire/, 'Paramètres → Annuaires → Cabinets.'],
];

async function repondre(question) {
  const q = norme(question);
  const combien = /combien|nombre/.test(q);
  if (!combien) {
    const aide = AIDE.find(([motif]) => motif.test(q));
    if (aide) return aide[1];
  }
  const r = await fetch('/api/materiels');
  if (!r.ok) throw new Error();
  const liste = await r.json();
  if (combien) {
    const deployes = liste.filter((m) => m.categorie === 'deploye').length;
    const pc = liste.filter((m) => m.categorie === 'stock_pc').length;
    const stock = liste.filter((m) => /stock/.test(m.categorie) && m.categorie !== 'stock_pc').length;
    return `Déployés : ${deployes}\nCaméras en stock : ${stock}\nPC et iPad en stock : ${pc}`;
  }
  const mots = q.split(/\s+/).filter((x) => x.length > 2 && !/^(dr|docteur|cherche|trouve|ou|est|camera|numero|cabinet|le|la|les|des)$/.test(x));
  if (!mots.length) return 'Écris un nom de cabinet ou un numéro de série.';
  const trouves = liste.filter((m) => mots.every((x) => norme(`${m.cabinet} ${m.cameraSn} ${m.pcSn}`).includes(x)));
  if (!trouves.length) return 'Aucun matériel trouvé.';
  return trouves.slice(0, 5).map((m) => `${m.cabinet || 'Laboratoire'} : ${m.cameraModele || m.pcModele || 'matériel'}, S/N ${m.cameraSn || m.pcSn || '?'}, ${m.region || 'région inconnue'}`).join('\n')
    + (trouves.length > 5 ? `\n… et ${trouves.length - 5} autres.` : '');
}

export default function Assistant() {
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState('');
  const [messages, setMessages] = useState([{ moi: false, t: 'Bonjour, comment puis-je vous aider ?' }]);

  async function envoyer() {
    const question = texte.trim();
    if (!question) return;
    setTexte('');
    setMessages((m) => [...m, { moi: true, t: question }]);
    const t = await repondre(question).catch(() => 'Impossible de lire les données.');
    setMessages((m) => [...m, { moi: false, t }]);
  }

  return (
    <div className="bot">
      {ouvert && (
        <div className="bot-fenetre">
          <div className="bot-messages">{messages.map((m, i) => <p key={i} className={m.moi ? 'moi' : ''}>{m.t}</p>)}</div>
          <div className="bot-saisie">
            <input value={texte} placeholder="Ta question…" onChange={(e) => setTexte(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && envoyer()} />
            <button type="button" onClick={envoyer}>Envoyer</button>
          </div>
        </div>
      )}
      <button type="button" className="bot-bulle" title="Assistant Smile" aria-label="Assistant Smile" onClick={() => setOuvert(!ouvert)}>{ouvert ? '✕' : '💬'}</button>
    </div>
  );
}
