-- =====================================================================
-- Appli gestion Maison - schéma V1.0.0
-- À exécuter une fois dans Supabase : SQL Editor > New query > Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- Foyer et membres
-- ---------------------------------------------------------------------
create table public.foyers (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  code_invitation text not null unique default upper(substr(md5(random()::text), 1, 6)),
  nb_personnes_defaut int not null default 4 check (nb_personnes_defaut between 1 and 20),
  midis_semaine_absents boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.membres (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  prenom text,
  created_at timestamptz not null default now(),
  primary key (foyer_id, user_id)
);

-- Vrai si l'utilisateur connecté appartient au foyer
create or replace function public.est_membre(f uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from membres where foyer_id = f and user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- Rayons et magasins
-- ---------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  nom text not null,
  unique (foyer_id, nom)
);

create table public.magasins (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  nom text not null,
  par_defaut boolean not null default false
);

create table public.magasin_categories (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  magasin_id uuid not null references public.magasins(id) on delete cascade,
  categorie_id uuid not null references public.categories(id) on delete cascade,
  ordre int not null,
  primary key (magasin_id, categorie_id)
);

-- ---------------------------------------------------------------------
-- Catalogue d'ingrédients
--   unite_base : 'g', 'ml' ou 'piece' (toutes les quantités y sont ramenées)
--   format_qte : taille du conditionnement de vente, dans l'unité de base
--                (null = vendu au poids / à la pièce sans arrondi)
-- ---------------------------------------------------------------------
create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  nom text not null,
  alias text[] not null default '{}',
  categorie_id uuid references public.categories(id) on delete set null,
  unite_base text not null default 'g' check (unite_base in ('g', 'ml', 'piece')),
  format_qte numeric,
  format_libelle text,
  poids_piece numeric,           -- g par pièce (ex. oignon 100 g) pour convertir
  densite numeric default 1,     -- g par ml, pour passer d'un volume à un poids
  essentiel boolean not null default false,
  perissable boolean not null default false,
  unique (foyer_id, nom)
);

-- ---------------------------------------------------------------------
-- Recettes
-- ---------------------------------------------------------------------
create table public.recettes (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  titre text not null,
  url_source text,
  image_url text,
  portions int not null default 4 check (portions > 0),
  temps_total int,               -- minutes
  etapes text[] not null default '{}',
  note int check (note between 1 and 5),
  favori boolean not null default false,
  nb_realisations int not null default 0,
  derniere_realisation date,
  created_at timestamptz not null default now()
);

