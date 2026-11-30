// Tests de la logique de calcul : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyserLigne, rapprocher, normaliser } from '../src/lib/analyse.js';
import { versBase, quantiteAchat } from '../src/lib/quantites.js';
import { calculerArticles } from '../src/lib/courses.js';

const catalogue = [
  { id: 'farine', nom: 'farine', alias: [], unite_base: 'g', format_qte: 1000, format_libelle: 'paquet de 1 kg', categorie_id: 'epicerie' },
  { id: 'oignon', nom: 'oignon', alias: ['oignon jaune'], unite_base: 'piece', poids_piece: 100, categorie_id: 'fl' },
  { id: 'huile', nom: 'huile', alias: [], unite_base: 'ml', format_qte: 1000, format_libelle: 'bouteille de 1 L' },
  { id: 'olive', nom: "huile d'olive", alias: [], unite_base: 'ml', format_qte: 1000, format_libelle: 'bouteille de 1 L' },
  { id: 'creme', nom: 'crème liquide', alias: [], unite_base: 'ml', format_qte: 200, format_libelle: 'brique de 20 cl' },
  { id: 'oeuf', nom: 'œuf', alias: ['oeuf'], unite_base: 'piece', format_qte: 6, format_libelle: 'boîte de 6' },
  { id: 'tomate', nom: 'tomate', alias: [], unite_base: 'g', poids_piece: 120 },
  { id: 'ail', nom: 'ail', alias: ["gousse d'ail"], unite_base: 'piece', poids_piece: 5 },
  { id: 'sel', nom: 'sel', alias: [], unite_base: 'g', format_qte: 1000, format_libelle: 'paquet de 1 kg', essentiel: true },
];

test('analyse des lignes', () => {
  assert.deepEqual(analyserLigne('200 g de farine'), { quantite: 200, unite: 'g', nom: 'farine' });
  assert.deepEqual(analyserLigne('2 oignons jaunes'), { quantite: 2, unite: null, nom: 'oignons jaunes' });
  assert.deepEqual(analyserLigne("1 c. à s. d'huile d'olive"), { quantite: 1, unite: 'cs', nom: "huile d'olive" });
  assert.deepEqual(analyserLigne('Crème liquide 20 cl'), { quantite: 20, unite: 'cl', nom: 'Crème liquide' });
  assert.deepEqual(analyserLigne('Farine (150 g)'), { quantite: 150, unite: 'g', nom: 'Farine' });
  assert.deepEqual(analyserLigne('1/2 citron'), { quantite: 0.5, unite: null, nom: 'citron' });
  assert.deepEqual(analyserLigne('1,5 kg de pommes de terre'), { quantite: 1.5, unite: 'kg', nom: 'pommes de terre' });
  assert.deepEqual(analyserLigne('1 pincée de sel'), { quantite: 1, unite: 'pincee', nom: 'sel' });
  assert.deepEqual(analyserLigne('Sel, poivre'), { quantite: null, unite: null, nom: 'Sel, poivre' });
  assert.deepEqual(analyserLigne('Oeufs x3'), { quantite: 3, unite: null, nom: 'Oeufs' });
  assert.deepEqual(analyserLigne('2 gousses d’ail'), { quantite: 2, unite: 'gousse', nom: 'ail' });
  assert.deepEqual(analyserLigne('50 cl de lait'), { quantite: 50, unite: 'cl', nom: 'lait' });
  assert.deepEqual(analyserLigne('1 c. à s. de la sauce soja'), { quantite: 1, unite: 'cs', nom: 'sauce soja' });
  assert.deepEqual(analyserLigne("100 g de l'emmental"), { quantite: 100, unite: 'g', nom: 'emmental' });
  assert.deepEqual(analyserLigne('200 g des lardons'), { quantite: 200, unite: 'g', nom: 'lardons' });
});

