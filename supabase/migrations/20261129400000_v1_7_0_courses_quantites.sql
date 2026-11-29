-- =====================================================================
-- Appli gestion Maison - V1.7.0 : quantités modifiables, listes sur plusieurs semaines,
-- ingrédients exclus des courses
-- À exécuter une fois dans Supabase : SQL Editor > New query > Run
-- (après les scripts v1.0.0, v1.3.0, v1.4.0, v1.5.0 et v1.6.0)
-- =====================================================================

-- Quantité d'un article, modifiable avec + / -
--   mode_achat : format (paquets, briques…), piece, vrac (g ou ml), libre (ligne non reliée ou ajout manuel)
alter table public.liste_articles
  add column if not exists quantite_nb numeric,
  add column if not exists unite_achat text,
  add column if not exists mode_achat text check (mode_achat in ('format', 'piece', 'vrac', 'libre')),
  add column if not exists complement text,
  add column if not exists modifie boolean not null default false;

-- Une liste peut couvrir plusieurs semaines à partir de sa semaine de départ
alter table public.listes
  add column if not exists nb_semaines int not null default 1 check (nb_semaines between 1 and 4);

-- Ligne de recette à ne jamais mettre dans les courses (sel, eau, « sel et poivre »…)
alter table public.recette_ingredients
  add column if not exists hors_courses boolean not null default false;
