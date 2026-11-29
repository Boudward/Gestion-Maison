-- =====================================================================
-- Appli gestion Maison - V1.5.0 : formes en conserve rattachées au bon produit
-- À exécuter une fois dans Supabase : SQL Editor > New query > Run
-- (après les scripts v1.0.0, v1.3.0 et v1.4.0)
-- =====================================================================

-- Ajoute des noms alternatifs aux produits d'épicerie, pour que « chair de tomate »
-- soit rattachée aux tomates en conserve et non à la tomate fraîche.
-- Sans effet sur un nom déjà présent : le script peut être relancé sans risque.
create or replace function public.completer_catalogue(f uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update ingredients i
  set alias = (select array_agg(distinct a) from unnest(i.alias || v.ajouts) as a)
  from (values
    ('tomates concassées', array['chair de tomate', 'pulpe de tomate', 'tomates en conserve', 'tomates pelées en boîte', 'tomate en boîte']),
    ('coulis de tomate', array['purée de tomate', 'sauce tomate nature']),
    ('petits pois', array['petits pois surgelés', 'petits pois en conserve'])
  ) as v(nom, ajouts)
  where i.foyer_id = f and i.nom = v.nom;
end $$;

do $$
declare f uuid;
begin
  for f in select id from public.foyers loop
    perform public.completer_catalogue(f);
  end loop;
end $$;

-- Nouveaux foyers : catalogue complété dès la création
create or replace function public.creer_foyer(nom_foyer text, prenom text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare f uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into foyers (nom) values (nom_foyer) returning id into f;
  insert into membres (foyer_id, user_id, prenom) values (f, auth.uid(), prenom);
  perform initialiser_foyer(f);
  perform appliquer_saisons(f);
  perform completer_catalogue(f);
  return f;
end $$;

revoke execute on function public.completer_catalogue(uuid) from public, anon, authenticated;