test('rapprochement avec le catalogue', () => {
  assert.equal(normaliser('Œufs frais'), 'oeuf frai');
  assert.equal(rapprocher("huile d'olive vierge", catalogue).id, 'olive');
  assert.equal(rapprocher('huile de tournesol', catalogue).id, 'huile');
  assert.equal(rapprocher('Oignons jaunes', catalogue).id, 'oignon');
  assert.equal(rapprocher('3 œufs', catalogue).id, 'oeuf');
  assert.equal(rapprocher('tomates', catalogue).id, 'tomate');
  assert.equal(rapprocher('chocolat', catalogue), null);
});

test('conversions', () => {
  const [farine, oignon, , olive, creme] = catalogue;
  assert.equal(versBase(1.5, 'kg', farine), 1500);
  assert.equal(versBase(2, 'cs', olive), 30);
  assert.equal(versBase(20, 'cl', creme), 200);
  assert.equal(versBase(300, 'g', oignon), 3);
  assert.equal(versBase(1, 'pincee', farine), null);
  assert.equal(quantiteAchat(1200, farine), '2 × paquet de 1 kg');
  assert.equal(quantiteAchat(250, farine), '1 paquet de 1 kg');
  assert.equal(quantiteAchat(2.5, oignon), '3');
  assert.equal(quantiteAchat(443, catalogue[6]), '450 g (≈ 4 pièces)');
});

test('liste de courses de la semaine', () => {
  const ingredients = new Map(catalogue.map((i) => [i.id, i]));
  const recettes = new Map([
    ['quiche', { titre: 'Quiche', portions: 4, ingredients: [
      { ingredient_id: 'farine', quantite: 200, unite: 'g', texte_original: '200 g de farine' },
      { ingredient_id: 'oeuf', quantite: 3, unite: null, texte_original: '3 œufs' },
      { ingredient_id: 'creme', quantite: 20, unite: 'cl', texte_original: '20 cl de crème' },
      { ingredient_id: null, quantite: 1, unite: null, texte_original: '1 bouquet garni' },
    ] }],
    ['crepes', { titre: 'Crêpes', portions: 2, ingredients: [
      { ingredient_id: 'farine', quantite: 125, unite: 'g', texte_original: '125 g de farine' },
      { ingredient_id: 'oeuf', quantite: 2, unite: null, texte_original: '2 œufs' },
      { ingredient_id: 'sel', quantite: 1, unite: 'pincee', texte_original: '1 pincée de sel' },
    ] }],
  ]);
  const repas = [
    { etat: 'recette', recette_id: 'quiche', nb_personnes: 4 },
    { etat: 'recette', recette_id: 'crepes', nb_personnes: 4 },
    { etat: 'restes', recette_id: null, nb_personnes: 4 },
    { etat: 'saute', recette_id: 'quiche', nb_personnes: 4 },
  ];
  const articles = calculerArticles({ repas, recettes, ingredients, essentiels: [catalogue[8]], idAutres: 'autres' });
  const par = Object.fromEntries(articles.map((a) => [a.libelle, a]));
  // farine : 200 + 250 = 450 g -> 1 paquet ; œufs : 3 + 4 = 7 -> 2 boîtes ; crème : 200 ml -> 1 brique
  assert.equal(par.farine.quantite_texte, '1 paquet de 1 kg');
  assert.equal(par.farine.detail, 'Quiche, Crêpes');
  assert.equal(par['œuf'].quantite_texte, '2 × boîte de 6');
  assert.equal(par['crème liquide'].quantite_texte, '1 brique de 20 cl');
  assert.equal(par.sel.quantite_texte, '1 paquet de 1 kg + 2 pincée');
  assert.equal(par.sel.source, 'menu'); // déjà dans une recette : pas de doublon « essentiel »
  const libre = articles.find((a) => a.ingredient_id === null);
  assert.equal(libre.libelle, 'bouquet garni');
  assert.equal(libre.quantite_texte, '1');
  assert.equal(libre.categorie_id, 'autres');
  assert.equal(articles.length, 5);

  // Deux fois la même ligne non reconnue : une seule ligne, quantités additionnées
  const doublon = calculerArticles({ repas: [repas[0], repas[0]], recettes, ingredients, idAutres: 'autres' });
  const garni = doublon.filter((a) => a.ingredient_id === null);
  assert.equal(garni.length, 1);
  assert.equal(garni[0].quantite_texte, '2');
});

