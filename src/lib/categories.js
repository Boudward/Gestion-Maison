// Catégories de recettes, déduites automatiquement du titre, des ingrédients, du temps et des calories.
import { normaliser } from './analyse.js';

export const CATEGORIES = [
  { id: 'vegetarien', libelle: 'Végétarien', icone: '🥕' },
  { id: 'vegan', libelle: 'Végan', icone: '🌱' },
  { id: 'leger', libelle: 'Léger', icone: '🪶' },
  { id: 'rapide', libelle: 'Rapide', icone: '⏱️' },
  { id: 'soupe', libelle: 'Soupe', icone: '🍲' },
  { id: 'salade', libelle: 'Salade', icone: '🥗' },
  { id: 'quiche_tarte', libelle: 'Quiche / tarte', icone: '🥧' },
  { id: 'tapas', libelle: 'Tapas / apéro', icone: '🫒' },
  { id: 'pates_riz', libelle: 'Pâtes / riz', icone: '🍝' },
  { id: 'mijote', libelle: 'Plat mijoté', icone: '🫕' },
  { id: 'gratin', libelle: 'Gratin / four', icone: '🧀' },
  { id: 'viande', libelle: 'Viande', icone: '🍗' },
  { id: 'poisson', libelle: 'Poisson', icone: '🐟' },
  { id: 'dessert', libelle: 'Dessert', icone: '🍰' },
  { id: 'gouter', libelle: 'Petit-déj / goûter', icone: '🥞' },
];

export const categorie = (id) => CATEGORIES.find((c) => c.id === id);

const mots = (liste) => new RegExp(`(^| )(${liste.map((m) => normaliser(m)).join('|')})( |$)`);

const TITRES = {
  soupe: mots(['soupe', 'veloute', 'potage', 'gaspacho', 'minestrone', 'bouillon', 'creme de legume', 'bisque', 'pho', 'ramen']),
  salade: mots(['salade', 'taboule', 'poke', 'coleslaw', 'buddha bowl']),
  quiche_tarte: mots(['quiche', 'tarte', 'tartelette', 'tourte', 'pissaladiere', 'tatin', 'flammekueche', 'feuillete']),
  tapas: mots(['tapas', 'apero', 'aperitif', 'toast', 'tartinade', 'houmous', 'hummus', 'verrine', 'bouchee', 'amuse bouche',
    'dip', 'guacamole', 'tzatziki', 'caviar d aubergine', 'rillette', 'gougere', 'cake sale', 'brochette', 'bruschetta', 'croquette', 'nem', 'samoussa', 'accra']),
  pates_riz: mots(['pate', 'spaghetti', 'tagliatelle', 'penne', 'fusilli', 'linguine', 'lasagne', 'risotto', 'riz', 'nouille', 'gnocchi',
    'coquillette', 'ravioli', 'carbonara', 'bolognaise', 'paella', 'pad thai', 'macaroni', 'orzo']),
  mijote: mots(['mijote', 'bourguignon', 'blanquette', 'ragout', 'daube', 'tajine', 'tagine', 'curry', 'pot au feu', 'chili', 'navarin',
    'cassoulet', 'carbonade', 'osso buco', 'mafe', 'dahl', 'dal', 'goulash', 'colombo', 'couscous', 'potee', 'choucroute', 'civet']),
  gratin: mots(['gratin', 'parmentier', 'lasagne', 'moussaka', 'tian', 'au four', 'gratine', 'clafoutis sale', 'flan de legume', 'tartiflette', 'croziflette']),
  dessert: mots(['gateau', 'mousse', 'creme brulee', 'creme dessert', 'cookie', 'crumble', 'clafoutis', 'flan', 'tiramisu', 'glace', 'sorbet',
    'compote', 'panna cotta', 'brownie', 'fondant', 'moelleux', 'cheesecake', 'charlotte', 'riz au lait', 'ile flottante', 'profiterole',
    'eclair', 'macaron', 'financier', 'madeleine', 'tarte aux', 'tarte au', 'tatin', 'meringue', 'pavlova', 'buche', 'entremet', 'banana bread']),
  gouter: mots(['crepe', 'gaufre', 'pancake', 'porridge', 'granola', 'muffin', 'brioche', 'smoothie', 'cookie', 'pain perdu', 'overnight', 'banana bread', 'cake']),
};

