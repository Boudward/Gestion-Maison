-- =====================================================================
-- Appli gestion Maison - V1.12.0 : essentiels « à vérifier »
-- À exécuter une fois dans Supabase : SQL Editor > New query > Run
-- (après les scripts v1.0.0 à v1.11.0)
-- =====================================================================

-- Essentiel à vérifier : proposé à chaque liste mais décoché (sel, épices…).
-- Les autres essentiels restent cochés d'office (chaque semaine).
alter table public.ingredients add column if not exists essentiel_a_verifier boolean not null default false;

-- Sel et poivre ne se rachètent pas chaque semaine
update public.ingredients set essentiel_a_verifier = true
where essentiel and nom in ('sel', 'poivre') and not essentiel_a_verifier;