test('semaine affichée par défaut', async () => {
  const { semaineParDefaut, iso } = await import('../src/lib/dates.js');
  assert.equal(iso(semaineParDefaut(new Date(2026, 10, 27))), '2026-11-23'); // vendredi -> semaine en cours
  assert.equal(iso(semaineParDefaut(new Date(2026, 10, 28))), '2026-11-30'); // samedi -> semaine prochaine
  assert.equal(iso(semaineParDefaut(new Date(2026, 10, 29))), '2026-11-30'); // dimanche -> semaine prochaine
});

test('lien collé depuis Jow', async () => {
  const { extraireUrl } = await import('../src/lib/analyse.js');
  assert.equal(extraireUrl('Découvre cette recette sur Jow : https://jow.fr/recipes/gratin-abc123 Bon appétit'), 'https://jow.fr/recipes/gratin-abc123');
  assert.equal(extraireUrl('https://www.marmiton.org/recettes/quiche.aspx'), 'https://www.marmiton.org/recettes/quiche.aspx');
  assert.equal(extraireUrl('pas de lien'), null);
});

test('fiche produit depuis une page d\'enseigne', async () => {
  const { ficheProduit, lireTaille } = await import('../src/lib/produits.js');
  const cats = ['Fruits & légumes', 'Crèmerie & fromages', 'Épicerie salée', 'Épicerie sucrée', 'Boissons', 'Autres'].map((nom, i) => ({ id: `c${i}`, nom }));
  assert.deepEqual(lireTaille('Farine de blé T45 1kg'), { qte: 1000, base: 'g', libelle: '1 kg' });
  assert.deepEqual(lireTaille('Crème entière 30% 20 cl'), { qte: 200, base: 'ml', libelle: '20 cl' });
  assert.deepEqual(lireTaille('Yaourt nature 4x125g'), { qte: 500, base: 'g', libelle: 'lot de 4 × 125 g' });
  assert.deepEqual(lireTaille('Oeufs frais x6'), { qte: 6, base: 'piece', libelle: 'lot de 6' });
  const f = ficheProduit({ nom: 'Farine de blé T45 Francine 1kg | Carrefour', marque: 'Francine', fil_ariane: 'Accueil > Épicerie salée > Farines' }, cats);
  assert.equal(f.nom, 'farine de blé t45');
  assert.equal(f.format_qte, 1000);
  assert.equal(f.categorie_id, 'c2');
  assert.equal(ficheProduit({ nom: 'Lait demi-écrémé 1L' }, cats).categorie_id, 'c1');
  assert.equal(ficheProduit({ nom: 'Lait demi-écrémé 1L' }, cats).format_libelle, '1 L');
});

test('saisonnalité', async () => {
  const { estDeSaison, horsSaison, libelleSaison } = await import('../src/lib/saisons.js');
  const tomate = { id: 't', nom: 'tomate', saison: [6, 7, 8, 9, 10] };
  const poireau = { id: 'p', nom: 'poireau', saison: [9, 10, 11, 12, 1, 2, 3, 4] };
  const farine = { id: 'f', nom: 'farine', saison: null };
  const parId = new Map([tomate, poireau, farine].map((p) => [p.id, p]));
  assert.equal(estDeSaison(tomate, 12), false);
  assert.equal(estDeSaison(farine, 12), true);
  assert.deepEqual(horsSaison(['t', 'p', 'f', 't'], parId, 12), ['tomate']);
  assert.deepEqual(horsSaison(['t', 'p'], parId, 9), []);
  assert.equal(libelleSaison(tomate.saison), 'juin à oct.');
  assert.equal(libelleSaison(poireau.saison), 'sept. à avr.');
  assert.equal(libelleSaison([3, 5]), 'mars, mai');
  assert.equal(libelleSaison(null), "toute l'année");
});

