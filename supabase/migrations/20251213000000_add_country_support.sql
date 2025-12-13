-- Migration pour ajouter le support international au Marketplace

-- 1. Ajout des colonnes country et currency à marketplace_products
ALTER TABLE public.marketplace_products
ADD COLUMN IF NOT EXISTS country text DEFAULT 'Burkina Faso',
ADD COLUMN IF NOT EXISTS currency text DEFAULT 'CFA';

-- 2. Ajout de la colonne country aux profils pour la préférence utilisateur
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS country text DEFAULT 'Burkina Faso';

-- 3. Mise à jour des produits existants (si nécessaire, mais le DEFAULT gère ça)
-- UPDATE public.marketplace_products SET country = 'Burkina Faso', currency = 'CFA' WHERE country IS NULL;

-- 4. Index pour optimiser le filtrage par pays
CREATE INDEX IF NOT EXISTS idx_marketplace_products_country ON public.marketplace_products(country);
