# Historique des versions

Règles de numérotation (X.Y.Z) :

- **Z** (1.0.**1**) : corrections et petites améliorations.
- **Y** (1.**1**.0) : modifications importantes.
- **X** (**2**.0.0) : modifications majeures, par exemple l'ajout de la gestion de stock.

Chaque version reçoit ici une synthèse de ce qui a été fait. Le numéro de version est aussi dans `package.json` et s'affiche dans Réglages.

## 1.14.0 — 2026-12-02
- Style graphique au choix : bouton 🎨 à côté du titre (Menu, Recettes, Courses, Réglages). Six styles : Nature (par défaut), Océan, Terracotta, Lavande, Carnet (police à empattements, coins droits) et Nuit (thème sombre).
- Le choix est gardé sur chaque appareil, chacun peut avoir le sien. Il s'applique dès l'ouverture, ainsi qu'à la barre du téléphone.
- Couleurs de l'appli regroupées en variables, pour que tous les écrans suivent le style. La liste A4 imprimée reste en noir et blanc.

## 1.13.1 — 2026-11-30
- Recadrage de la photo : barre compacte sur une seule ligne (zoom, Entière, ↺ recentrer, OK, ✕). L'aide « Glisse la photo pour la cadrer » s'affiche sur la photo.

## 1.13.0 — 2026-11-30
- Photo d'une recette : recadrage. Nouveau bouton discret à côté de ⟳ : on fait glisser la photo pour choisir la partie visible, curseur de zoom (100 à 250 %), option « Photo entière » (rien n'est coupé), « Recentrer ».
- Le cadrage s'applique aussi aux vignettes (liste des recettes, choix d'une recette dans le menu). Remplacer ou retirer la photo remet le cadrage au centre.
- SQL : colonne `recettes.cadrage` (migration `20261130500000_v1_13_0_cadrage_photo.sql`).

## 1.12.5 — 2026-11-30
- Photo d'une recette : bouton de remplacement discret (flèche ⟳ blanche, sans couleur bleue ni cercle).

## [1.12.4] – 2026-11-30

- Page d'une recette : bouton 🔄 en haut à droite de la photo pour la remplacer. On colle le lien d'une nouvelle image : l'appli vérifie que le lien mène bien à une image avant de l'enregistrer. On peut aussi retirer la photo, ou en ajouter une à une recette qui n'en a pas.

## [1.12.3] – 2026-11-30

- Recettes : le filtre par catégorie s'affiche sur plusieurs lignes, sans barre de défilement latérale.

## [1.12.2] – 2026-11-30

- Menu de la semaine : briques de recettes plus larges, grâce à des marges intérieures réduites dans les jours et les repas, et un menu plus large sur ordinateur.
- Fenêtre d'un repas :
  - les croix qui retirent une recette sont **rouges**, pour ne pas les confondre avec la croix de fermeture ;
  - sur grand écran, la fenêtre est plus large, les recettes sont affichées sur 2 colonnes avec des commandes compactes, et le choix d'une recette se fait aussi sur 2 colonnes.

## [1.12.1] – 2026-11-30

- Fenêtre d'un repas :
  - la section « Une recette Jow… » est repliée : seul son titre est visible, un toucher la déroule ;
  - « Pas à la maison » et « Absents » sont regroupés en un seul bouton « 🚪 Absent / livraison » ;
  - le bouton « Vider » est supprimé, remplacé par un large bouton **OK** qui ferme la fenêtre.
- Un repas « Absent / livraison » se change en recettes avec « 🍽️ Recettes ».

## [1.12.0] – 2026-11-30

- **Essentiels « chaque semaine » ou « à vérifier »**. Un essentiel à vérifier (sel, épices, huile…) est proposé à chaque liste mais décoché : on le coche seulement s'il manque. Les essentiels de chaque semaine restent cochés d'office.
  - Préparation de la liste : deux groupes, « Essentiels de la semaine » (cochés) et « À vérifier » (décochés).
  - Catalogue : l'étoile passe de ☆ (pas un essentiel) à ★ orange (chaque semaine), puis à ★ bleue (à vérifier). La fiche produit propose les trois choix.