test('formes conservées', async () => {
  const { estFormeConservee, produitsSaisonniersDe } = await import('../src/lib/saisons.js');
  for (const t of ['400 g de chair de tomate', '1 boîte de tomates pelées', '200 g de petits pois surgelés', '50 g de tomates séchées', '1 c. à s. de concentré de tomate', '20 cl de coulis de tomate', '300 g de pulpe de tomates']) {
    assert.equal(estFormeConservee(t), true, t);
  }
  for (const t of ['4 tomates', '2 courgettes', '1 poireau', '500 g de tomates cerises', 'sel']) {
    assert.equal(estFormeConservee(t), false, t);
  }
  assert.deepEqual(produitsSaisonniersDe([
    { ingredient_id: 'tomate', texte_original: '400 g de chair de tomate' },
    { ingredient_id: 'courgette', texte_original: '2 courgettes' },
    { ingredient_id: null, texte_original: 'basilic' },
  ]), ['courgette']);
});

test('recettes qui se cuisinent en entier', async () => {
  const { estIndivisibleParDefaut, facteurRecette, calculerArticles } = await import('../src/lib/courses.js');
  assert.equal(estIndivisibleParDefaut('Quiche lorraine'), true);
  assert.equal(estIndivisibleParDefaut('Gâteau au chocolat'), true);
  assert.equal(estIndivisibleParDefaut('Tarte aux pommes'), true);
  assert.equal(estIndivisibleParDefaut('Salade de tomates'), false);
  assert.equal(estIndivisibleParDefaut('Tartiflette'), false);
  const quiche = { portions: 6, indivisible: true };
  assert.equal(facteurRecette(3, quiche), 1); // une quiche entière, pas une demie
  assert.equal(facteurRecette(6, quiche), 1);
  assert.equal(facteurRecette(8, quiche), 2);
  assert.equal(facteurRecette(3, { portions: 6 }), 0.5);

  const ingredients = new Map([['oeuf', { id: 'oeuf', nom: 'œuf', unite_base: 'piece' }], ['pate', { id: 'pate', nom: 'pâte brisée', unite_base: 'piece', format_qte: 1, format_libelle: 'rouleau' }]]);
  const recettes = new Map([['q', { titre: 'Quiche', portions: 6, indivisible: true, ingredients: [
    { ingredient_id: 'oeuf', quantite: 3, unite: null, texte_original: '3 œufs' },
    { ingredient_id: 'pate', quantite: 1, unite: null, texte_original: '1 pâte brisée' },
  ] }]]);
  const articles = calculerArticles({ repas: [{ etat: 'recette', recette_id: 'q', nb_personnes: 2 }], recettes, ingredients });
  assert.equal(articles.find((a) => a.libelle === 'œuf').quantite_texte, '3');
  assert.equal(articles.find((a) => a.libelle === 'pâte brisée').quantite_texte, '1 rouleau');
});

test('quantités modifiables', async () => {
  const { achat, pasAchat, texteAchat } = await import('../src/lib/quantites.js');
  const farine = { unite_base: 'g', format_qte: 1000, format_libelle: 'paquet de 1 kg' };
  const tomate = { unite_base: 'g', poids_piece: 120 };
  const a = achat(1200, farine);
  assert.deepEqual(a, { nb: 2, unite: 'paquet de 1 kg', mode: 'format' });
  assert.equal(texteAchat({ ...a, nb: 3 }), '3 × paquet de 1 kg');
  assert.equal(pasAchat(a), 1);
  const t = achat(443, tomate);
  assert.equal(t.nb, 450);
  assert.equal(pasAchat(t), 50);
  assert.equal(texteAchat({ ...t, nb: 500 }, tomate), '500 g (≈ 5 pièces)');
  assert.equal(pasAchat({ nb: 1200, mode: 'vrac', unite: 'g' }), 100);
  assert.equal(texteAchat({ nb: 2, unite: '', mode: 'piece', complement: '1 pincée' }), '2 + 1 pincée');
});

