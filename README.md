# Maison – menus de la semaine et listes de courses

Appli web pour planifier les repas (midi et soir), importer des recettes (Jow, Marmiton…) et produire une liste de courses triée par rayon, au format vendu en magasin. Version actuelle : voir [CHANGELOG.md](CHANGELOG.md).

Technologies : React + Vite (appli installable sur téléphone) publiée sur GitHub Pages, Supabase (comptes, base de données, synchro en direct, fonction d'import).

## Mise en route (environ 30 minutes, une seule fois)

### 1. Supabase

1. Crée un compte sur [supabase.com](https://supabase.com) puis un projet (région Europe, offre gratuite).
2. Ouvre **SQL Editor** et exécute, dans l'ordre et une seule fois chacun, les fichiers de `supabase/migrations/` (colle le contenu puis **Run**) :
   - `20261128000000_v1_0_0_init.sql` : création de la base ;
   - `20261129000000_v1_3_0_saisonnalite.sql` : saisonnalité des produits ;
   - `20261129100000_v1_4_0_plusieurs_recettes.sql` : plusieurs recettes par repas ;
   - `20261129200000_v1_5_0_conserves.sql` : formes en conserve rattachées au bon produit ;
   - `20261129300000_v1_6_0_recettes_entieres.sql` : recettes qui se cuisinent en entier ;
   - `20261129400000_v1_7_0_courses_quantites.sql` : quantités modifiables, listes sur plusieurs semaines, ingrédients exclus des courses ;
   - `20261130000000_v1_8_0_catalogue_complet.sql` : catalogue complété (214 produits de plus) ;
   - `20261130100000_v1_9_0_categories_nutrition.sql` : catégories de recettes et valeurs nutritionnelles ;
   - `20261130200000_v1_10_0_restes.sql` : restes (« à table » et « cuisiné pour ») ;
   - `20261130300000_v1_11_0_semaines_courses.sql` : choix libre des semaines d'une liste de courses ;
   - `20261130400000_v1_12_0_essentiels_a_verifier.sql` : essentiels « à vérifier ».
   - `20261130500000_v1_13_0_cadrage_photo.sql` : cadrage de la photo des recettes.
3. Dans **Authentication > Sign In / Providers**, laisse **Email** activé. Pour aller plus vite entre vous deux, tu peux désactiver « Confirm email ».
4. Déploie la fonction d'import de recettes. Le plus simple passe par le site : **Edge Functions > Deploy a new function > Via Editor**, nom `import-recette`, puis colle le contenu de `supabase/functions/import-recette/index.ts` et clique sur **Deploy**. Ouvre ensuite la fonction, onglet **Details** (ou **Settings**), et **désactive « Verify JWT »** puis enregistre : la fonction vérifie elle-même que l'utilisateur est connecté.
   Autre possibilité, en ligne de commande : `npx supabase login`, `npx supabase link --project-ref <ref>`, puis `npx supabase functions deploy import-recette`.
5. L'adresse du projet et la clé publique (**Project Settings > API**) sont dans `src/config.js`. Pour changer de projet Supabase, modifie ce fichier. L'adresse s'arrête à `.supabase.co`, sans `/rest/v1/`. N'y mets jamais la clé secrète.

### 2. GitHub : dépôt et publication de la page

1. Crée un dépôt (par exemple `gestion-maison`) et envoie-y ce dossier :
   ```bash
   git init
   git add .
   git commit -m "v1.13.1"
   git branch -M main
   git remote add origin https://github.com/<toi>/gestion-maison.git
   git push -u origin main
   ```
2. Dans **Settings > Pages**, choisis **Source : GitHub Actions**.
3. Va dans l'onglet **Actions** et relance le workflow « Publier sur GitHub Pages » (bouton **Run workflow**), car le premier envoi a eu lieu avant les réglages. Ensuite, chaque `git push` sur `main` republie la page automatiquement.
4. La page est en ligne à l'adresse `https://<toi>.github.io/gestion-maison/`.

### 3. Relier Supabase à la page

Dans Supabase (**Authentication > URL Configuration**) :

- **Site URL** : `https://<toi>.github.io/<dépôt>/`
- **Redirect URLs** : ajoute la même adresse, suivie de `**` (ex. `https://<toi>.github.io/<dépôt>/**`).

Sans ce réglage, le lien de l'e-mail de confirmation pointe vers `localhost` et ne fonctionne pas.

### 4. Sur les téléphones

1. Ouvre l'adresse du site, crée un compte, puis **Créer notre foyer**.
2. Dans **Réglages**, récupère le code d'invitation. L'autre personne crée son compte et choisit **Rejoindre un foyer**.
3. Ajoute l'appli à l'écran d'accueil : sur iPhone, Safari > Partager > « Sur l'écran d'accueil » ; sur Android, Chrome > ⋮ > « Installer l'application ».

### Premiers réglages conseillés

- **Ordre des rayons** : lors de ton prochain passage chez Grand Frais, range les rayons dans ton ordre de parcours (Réglages). L'ordre installé au départ n'est qu'une proposition.
- **Essentiels** : dans le catalogue de produits (en bas de l'écran Recettes), touche l'étoile : ★ orange = chaque semaine (coché d'office dans la liste), ★ bleue = à vérifier (proposé décoché). Quelques-uns sont déjà cochés : pain, lait, beurre, œufs, pâtes, riz, huile d'olive, sel, poivre, café, papier toilette.
- **Conditionnements** : ajuste le format de vente des produits que tu achètes dans une autre taille.

## Développement en local

```bash
npm install
npm run dev                  # http://localhost:5173
npm test                     # tests du calcul de la liste
```

## Organisation du code

| Dossier | Contenu |
| --- | --- |
| `src/config.js` | Adresse et clé publique Supabase |
| `src/pages` | Écrans : Menu, Recettes, Recette, Courses, Impression, Réglages, Connexion |
| `src/lib` | Logique pure et testée : analyse des ingrédients, conversions, calcul de la liste, dates |
| `supabase/migrations` | Schéma de la base, sécurité et données de départ |
| `supabase/functions/import-recette` | Lecture d'une recette sur une page web |
| `tests` | Tests de la logique (`npm test`), lancés aussi avant chaque publication |
| `.github/workflows` | Publication automatique sur GitHub Pages |

## Versions

À chaque modification : mettre à jour `version` dans `package.json` et la constante `CACHE` de `public/sw.js`, puis ajouter une entrée dans `CHANGELOG.md`. Si la fonction `import-recette` change, mettre aussi à jour la version écrite en tête de `supabase/functions/import-recette/index.ts` : c'est le moyen de vérifier dans Supabase quelle version est déployée. Les règles de numérotation sont en tête du CHANGELOG.

Une évolution de la base de données s'ajoute dans un **nouveau** fichier de `supabase/migrations/`, à exécuter dans le SQL Editor. Ne jamais modifier un fichier déjà exécuté.

## Limites connues (1.0.0)

- Import Jow : Jow n'a pas d'API officielle. L'import lit les données publiées dans la page. Si Jow change sa page, l'import peut échouer : la recette reste alors saisissable à la main.
- Les quantités « une pincée », « un brin » ne sont pas converties : elles s'affichent à côté de la quantité à acheter.