- **Base de données : exécuter `20261130400000_v1_12_0_essentiels_a_verifier.sql` dans Supabase.** Le sel et le poivre passent en « à vérifier », les autres essentiels restent « chaque semaine ».

## [1.11.0] – 2026-11-30

- **Courses : choix des semaines par boutons**. La question « Pour combien de semaines ? » est remplacée par 4 boutons : « Cette semaine », « Semaine prochaine », « Semaine du … », « Semaine du … ». Un bouton touché se colore (✓) et sa semaine est comptée dans les courses. Les semaines peuvent être non consécutives (cette semaine et celle du 14 déc., par exemple).
- Par défaut, seule la semaine prochaine est activée. Pour mettre à jour une liste existante, ses semaines sont reprises.
- La liste indique ses semaines (« semaines du 30 nov. et du 14 déc. »). L'impression affiche le menu de chacune.
- Pendant la préparation, la rangée de semaines du haut de l'écran est masquée pour éviter le doublon.
- **Base de données : exécuter `20261130300000_v1_11_0_semaines_courses.sql` dans Supabase.**

## [1.10.1] – 2026-11-30

- Menu : sur chaque brique, une **petite silhouette par personne à table** remplace la mention du rôle (« PLAT ») et le « 2 p. ». Le rôle reste indiqué par la couleur, et la légende garde les noms. Au-delà de 8 personnes : une silhouette suivie du nombre. « 🍳6 » signale un plat cuisiné pour plus de personnes qu'à table.
- La croix de suppression est placée en haut à droite de chaque brique.

## [1.10.0] – 2026-11-30

- **Restes : « à table » et « cuisiné pour »**. Chaque recette d'un repas a deux nombres : les personnes à table et les portions cuisinées. Exemple : gratin à table pour 2, cuisiné pour 6, soit 4 portions de restes.
  - Dans le repas : « ♻️ Cuisiner plus pour avoir des restes », puis le compteur « Cuisiné pour ». L'appli indique les portions de restes, celles déjà placées et celles à placer.
  - **Restes à placer** : au-dessus de la semaine, une brique par plat qui a des portions en trop. Il suffit de la faire glisser sur un repas libre. Le repas devient « Restes » avec le nombre de portions voulu (par défaut le nombre de personnes à table), et le compteur diminue.
  - Si les restes prévus dépassent ce qui est cuisiné (choix « ♻️ Restes » dans un repas), les portions cuisinées augmentent automatiquement.
  - La liste de courses achète pour les portions cuisinées.
  - Les briques du menu affichent « 2 p. · 🍳6 » quand un plat est cuisiné pour plus de personnes qu'à table.
- Correction : le mois s'affichait avec une majuscule (« 30 Nov. »).
- **Base de données : exécuter `20261130200000_v1_10_0_restes.sql` dans Supabase.** Les restes déjà planifiés sont convertis : le repas d'origine retrouve son nombre de personnes à table et garde ses portions cuisinées.

## [1.9.1] – 2026-11-30

- **Choix d'un produit plus rapide**, sur la page « Produits à relier » et sur la page d'une recette. La liste déroulante est remplacée par un panneau :
  - suggestions d'après le nom de l'ingrédient (« lait demi-écrémé » → lait) ;
  - champ de recherche dans tout le catalogue ;
  - 1. choix du rayon, avec le rayon le plus probable présélectionné ;
  - 2. produits du rayon en grille de boutons sur plusieurs colonnes, un toucher pour relier ;
  - « Créer le produit » et « Pas dans les courses » en bas du panneau.
- Titres des panneaux : seule la première lettre est en majuscule.

## [1.9.0] – 2026-11-30

