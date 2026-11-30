-- =====================================================================
-- Appli gestion Maison - V1.11.0 : choix libre des semaines d'une liste de courses
-- À exécuter une fois dans Supabase : SQL Editor > New query > Run
-- (après les scripts v1.0.0 à v1.10.0)
-- =====================================================================

-- Lundis des semaines comptées dans la liste (pas forcément consécutives)
alter table public.listes add column if not exists semaines date[];
alter table public.listes drop constraint if exists listes_nb_semaines_check;

-- Listes existantes : leurs semaines consécutives
update public.listes
set semaines = array(select (semaine + 7 * n)::date from generate_series(0, nb_semaines - 1) as n)
where semaines is null;
