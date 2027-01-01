-- Enable trigram similarity if not already present (idempotent for fresh CI/test/prod DBs)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Add persisted infrastructure usage warning thresholds & graceful degradation settings
ALTER TABLE "StoreSettings"
  ADD COLUMN IF NOT EXISTS "costProtectionConfig" JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Immutable weighted tsvector document builder for zero-cost PostgreSQL Full-Text Search
CREATE OR REPLACE FUNCTION yashi_product_fts_doc(
  p_name text,
  p_slug text,
  p_short text,
  p_desc text,
  p_shade text,
  p_family text,
  p_silhouette text,
  p_fabrics text[],
  p_craft text[],
  p_occasions text[],
  p_styles text[],
  p_motifs text[]
) RETURNS tsvector
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    setweight(to_tsvector('simple', coalesce(p_name, '') || ' ' || coalesce(p_slug, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(p_shade, '') || ' ' || coalesce(p_family, '') || ' ' || coalesce(p_silhouette, '')), 'B') ||
    setweight(to_tsvector(
      'simple',
      coalesce(array_to_string(p_fabrics, ' '), '') || ' ' ||
      coalesce(array_to_string(p_craft, ' '), '') || ' ' ||
      coalesce(array_to_string(p_occasions, ' '), '') || ' ' ||
      coalesce(array_to_string(p_styles, ' '), '') || ' ' ||
      coalesce(array_to_string(p_motifs, ' '), '')
    ), 'B') ||
    setweight(to_tsvector('simple', coalesce(p_short, '') || ' ' || coalesce(p_desc, '')), 'C');
$$;

-- Weighted GIN Full-Text Search index for zero-cost catalog search
CREATE INDEX IF NOT EXISTS "Product_search_fts_gin_idx"
  ON "Product" USING GIN (
    yashi_product_fts_doc(
      "name",
      "slug",
      "shortDescription",
      "fullDescription",
      "primaryShade",
      "primaryColorFamily",
      "silhouette",
      "fabrics",
      "embroideryTechniques",
      "occasions",
      "styles",
      "motifs"
    )
  );

-- Trigram GIN index on Variant SKUs for fast partial/exact SKU lookup without Elasticsearch
CREATE INDEX IF NOT EXISTS "Variant_sku_trgm_idx"
  ON "Variant" USING GIN ("sku" gin_trgm_ops);