- **Catégories de recettes** : végétarien, végan, léger, rapide, soupe, salade, quiche/tarte, tapas/apéro, pâtes/riz, plat mijoté, gratin/four, viande, poisson, dessert, petit-déj/goûter.
  - Appliquées automatiquement à l'import. Elles sont déduites du titre, des mots-clés du site, des ingrédients (viande, poisson, produits laitiers, œufs), du temps (« rapide » : 30 min ou moins) et des calories (« léger » : 450 kcal ou moins par portion).
  - **Rétroactif** : les recettes déjà enregistrées sont classées automatiquement à la première ouverture de l'écran Recettes.
  - Modifiables sur chaque recette (boutons à cocher, « Recalculer automatiquement »).
  - Filtre par catégorie dans Recettes, icônes sur les cartes, recherche par catégorie dans Recettes et dans le choix d'une recette pour un repas.
- **Valeurs nutritionnelles par portion** sur chaque recette : calories, protéines, glucides, lipides, et la répartition des calories. Le calcul est indicatif : il indique combien d'ingrédients sont pris en compte et lesquels manquent.
- Catalogue : valeurs nutritionnelles moyennes (pour 100 g ou 100 ml) pour 287 produits alimentaires, modifiables dans la fiche produit. Poids à la pièce ajoutés pour 46 produits comptés à la pièce (pâte brisée, tranche de jambon, tortilla…). Le pain de mie se compte à la tranche (paquet de 20).
- Fonction d'import 1.9.0 : transmet la catégorie et les mots-clés indiqués par le site de recettes. **À redéployer dans Supabase.**
- **Base de données : exécuter `20261130100000_v1_9_0_categories_nutrition.sql` dans Supabase.**

## [1.8.1] – 2026-11-30

- Le **catalogue de produits** se trouve désormais tout en bas de l'écran Recettes (il était dans Réglages).
- Alignement à gauche du texte des produits sur deux lignes.

## [1.8.0] – 2026-11-30

- **Catalogue complété : 214 produits de plus** (environ 300 au total), chacun avec son rayon, son conditionnement habituel, ses autres noms et, pour les fruits et légumes, sa saison :
  - légumes : topinambour, panais, courges (butternut, potimarron, potiron), haricots verts, maïs doux, betterave, céleri, choux, navet, fenouil, asperge, endive, herbes fraîches… ;
  - fruits : poire, orange, clémentine, kiwi, fruits rouges, fruits d'été, châtaigne… ;
  - fruits secs : noix, noisettes, amandes, poudre d'amande, pignons, raisins secs… ;
  - crèmerie : cheddar, comté, mascarpone, ricotta, fromage frais, reblochon, boissons végétales, tofu… ;
  - viandes et poissons : dinde, canard, saucisses, veau, agneau, colin, moules, saint-jacques… ;
  - épicerie : maïs et haricots en conserve, thon, quinoa, boulgour, pesto, confitures, pâte à tartiner, cacao, céréales, tortillas, nouilles, épices… ;
  - surgelés, boissons et droguerie.
- Les produits déjà présents dans le catalogue (même nom) ne sont pas modifiés.
- **Base de données : exécuter `20261130000000_v1_8_0_catalogue_complet.sql` dans Supabase.** Ensuite, la page « Produits à relier » permet de relier en quelques gestes les ingrédients des recettes déjà importées.

## [1.7.1] – 2026-11-29

- **Liste de courses A4 plus lisible** :
  - texte plus grand (12 pt) et noms des produits en gras ;
  - pointillés qui relient chaque produit à sa quantité ;
  - bandeaux de rayon contrastés avec le nombre d'articles ;
  - cases à cocher plus grandes, lignes séparées.
- En-tête avec le magasin, la période et le nombre d'articles. Rubrique « À ajouter » avec 5 lignes vides pour les ajouts à la main.
- Menu de la semaine en bas de page plus aéré.
- Option « Afficher les recettes concernées » sous chaque produit.