// Ingrédients d'origine animale
const VIANDE = mots(['poulet', 'boeuf', 'porc', 'veau', 'agneau', 'canard', 'dinde', 'lapin', 'jambon', 'lardon', 'bacon', 'saucisse', 'saucisson',
  'merguez', 'chorizo', 'steak', 'viande', 'hache', 'magret', 'gesier', 'foie', 'rillette', 'knacki', 'chair a saucisse', 'pancetta',
  'coppa', 'speck', 'volaille', 'escalope', 'cote de porc', 'roti', 'gigot', 'entrecote', 'bavette', 'paleron', 'confit', 'filet mignon',
  'poitrine', 'echine', 'travers', 'andouillette', 'boudin', 'fond de veau', 'fond de volaille', 'gelatine', 'bouillon de volaille']);
const POISSON = mots(['poisson', 'saumon', 'thon', 'cabillaud', 'colin', 'lieu', 'merlu', 'dorade', 'daurade', 'bar', 'truite', 'sardine',
  'maquereau', 'crevette', 'moule', 'saint jacque', 'calamar', 'encornet', 'seiche', 'anchoi', 'haddock', 'sole', 'gambas', 'crabe',
  'homard', 'langoustine', 'surimi', 'fumet', 'nuoc mam', 'sauce poisson', 'poulpe', 'huitre']);
const LAITIER_OEUF = mots(['lait', 'beurre', 'creme', 'fromage', 'yaourt', 'oeuf', 'miel', 'parmesan', 'mozzarella', 'feta', 'chevre',
  'emmental', 'gruyere', 'comte', 'cheddar', 'mascarpone', 'ricotta', 'reblochon', 'camembert', 'brie', 'roquefort', 'burrata', 'raclette',
  'petit suisse', 'faisselle', 'ghee', 'chantilly', 'lait concentre', 'pate a tartiner', 'chocolat au lait', 'brioche', 'meringue']);
// « lait de coco », « crème de soja », « beurre de cacahuète »… ne sont pas d'origine animale
const VEGETAUX = /(lait|creme|beurre|yaourt|fromage) (de |d )?(coco|soja|amande|avoine|riz|cacahuete|cajou|noisette|sesame|vegetal)/g;

/**
 * @param recette { titre, temps_total, mots_cles? }
 * @param lignes  lignes d'ingrédients (texte_original, ingredient_id)
 * @param produitsParId Map des produits (pour leur nom)
 * @param kcalPortion calories par portion si le calcul est fiable, sinon null
 */
export function categoriesAuto(recette, lignes, produitsParId = new Map(), kcalPortion = null) {
  const titre = ` ${normaliser(`${recette.titre ?? ''} ${recette.mots_cles ?? ''}`)} `;
  const cats = new Set();
  for (const [id, motif] of Object.entries(TITRES)) if (motif.test(titre)) cats.add(id);
  // Une tarte sucrée est un dessert ; une quiche ou une tourte est salée
  if (cats.has('quiche_tarte') && /( quiche | tourte | pissaladiere | flammekueche )/.test(titre)) cats.delete('dessert');

  const textes = lignes.map((l) => {
    const p = l.ingredient_id ? produitsParId.get(l.ingredient_id)?.nom : '';
    return ` ${normaliser(`${l.texte_original ?? ''} ${p ?? ''}`).replace(VEGETAUX, ' ')} `;
  });
  const avecViande = textes.some((t) => VIANDE.test(t)) || VIANDE.test(titre);
  const avecPoisson = textes.some((t) => POISSON.test(t)) || POISSON.test(titre);
  if (avecViande) cats.add('viande');
  if (avecPoisson) cats.add('poisson');
  if (lignes.length > 0 && !avecViande && !avecPoisson) {
    cats.add('vegetarien');
    if (!textes.some((t) => LAITIER_OEUF.test(t))) cats.add('vegan');
  }
  if (recette.temps_total && recette.temps_total <= 30) cats.add('rapide');
  if (kcalPortion != null && kcalPortion > 0 && kcalPortion <= 450 && !cats.has('dessert')) cats.add('leger');
  return CATEGORIES.map((c) => c.id).filter((id) => cats.has(id));
}