test('catégories automatiques', async () => {
  const { categoriesAuto } = await import('../src/lib/categories.js');
  const l = (...t) => t.map((texte_original) => ({ texte_original }));
  assert.deepEqual(categoriesAuto({ titre: 'Quiche lorraine', temps_total: 60 }, l('200 g de lardons', '3 œufs', '20 cl de crème')), ['quiche_tarte', 'viande']);
  assert.deepEqual(categoriesAuto({ titre: 'Velouté de potimarron', temps_total: 30 }, l('1 potimarron', '1 oignon', '40 cl de lait de coco')), ['vegetarien', 'vegan', 'rapide', 'soupe']);
  assert.deepEqual(categoriesAuto({ titre: 'Tarte aux pommes' }, l('4 pommes', '1 pâte brisée', '50 g de beurre')), ['vegetarien', 'quiche_tarte', 'dessert']);
  assert.deepEqual(categoriesAuto({ titre: 'Saumon et riz' }, l('2 pavés de saumon', '200 g de riz'), new Map(), 420), ['leger', 'pates_riz', 'poisson']);
  assert.deepEqual(categoriesAuto({ titre: 'Houmous maison' }, l('1 boîte de pois chiches', '2 c. à s. de tahini', '1 citron')), ['vegetarien', 'vegan', 'tapas']);
  assert.deepEqual(categoriesAuto({ titre: 'Curry de légumes' }, l('2 courgettes', '20 cl de crème de soja')), ['vegetarien', 'vegan', 'mijote']);
  assert.deepEqual(categoriesAuto({ titre: 'Crêpes' }, l('250 g de farine', '4 œufs', '50 cl de lait')), ['vegetarien', 'gouter']);
  assert.deepEqual(categoriesAuto({ titre: 'Gratin dauphinois' }, l('1 kg de pommes de terre', '50 cl de crème')), ['vegetarien', 'gratin']);
});

test('macronutriments', async () => {
  const { macrosRecette, calculFiable } = await import('../src/lib/nutrition.js');
  const p = new Map([
    ['pates', { id: 'pates', unite_base: 'g', kcal_100: 355, proteines_100: 12, glucides_100: 71, lipides_100: 1.5 }],
    ['oeuf', { id: 'oeuf', unite_base: 'piece', poids_piece: 60, kcal_100: 140, proteines_100: 12.5, glucides_100: 0.7, lipides_100: 10 }],
    ['huile', { id: 'huile', unite_base: 'ml', kcal_100: 830, proteines_100: 0, glucides_100: 0, lipides_100: 92 }],
  ]);
  const m = macrosRecette([
    { ingredient_id: 'pates', quantite: 400, unite: 'g', texte_original: '400 g de pâtes' },
    { ingredient_id: 'oeuf', quantite: 4, unite: null, texte_original: '4 œufs' },
    { ingredient_id: 'huile', quantite: 2, unite: 'cs', texte_original: "2 c. à s. d'huile" },
    { ingredient_id: null, quantite: 1, unite: 'pincee', texte_original: '1 pincée de sel' },
    { ingredient_id: null, quantite: 1, unite: null, texte_original: '1 bouquet garni' },
  ], p, 4);
  // pâtes 1420 kcal + œufs 336 + huile 249 = 2005 kcal pour 4
  assert.equal(m.parPortion.kcal, 501);
  assert.equal(m.parPortion.proteines, 20); // (48 + 30) / 4 = 19,5
  assert.equal(m.prisEnCompte, 3);
  assert.deepEqual(m.manquants, ['1 bouquet garni']);
  assert.equal(calculFiable(m), true);
});

test('libellé des semaines d\'une liste', async () => {
  const { libelleSemaines } = await import('../src/lib/dates.js');
  assert.equal(libelleSemaines(['2026-12-07']), 'du 7 déc. au 13 déc.');
  assert.equal(libelleSemaines(['2026-12-14', '2026-12-07']), 'du 7 déc. au 20 déc.');
  assert.equal(libelleSemaines(['2026-11-30', '2026-12-14']), 'semaines du 30 nov. et du 14 déc.');
  assert.equal(libelleSemaines(['2026-11-30', '2026-12-14', '2026-12-28']), 'semaines du 30 nov., du 14 déc. et du 28 déc.');
});
