-- =====================================================================
-- Appli gestion Maison - V1.10.0 : restes, « à table » et « cuisiné pour »
-- À exécuter une fois dans Supabase : SQL Editor > New query > Run
-- (après les scripts v1.0.0 à v1.9.0)
-- =====================================================================

-- Portions cuisinées d'une recette d'un repas. Vide = autant que de personnes à table.
-- Exemple : gratin à table pour 2 (nb_personnes), cuisiné pour 6 (portions_cuisinees) -> 4 portions de restes.
alter table public.repas_recettes
  add column if not exists portions_cuisinees int check (portions_cuisinees between 1 and 60);

-- Avant cette version, les restes s'ajoutaient au nombre de personnes du repas d'origine.
-- On remet ce nombre à « à table » et on reporte le total en « cuisiné pour ».
update public.repas_recettes rr
set portions_cuisinees = rr.nb_personnes,
    nb_personnes = greatest(1, rr.nb_personnes - r.restes)
from (
  select restes_de, sum(nb_personnes)::int as restes
  from public.repas
  where etat = 'restes' and restes_de is not null
  group by restes_de
) r
where r.restes_de = rr.id and rr.portions_cuisinees is null;