create table public.recette_ingredients (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  recette_id uuid not null references public.recettes(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete set null,
  quantite numeric,
  unite text,
  texte_original text not null,
  position int not null default 0
);

-- ---------------------------------------------------------------------
-- Menu : un créneau = une date + midi/soir
--   etat : recette | restes | saute | absent | vide
-- ---------------------------------------------------------------------
create table public.repas (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  date date not null,
  creneau text not null check (creneau in ('midi', 'soir')),
  etat text not null default 'vide' check (etat in ('recette', 'restes', 'saute', 'absent', 'vide')),
  recette_id uuid references public.recettes(id) on delete set null,
  nb_personnes int not null default 4 check (nb_personnes between 1 and 40),
  repas_source_id uuid references public.repas(id) on delete set null,
  commentaire text,
  cuisine boolean not null default false,
  unique (foyer_id, date, creneau)
);

-- ---------------------------------------------------------------------
-- Listes de courses (une par semaine, partagée et synchronisée)
-- ---------------------------------------------------------------------
create table public.listes (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  semaine date not null,         -- lundi de la semaine
  magasin_id uuid references public.magasins(id) on delete set null,
  generee_le timestamptz,
  unique (foyer_id, semaine)
);

create table public.liste_articles (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  liste_id uuid not null references public.listes(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete set null,
  categorie_id uuid references public.categories(id) on delete set null,
  libelle text not null,
  quantite_texte text,           -- ce qu'on achète : "2 × 1 kg", "450 g"
  detail text,                   -- pour quelles recettes
  source text not null default 'manuel' check (source in ('menu', 'essentiel', 'manuel')),
  coche boolean not null default false,
  coche_par uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index on public.repas (foyer_id, date);
create index on public.recette_ingredients (recette_id);
create index on public.liste_articles (liste_id);

-- ---------------------------------------------------------------------
-- Sécurité : chaque foyer ne voit que ses données
-- ---------------------------------------------------------------------
alter table public.foyers enable row level security;
alter table public.membres enable row level security;

create policy "foyer visible par ses membres" on public.foyers
  for select using (public.est_membre(id));
create policy "foyer modifiable par ses membres" on public.foyers
  for update using (public.est_membre(id));
create policy "membres visibles dans le foyer" on public.membres
  for select using (public.est_membre(foyer_id));
create policy "chacun modifie son profil" on public.membres
  for update using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['categories', 'magasins', 'magasin_categories', 'ingredients',
                           'recettes', 'recette_ingredients', 'repas', 'listes', 'liste_articles']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "acces foyer" on public.%I for all using (public.est_membre(foyer_id)) with check (public.est_membre(foyer_id))', t);
  end loop;
end $$;

-- Synchronisation en direct de la liste de courses
alter publication supabase_realtime add table public.liste_articles;

-- ---------------------------------------------------------------------
-- Données de départ d'un foyer : rayons, ordre Grand Frais, catalogue
-- ---------------------------------------------------------------------
create or replace function public.initialiser_foyer(f uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  rayons text[] := array[
    'Fruits & légumes', 'Boulangerie', 'Crèmerie & fromages', 'Boucherie & volaille',
    'Charcuterie & traiteur', 'Poissonnerie', 'Épicerie salée', 'Épices & condiments',
    'Épicerie sucrée', 'Épicerie du monde', 'Surgelés', 'Boissons',
    'Droguerie & hygiène (autre magasin)', 'Autres'];
  gf uuid;
  dr uuid;
  i int;
begin
  for i in 1 .. array_length(rayons, 1) loop
    insert into categories (foyer_id, nom) values (f, rayons[i]);
  end loop;

  insert into magasins (foyer_id, nom, par_defaut) values (f, 'Grand Frais', true) returning id into gf;
  insert into magasins (foyer_id, nom, par_defaut) values (f, 'Drive', false) returning id into dr;

  insert into magasin_categories (foyer_id, magasin_id, categorie_id, ordre)
  select f, gf, c.id, array_position(rayons, c.nom) from categories c where c.foyer_id = f;
  insert into magasin_categories (foyer_id, magasin_id, categorie_id, ordre)
  select f, dr, c.id, array_position(rayons, c.nom) from categories c where c.foyer_id = f;

  -- nom, rayon, unité de base, conditionnement (qté, libellé), poids d'une pièce, essentiel, périssable, alias
  insert into ingredients (foyer_id, nom, categorie_id, unite_base, format_qte, format_libelle, poids_piece, essentiel, perissable, alias)
  select f, v.nom, c.id, v.unite, v.fq, v.fl, v.pp, v.ess, v.per, v.alias
  from (values
    -- Fruits & légumes (vendus au poids ou à la pièce)
    ('oignon', 'Fruits & légumes', 'piece', null::numeric, null::text, 100::numeric, false, true, '{oignon jaune,oignon rouge}'::text[]),
    ('échalote', 'Fruits & légumes', 'piece', null, null, 25, false, true, '{}'),
    ('ail', 'Fruits & légumes', 'piece', null, null, 5, false, false, '{gousse d''ail,gousses d''ail}'),
    ('carotte', 'Fruits & légumes', 'g', null, null, 120, false, true, '{}'),
    ('pomme de terre', 'Fruits & légumes', 'g', null, null, 150, false, true, '{pommes de terre grenaille}'),
    ('tomate', 'Fruits & légumes', 'g', null, null, 120, false, true, '{}'),
    ('tomate cerise', 'Fruits & légumes', 'g', 250, 'barquette de 250 g', null, false, true, '{}'),
    ('courgette', 'Fruits & légumes', 'g', null, null, 250, false, true, '{}'),
    ('aubergine', 'Fruits & légumes', 'g', null, null, 300, false, true, '{}'),
    ('poivron', 'Fruits & légumes', 'piece', null, null, 180, false, true, '{poivron rouge,poivron vert,poivron jaune}'),
    ('poireau', 'Fruits & légumes', 'piece', null, null, 200, false, true, '{}'),
    ('champignon de Paris', 'Fruits & légumes', 'g', 250, 'barquette de 250 g', null, false, true, '{champignons}'),
    ('brocoli', 'Fruits & légumes', 'piece', null, null, 400, false, true, '{}'),
    ('chou-fleur', 'Fruits & légumes', 'piece', null, null, 800, false, true, '{}'),
    ('épinard', 'Fruits & légumes', 'g', null, null, null, false, true, '{pousses d''épinard}'),
    ('salade', 'Fruits & légumes', 'piece', null, null, null, false, true, '{laitue,batavia,mâche,roquette}'),
    ('concombre', 'Fruits & légumes', 'piece', null, null, 300, false, true, '{}'),
    ('avocat', 'Fruits & légumes', 'piece', null, null, 200, false, true, '{}'),
    ('citron', 'Fruits & légumes', 'piece', null, null, 120, false, true, '{citron jaune}'),
    ('citron vert', 'Fruits & légumes', 'piece', null, null, 70, false, true, '{}'),
    ('pomme', 'Fruits & légumes', 'piece', null, null, 150, false, true, '{}'),
    ('banane', 'Fruits & légumes', 'piece', null, null, 120, false, true, '{}'),
    ('patate douce', 'Fruits & légumes', 'g', null, null, 300, false, true, '{}'),
    ('persil', 'Fruits & légumes', 'piece', 1, 'botte', null, false, true, '{persil plat}'),
    ('coriandre', 'Fruits & légumes', 'piece', 1, 'botte', null, false, true, '{}'),
    ('basilic', 'Fruits & légumes', 'piece', 1, 'pot', null, false, true, '{}'),
    ('ciboulette', 'Fruits & légumes', 'piece', 1, 'botte', null, false, true, '{}'),
    ('gingembre', 'Fruits & légumes', 'g', null, null, null, false, true, '{}'),
    -- Boulangerie
    ('pain', 'Boulangerie', 'piece', 1, 'baguette', null, true, true, '{baguette}'),
    ('pain de mie', 'Boulangerie', 'piece', 1, 'paquet', null, false, false, '{}'),
    -- Crèmerie & fromages
    ('lait', 'Crèmerie & fromages', 'ml', 1000, 'bouteille de 1 L', null, true, false, '{lait demi-écrémé}'),
    ('beurre', 'Crèmerie & fromages', 'g', 250, 'plaquette de 250 g', null, true, false, '{beurre doux}'),
    ('crème fraîche', 'Crèmerie & fromages', 'ml', 200, 'pot de 20 cl', null, false, true, '{crème fraîche épaisse}'),
    ('crème liquide', 'Crèmerie & fromages', 'ml', 200, 'brique de 20 cl', null, false, false, '{crème entière,crème fleurette}'),
    ('œuf', 'Crèmerie & fromages', 'piece', 6, 'boîte de 6', 60, true, false, '{oeuf,oeufs,œufs}'),
    ('yaourt nature', 'Crèmerie & fromages', 'piece', 4, 'pack de 4', null, false, true, '{yaourt}'),
    ('emmental râpé', 'Crèmerie & fromages', 'g', 200, 'sachet de 200 g', null, false, false, '{fromage râpé,gruyère râpé}'),
    ('parmesan', 'Crèmerie & fromages', 'g', 100, 'portion de 100 g', null, false, false, '{parmigiano}'),
    ('mozzarella', 'Crèmerie & fromages', 'g', 125, 'boule de 125 g', null, false, true, '{}'),
    ('feta', 'Crèmerie & fromages', 'g', 200, 'bloc de 200 g', null, false, true, '{}'),
    ('chèvre', 'Crèmerie & fromages', 'g', 150, 'bûche de 150 g', null, false, true, '{fromage de chèvre}'),
    -- Boucherie & volaille (au poids)
    ('poulet', 'Boucherie & volaille', 'g', null, null, 150, false, true, '{filet de poulet,blanc de poulet,escalope de poulet}'),
    ('bœuf haché', 'Boucherie & volaille', 'g', null, null, 125, false, true, '{viande hachée,steak haché,boeuf haché}'),
    ('bœuf', 'Boucherie & volaille', 'g', null, null, null, false, true, '{boeuf}'),
    ('porc', 'Boucherie & volaille', 'g', null, null, null, false, true, '{filet mignon}'),
    -- Charcuterie & traiteur
    ('lardons', 'Charcuterie & traiteur', 'g', 200, 'barquette de 200 g', null, false, true, '{lardon}'),
    ('jambon', 'Charcuterie & traiteur', 'piece', 4, 'paquet de 4 tranches', null, false, true, '{tranche de jambon}'),
    ('chorizo', 'Charcuterie & traiteur', 'g', 200, 'pièce de 200 g', null, false, false, '{}'),
    ('pâte feuilletée', 'Charcuterie & traiteur', 'piece', 1, 'rouleau', null, false, true, '{}'),
    ('pâte brisée', 'Charcuterie & traiteur', 'piece', 1, 'rouleau', null, false, true, '{}'),
    -- Poissonnerie (au poids)
    ('saumon', 'Poissonnerie', 'g', null, null, 125, false, true, '{pavé de saumon}'),
    ('cabillaud', 'Poissonnerie', 'g', null, null, 125, false, true, '{dos de cabillaud}'),
    ('crevette', 'Poissonnerie', 'g', null, null, null, false, true, '{crevettes}'),
    -- Épicerie salée
    ('farine', 'Épicerie salée', 'g', 1000, 'paquet de 1 kg', null, false, false, '{farine de blé}'),
    ('pâtes', 'Épicerie salée', 'g', 500, 'paquet de 500 g', null, true, false, '{spaghetti,penne,tagliatelles,fusilli,coquillettes}'),
    ('riz', 'Épicerie salée', 'g', 1000, 'paquet de 1 kg', null, true, false, '{riz basmati,riz thaï}'),
    ('semoule', 'Épicerie salée', 'g', 500, 'paquet de 500 g', null, false, false, '{}'),
    ('lentilles', 'Épicerie salée', 'g', 500, 'paquet de 500 g', null, false, false, '{lentilles vertes,lentilles corail}'),
    ('pois chiches', 'Épicerie salée', 'g', 265, 'boîte de 400 g (265 g égouttés)', null, false, false, '{}'),
    ('tomates concassées', 'Épicerie salée', 'g', 400, 'boîte de 400 g', null, false, false, '{tomates pelées}'),
    ('coulis de tomate', 'Épicerie salée', 'g', 500, 'bouteille de 500 g', null, false, false, '{passata,sauce tomate}'),
    ('concentré de tomate', 'Épicerie salée', 'g', 140, 'tube de 140 g', null, false, false, '{}'),
    ('lait de coco', 'Épicerie salée', 'ml', 400, 'boîte de 40 cl', null, false, false, '{}'),
    ('bouillon', 'Épicerie salée', 'piece', 8, 'boîte de 8 cubes', null, false, false, '{bouillon cube,cube de bouillon,bouillon de volaille,bouillon de légumes}'),
    ('chapelure', 'Épicerie salée', 'g', 250, 'paquet de 250 g', null, false, false, '{}'),
    -- Épices & condiments
    ('huile d''olive', 'Épices & condiments', 'ml', 1000, 'bouteille de 1 L', null, true, false, '{}'),
    ('huile', 'Épices & condiments', 'ml', 1000, 'bouteille de 1 L', null, false, false, '{huile de tournesol,huile neutre}'),
    ('vinaigre', 'Épices & condiments', 'ml', 500, 'bouteille de 50 cl', null, false, false, '{vinaigre balsamique,vinaigre de vin}'),
    ('moutarde', 'Épices & condiments', 'g', 200, 'pot de 200 g', null, false, false, '{}'),
    ('sauce soja', 'Épices & condiments', 'ml', 250, 'bouteille de 25 cl', null, false, false, '{}'),
    ('sel', 'Épices & condiments', 'g', 1000, 'paquet de 1 kg', null, true, false, '{fleur de sel}'),
    ('poivre', 'Épices & condiments', 'g', 50, 'flacon de 50 g', null, true, false, '{}'),
    ('curry', 'Épices & condiments', 'g', 40, 'pot de 40 g', null, false, false, '{curry en poudre}'),
    ('cumin', 'Épices & condiments', 'g', 40, 'pot de 40 g', null, false, false, '{}'),
    ('paprika', 'Épices & condiments', 'g', 40, 'pot de 40 g', null, false, false, '{}'),
    ('herbes de Provence', 'Épices & condiments', 'g', 30, 'pot de 30 g', null, false, false, '{thym,origan}'),
    -- Épicerie sucrée
    ('sucre', 'Épicerie sucrée', 'g', 1000, 'paquet de 1 kg', null, false, false, '{sucre en poudre,sucre roux}'),
    ('chocolat', 'Épicerie sucrée', 'g', 200, 'tablette de 200 g', null, false, false, '{chocolat noir,chocolat pâtissier}'),
    ('levure chimique', 'Épicerie sucrée', 'g', 11, 'sachet de 11 g', null, false, false, '{levure}'),
    ('miel', 'Épicerie sucrée', 'g', 250, 'pot de 250 g', null, false, false, '{}'),
    ('café', 'Épicerie sucrée', 'g', 250, 'paquet de 250 g', null, true, false, '{}'),
    -- Surgelés
    ('petits pois', 'Surgelés', 'g', 1000, 'sachet de 1 kg', null, false, false, '{}'),
    -- Boissons
    ('eau', 'Boissons', 'ml', 9000, 'pack de 6 × 1,5 L', null, false, false, '{}'),
    -- Droguerie & hygiène (pas vendu chez Grand Frais)
    ('papier toilette', 'Droguerie & hygiène (autre magasin)', 'piece', 1, 'paquet', null, true, false, '{pq}'),
    ('liquide vaisselle', 'Droguerie & hygiène (autre magasin)', 'piece', 1, 'flacon', null, false, false, '{}'),
    ('essuie-tout', 'Droguerie & hygiène (autre magasin)', 'piece', 1, 'paquet', null, false, false, '{sopalin}')
  ) as v(nom, rayon, unite, fq, fl, pp, ess, per, alias)
  join categories c on c.foyer_id = f and c.nom = v.rayon;
end $$;

-- Créer un foyer et y entrer
create or replace function public.creer_foyer(nom_foyer text, prenom text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare f uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into foyers (nom) values (nom_foyer) returning id into f;
  insert into membres (foyer_id, user_id, prenom) values (f, auth.uid(), prenom);
  perform initialiser_foyer(f);
  return f;
end $$;

-- Rejoindre un foyer existant avec son code d'invitation
create or replace function public.rejoindre_foyer(code text, prenom text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare f uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select id into f from foyers where code_invitation = upper(trim(code));
  if f is null then raise exception 'Code d''invitation inconnu'; end if;
  insert into membres (foyer_id, user_id, prenom) values (f, auth.uid(), prenom)
  on conflict do nothing;
  return f;
end $$;

-- Marquer un repas comme cuisiné : compteur et date de la recette
create or replace function public.marquer_cuisine(repas_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r repas;
begin
  select * into r from repas where id = repas_id;
  if r is null or not est_membre(r.foyer_id) then raise exception 'Repas introuvable'; end if;
  if r.cuisine then return; end if;
  update repas set cuisine = true where id = repas_id;
  if r.recette_id is not null then
    update recettes
      set nb_realisations = nb_realisations + 1,
          derniere_realisation = greatest(coalesce(derniere_realisation, r.date), r.date)
      where id = r.recette_id;
  end if;
end $$;

revoke execute on function public.initialiser_foyer(uuid) from public, anon, authenticated;
grant execute on function public.creer_foyer(text, text) to authenticated;
grant execute on function public.rejoindre_foyer(text, text) to authenticated;
grant execute on function public.marquer_cuisine(uuid) to authenticated;