## [1.7.0] – 2026-11-29

- **Courses : boutons ＋ et −** sur chaque article. Le pas suit le produit : un conditionnement (paquet, brique, botte…), une pièce, ou 50 g / 50 ml en vrac (100 au-delà du kilo). Une quantité modifiée porte un ✎ et reste telle quelle quand la liste est mise à jour depuis le menu. L'impression et la copie pour le drive reprennent les quantités modifiées.
- **Liste sur plusieurs semaines** : à la préparation, choix de 1 à 4 semaines. La liste additionne les menus de toute la période. Les semaines suivantes renvoient vers cette liste. L'impression affiche le menu de chaque semaine.
- **Nouvelle page « Produits à relier »** (Réglages, et bandeau dans Recettes) : les ingrédients de recettes reliés à aucun produit, regroupés par nom (« 50 cl de lait » et « 1 l de lait » forment le groupe « lait »). Pour chaque groupe : relier à un produit existant, créer le produit, ou « Pas dans les courses » (sel, eau…). Le nom est ajouté aux noms du produit : les recettes importées ensuite sont reliées d'office.
- Page d'une recette : nouveau choix « 🚫 Pas dans les courses » pour une ligne.
- **Base de données : exécuter `20261129400000_v1_7_0_courses_quantites.sql` dans Supabase.** Les listes déjà créées passent aux boutons ＋/− après « Mettre à jour depuis le menu ».

## [1.6.0] – 2026-11-29

- **Menu en briques** : chaque recette d'un repas est une brique distincte, avec une couleur par rôle (bleu entrée, vert plat, ocre enfants, rose dessert), son nombre de personnes et sa croix. Une légende rappelle les couleurs.
  - Chaque brique se fait glisser seule vers n'importe quel autre repas, où elle s'ajoute aux recettes déjà prévues. Un repas peut recevoir autant de briques que voulu.
  - Glisser le fond de la case déplace toujours le repas entier.
  - Ordinateur : 7 colonnes égales et plus larges.
