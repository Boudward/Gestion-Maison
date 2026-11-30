-- Gestion Maison V1.13.0 : cadrage de la photo d'une recette
-- { "x": 0-100, "y": 0-100, "zoom": 1-2.5, "entier": bool } ; null = centré, sans zoom
alter table public.recettes add column if not exists cadrage jsonb;
