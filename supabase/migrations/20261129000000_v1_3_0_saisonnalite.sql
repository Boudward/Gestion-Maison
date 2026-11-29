-- =====================================================================
-- Appli gestion Maison - V1.3.0 : saisonnalité des produits
-- À exécuter une fois dans Supabase : SQL Editor > New query > Run
-- (après le script 20261128000000_v1_0_0_init.sql, déjà exécuté)
-- =====================================================================

-- Mois de saison d'un produit (1 = janvier … 12 = décembre). Vide = toute l'année.
alter table public.ingredients
  add column if not exists saison int[] check (saison <@ array[1,2,3,4,5,6,7,8,9,10,11,12]);

-- Calendrier des fruits et légumes de France (produits du catalogue de départ).
-- Ne touche pas aux produits dont la saison a déjà été réglée à la main.
create or replace function public.appliquer_saisons(f uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update ingredients i set saison = v.saison
  from (values
    ('tomate', array[6,7,8,9,10]),
    ('tomate cerise', array[6,7,8,9]),
    ('courgette', array[5,6,7,8,9]),
    ('aubergine', array[6,7,8,9]),
    ('poivron', array[7,8,9,10]),
    ('concombre', array[5,6,7,8,9]),
    ('poireau', array[9,10,11,12,1,2,3,4]),
    ('brocoli', array[6,7,8,9,10,11]),
    ('chou-fleur', array[9,10,11,12,1,2,3,4]),
    ('épinard', array[3,4,5,6,9,10,11]),
    ('pomme', array[8,9,10,11,12,1,2,3]),
    ('basilic', array[5,6,7,8,9])
  ) as v(nom, saison)
  where i.foyer_id = f and i.nom = v.nom and i.saison is null;
end $$;

-- Foyers existants
do $$
declare f uuid;
begin
  for f in select id from public.foyers loop
    perform public.appliquer_saisons(f);
  end loop;
end $$;

-- Nouveaux foyers : saisons appliquées dès la création
create or replace function public.creer_foyer(nom_foyer text, prenom text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare f uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into foyers (nom) values (nom_foyer) returning id into f;
  insert into membres (foyer_id, user_id, prenom) values (f, auth.uid(), prenom);
  perform initialiser_foyer(f);
  perform appliquer_saisons(f);
  return f;
end $$;

revoke execute on function public.appliquer_saisons(uuid) from public, anon, authenticated;
