-- =====================================================================
-- Appli gestion Maison - V1.4.0 : plusieurs recettes par repas
-- À exécuter une fois dans Supabase : SQL Editor > New query > Run
-- (après 20261128000000_v1_0_0_init.sql et 20261129000000_v1_3_0_saisonnalite.sql)
-- =====================================================================

-- Les recettes d'un repas : entrée, plat, plat des enfants, dessert…
create table public.repas_recettes (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  repas_id uuid not null references public.repas(id) on delete cascade,
  recette_id uuid not null references public.recettes(id) on delete cascade,
  role text not null default 'plat' check (role in ('entree', 'plat', 'enfants', 'dessert')),
  nb_personnes int not null default 4 check (nb_personnes between 1 and 40),
  position int not null default 0
);
create index on public.repas_recettes (repas_id);

alter table public.repas_recettes enable row level security;
create policy "acces foyer" on public.repas_recettes
  for all using (public.est_membre(foyer_id)) with check (public.est_membre(foyer_id));

-- Reprise des repas déjà planifiés (une recette = le plat du repas)
insert into public.repas_recettes (foyer_id, repas_id, recette_id, role, nb_personnes)
select foyer_id, id, recette_id, 'plat', nb_personnes
from public.repas
where etat = 'recette' and recette_id is not null;

-- Les restes portent désormais sur une recette précise d'un repas
alter table public.repas
  add column if not exists restes_de uuid references public.repas_recettes(id) on delete set null;

update public.repas r
set restes_de = (
  select rr.id from public.repas_recettes rr where rr.repas_id = r.repas_source_id order by rr.position limit 1
)
where r.etat = 'restes' and r.repas_source_id is not null;

-- repas.recette_id n'est plus utilisé par l'appli (conservé pour l'historique)

-- Marquer un repas cuisiné : toutes ses recettes comptent une réalisation
create or replace function public.marquer_cuisine(repas_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r repas;
begin
  select * into r from repas where id = marquer_cuisine.repas_id;
  if r is null or not est_membre(r.foyer_id) then raise exception 'Repas introuvable'; end if;
  if r.cuisine then return; end if;
  update repas set cuisine = true where id = r.id;
  update recettes
    set nb_realisations = nb_realisations + 1,
        derniere_realisation = greatest(coalesce(derniere_realisation, r.date), r.date)
    where id in (select recette_id from repas_recettes where repas_recettes.repas_id = r.id);
end $$;
