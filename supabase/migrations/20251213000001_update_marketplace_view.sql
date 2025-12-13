-- Migration pour mettre à jour la vue marketplace_products_with_seller
-- Nécessaire car les vues matérialisent le "*" à la création, donc elles ne voient pas les nouvelles colonnes sans être recréées.

DROP VIEW IF EXISTS public.marketplace_products_with_seller;

CREATE OR REPLACE VIEW public.marketplace_products_with_seller
WITH (security_invoker = true) AS
SELECT
    mp.id,
    mp.seller_id,
    mp.name,
    mp.description,
    mp.price,
    mp.category,
    mp.image,
    mp.in_stock,
    mp.rating,
    mp.created_at,
    mp.updated_at,
    mp.location,
    mp.city,
    mp.region,
    mp.is_sponsored,
    mp.boost_level,
    mp.sponsor_end_date,
    mp.is_on_sale,
    mp.discount_percentage,
    mp.country,    -- Nouvelle colonne
    mp.currency,   -- Nouvelle colonne
    p.full_name AS seller_name,
    p.phone AS seller_phone,
    p.location AS seller_location,
    p.country AS seller_country -- Ajout aussi du pays du vendeur si utile
FROM public.marketplace_products mp
LEFT JOIN public.profiles p ON mp.seller_id = p.user_id;

GRANT SELECT ON public.marketplace_products_with_seller TO authenticated;