- **Recettes qui se cuisinent en entier** (quiche, tarte, gâteau, lasagnes…) : option sur la page de la recette, cochée d'office selon le titre. La liste de courses compte toujours une recette complète : une quiche pour 6 prévue pour 3 compte une quiche entière, 8 personnes en comptent deux. Le repas l'indique sous le nombre de personnes.
- Liste de courses : deux lignes identiques non reliées au catalogue sont additionnées au lieu d'apparaître deux fois.
- **Base de données : exécuter `20261129300000_v1_6_0_recettes_entieres.sql` dans Supabase** (les recettes déjà enregistrées sont repérées d'après leur titre).

## [1.5.0] – 2026-11-29

- **Recette : produits hors saison en surbrillance** (fond orangé, avec leur période de saison). Les formes en conserve, surgelées ou séchées (chair, pulpe, coulis ou concentré de tomate, tomates pelées, petits pois surgelés…) ne sont jamais signalées. Elles ne rendent plus une recette « hors saison » dans le menu ni dans le filtre « De saison ».
- « Chair de tomate », « pulpe de tomate », « tomates en conserve »… sont rattachées au produit en conserve (rayon épicerie) et non à la tomate fraîche.
- **Menu : déplacer un repas** par cliquer-glisser vers un autre moment de la semaine (au doigt : appui long puis glisser). Vers une case libre, le repas est déplacé ; vers une case occupée, les deux repas sont échangés. Les recettes, nombres de personnes et restes suivent.
- **Menu : petite croix ✕ sur chaque recette** (et sur les restes) pour la retirer sans ouvrir le repas.
- **Base de données : exécuter `20261129200000_v1_5_0_conserves.sql` dans Supabase.**

## [1.4.0] – 2026-11-29

- **Plusieurs recettes par repas** : chaque recette a un rôle (entrée, plat, enfants, dessert) et son propre nombre de personnes. Exemple : quiche pour 4, pâtes pour les 2 enfants, crêpes en dessert.
  - Dans le créneau : « ＋ Ajouter une recette », choix du rôle, puis recette de la bibliothèque ou lien Jow. Le rôle et le nombre de personnes restent modifiables, la croix retire une recette.
  - Le menu affiche toutes les recettes du repas, avec leur rôle.
  - La liste de courses additionne les ingrédients de toutes les recettes, chacune pour son nombre de personnes.
  - Les restes portent sur une recette précise d'un repas précédent, qui est cuisinée pour plus de personnes.
  - « Marquer cuisiné » compte une réalisation pour chaque recette du repas, et chacune peut être notée.
  - L'impression A4 affiche toutes les recettes du repas.
- Correction : « 50 cl de lait » était lu « it » (l'article « de la » mangeait le début de « lait »). Les recettes déjà importées avec ce défaut gardent une ligne à relier au produit lait.
- **Base de données : exécuter `20261129100000_v1_4_0_plusieurs_recettes.sql` dans Supabase.** Les repas déjà planifiés sont repris automatiquement.

## [1.3.0] – 2026-11-29

- **Saisonnalité des produits** : chaque produit peut avoir ses mois de saison (12 cases à cocher dans sa fiche ; aucune = toute l'année). Le calendrier des fruits et légumes du catalogue de départ est prérempli (tomate, courgette, poireau, chou-fleur, pomme…). Le catalogue affiche la saison de chaque produit.
- **Saisonnalité des recettes**, calculée à partir de leurs produits, sans saisie :
  - dans le choix d'une recette pour un repas, les recettes de saison passent en premier, avec « 🌿 De saison » ou « Hors saison : tomate » selon le mois du repas ;
  - un repas hors saison porte un badge dans le menu ;
  - filtre « 🌿 De saison » dans Recettes ;
  - la page d'une recette indique ses mois de saison.
- **Base de données : exécuter `20261129000000_v1_3_0_saisonnalite.sql` dans Supabase.**

## [1.2.1] – 2026-11-29

- Correction : l'en-tête de la fonction `import-recette` indiquait encore « V1.0.0 ». Elle affiche maintenant 1.2.0, la version de sa dernière modification. Le code de la fonction ne change pas : inutile de la redéployer.
- Guide : la version écrite en tête de la fonction est désormais mise à jour à chaque modification.

## [1.2.0] – 2026-11-29

- **Ordre des rayons** : une croix retire d'un magasin un rayon qu'il n'a pas (ex. surgelés chez Grand Frais). Les rayons retirés restent disponibles en un geste (« ＋ Surgelés ») et leurs produits s'affichent en fin de liste. Un nouveau magasin reçoit tous les rayons.
- Les ingrédients du catalogue s'appellent désormais **produits** (« Catalogue de produits », « Nouveau produit »).
- **Nouveau produit depuis le lien d'une enseigne** : coller l'adresse de la page produit (Carrefour, Leclerc, Grand Frais…) remplit la fiche : nom sans marque ni contenance, contenance et libellé (« 1 kg », « 20 cl », « lot de 4 × 125 g »), rayon proposé. Tout reste modifiable avant l'enregistrement. Certains sites refusent la lecture automatique : un message l'indique.
- Fonction d'import : lecture des pages produit et message clair quand un site bloque la lecture. **À redéployer dans Supabase.**

## [1.1.1] – 2026-11-29

- Fonction d'import compatible avec les nouvelles clés Supabase : elle se déploie avec « Verify JWT » désactivé et vérifie elle-même que l'utilisateur est connecté. **À redéployer dans Supabase.**
- Message d'erreur explicite quand la fonction d'import ne répond pas.

## [1.1.0] – 2026-11-29

- **Ajout d'une recette Jow directement sur un repas** : depuis le créneau, « Ouvrir Jow », copier le lien de la recette, puis « Coller et ajouter au repas ». La recette est importée dans la bibliothèque et placée sur le repas en un geste. Le lien peut aussi être collé à la main, et fonctionne pour les autres sites de recettes.
- Le texte partagé par Jow (« Découvre cette recette… https://… ») est accepté tel quel : l'adresse est retrouvée automatiquement.
- Plus de doublons : une recette déjà importée depuis la même adresse est réutilisée.
- Après l'ajout, un message signale les ingrédients à relier au catalogue, avec un lien vers la recette.

## [1.0.5] – 2026-11-29

- Choix de la semaine plus visible dans Menu et Courses : grandes flèches précédente / suivante et raccourcis « Cette semaine », « Semaine prochaine » et les 2 suivantes.
- Le samedi et le dimanche, l'appli ouvre directement la semaine prochaine.

## [1.0.4] – 2026-11-29

- Le lien de l'e-mail de confirmation de compte ramène sur la page de l'appli au lieu de `localhost`.
- Guide : réglage des adresses de redirection dans Supabase.

## [1.0.3] – 2026-11-29

- Connexion à un nouveau projet Supabase (adresse et clé publique mises à jour dans `src/config.js`).

## [1.0.2] – 2026-11-29

- Adresse et clé publique Supabase du projet regroupées dans `src/config.js`. Les variables GitHub et le fichier `.env` ne sont plus nécessaires.

## [1.0.1] – 2026-11-29

- Hébergement de la page sur **GitHub Pages** à la place de Vercel : publication automatique à chaque envoi sur `main`, après le passage des tests.
- Clés Supabase lues depuis les variables du dépôt GitHub.
- Chemins rendus relatifs pour que l'appli fonctionne à l'adresse `https://<compte>.github.io/<dépôt>/`, installation sur téléphone comprise.
- Guide d'installation mis à jour.

## [1.0.0] – 2026-11-28

Première version utilisable.

- **Foyer partagé** : comptes par e-mail et mot de passe, création d'un foyer, ajout des autres membres par un code d'invitation. Chaque foyer ne voit que ses données (sécurité RLS de Supabase).
- **Recettes** : import par adresse web (Jow, Marmiton et tout site qui publie ses recettes au format schema.org) ou saisie à la main. Chaque ingrédient importé est analysé (quantité, unité) et relié au catalogue. Note sur 5, favoris, compteur de réalisations et date de dernière réalisation. Recherche et filtres (favoris, 4 étoiles et plus, pas faites depuis un mois).
- **Menu de la semaine** : midi et soir sur 7 jours, avec les midis de semaine marqués « absents » par défaut. Chaque créneau peut être une recette, des restes, « pas à la maison » ou vide. Le nombre de personnes est réglable par repas (4 par défaut). Un repas de restes augmente automatiquement les portions du repas d'origine. On peut marquer un repas « cuisiné » puis noter la recette, et reprendre la semaine précédente.
- **Liste de courses** : calcul depuis le menu, avec addition des doublons et quantités adaptées au nombre de personnes, puis arrondi au conditionnement du commerce (paquet de 1 kg, brique de 20 cl, boîte de 6…). Essentiels récurrents proposés à chaque liste. Tri par rayon dans l'ordre du magasin (Grand Frais par défaut). Ajouts libres, cases cochées synchronisées en direct entre téléphones, copie pour le drive.
- **Impression A4** : liste en 2 colonnes par rayon avec cases à cocher, et menu de la semaine en bas de page.
- **Réglages** : nombre de personnes par défaut, midis absents, ordre des rayons par magasin, ajout de rayons et de magasins, catalogue d'environ 85 ingrédients courants modifiable (rayon, conditionnement, essentiel, périssable).
- **Appli installable** sur téléphone (PWA) et utilisable sur ordinateur.

Prévu en 2.0.0 : gestion du stock (sans le frais périssable).
