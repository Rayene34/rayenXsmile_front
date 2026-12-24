import './Menu.css';

const GROUPES = [
  ['Pilotage', ['Tableau de bord', 'Analytics', 'Suivi CA']],
  ['Matériel', [
    ['Parc', ['Caméras déployées', 'Matériel hors service', 'Historique']],
    ['Stocks', ['Stock caméras', 'Stock PC et iPad', 'Stock accessoires', 'Stock consommables', 'Pieces de rechange']],
  ]],
  ['Praticiens', ["Liste d'attente praticiens", 'Affectations', 'Restitutions']],
  ['Maintenance', ['SAV', 'Contrôle du parc', 'Controle technique PC']],
  ['Administratif', ['Contrats', 'Leasing', 'GED']],
  ['Paramètres', ['Référentiels', 'Annuaires', 'Comptes']],
];

const norme = (s) => s.replaceAll('’', "'");
const noms = (entrees) => entrees.flatMap((e) => (Array.isArray(e) ? noms(e[1]) : [e]));

export default function Menu({ items, actif, onChoisir, libelle = (t) => t.label }) {
  const trouver = (nom) => items.find((t) => norme(t.label) === nom);
  const classes = noms(GROUPES);
  const autres = items.filter((t) => !classes.includes(norme(t.label)));

  const bouton = (t) => t && (
    <button key={t.id} type="button" className={t.id === actif ? 'actif' : ''} onClick={() => onChoisir(t.id)}>
      {libelle(t)}
    </button>
  );
  const groupe = ([titre, entrees]) => (
    <details key={titre} open={noms(entrees).some((n) => trouver(n)?.id === actif) || undefined}>
      <summary>{titre}</summary>
      {entrees.map((e) => (Array.isArray(e) ? groupe(e) : bouton(trouver(e))))}
    </details>
  );

  return (
    <nav className="menu-lateral">
      <div className="marque">
        <div className="marque-cadre"><img className="logo" src="/logo-smile.png" alt="Smile" /><span className="marque-nom">Parc Smile</span><small>{"6 rue Barbès, 92300 Levallois-Perret"}</small></div>
      </div>
      {GROUPES.map(groupe)}
      {autres.map(bouton)}
    </nav>
  );
}
