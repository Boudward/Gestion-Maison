-- =====================================================================
-- Appli gestion Maison - V1.6.0 : recettes qui se cuisinent en entier
-- À exécuter une fois dans Supabase : SQL Editor > New query > Run
-- (après les scripts v1.0.0, v1.3.0, v1.4.0 et v1.5.0)
-- =====================================================================

-- Une recette « entière » ne se divise pas (quiche, gâteau…) :
-- pour 3 personnes, une quiche prévue pour 6 compte une quiche entière dans la liste de courses.
alter table public.recettes
  add column if not exists indivisible boolean not null default false;

-- Recettes déjà enregistrées : repérage par leur titre (modifiable ensuite sur chaque recette)
update public.recettes
set indivisible = true
where titre ~* '\m(quiches?|tartes?|tartelettes?|tourtes?|g[âa]teaux?|cakes?|clafoutis|flans?|pizzas?|cheesecakes?|fondants?|moelleux|brownies?|bûches?|buches?|charlottes?|tiramisu|lasagnes?|terrines?)\M';
