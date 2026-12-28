-- =============================================================================
-- Migration optionnelle (Lot 4) : Personnalisation visuelle des Univers
-- Ajoute accent_color et image_url sur franchises (et licenses si présente)
-- =============================================================================

ALTER TABLE franchises
  ADD COLUMN IF NOT EXISTS accent_color TEXT,
  ADD COLUMN IF NOT EXISTS image_url TEXT;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'licenses') THEN
    ALTER TABLE licenses
      ADD COLUMN IF NOT EXISTS accent_color TEXT,
      ADD COLUMN IF NOT EXISTS image_url TEXT;
  END IF;
END $$;
