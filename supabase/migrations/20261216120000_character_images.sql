-- Imagens de personagem: bucket público "character-images" + coluna portrait_url.
-- Caminho dos arquivos: {personagem_id}/art-{timestamp}.webp e {personagem_id}/portrait-{timestamp}.webp
-- A coluna personagens.imagem_url continua sendo a "arte completa" (links antigos preservados).

ALTER TABLE public.personagens ADD COLUMN IF NOT EXISTS portrait_url text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('character-images', 'character-images', true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Mesma regra de personagens_update: dono do personagem ou DM da campanha.
-- A primeira pasta do caminho é o id do personagem.

DROP POLICY IF EXISTS "character_images_select" ON storage.objects;
CREATE POLICY "character_images_select" ON storage.objects FOR SELECT
  USING (bucket_id = 'character-images');

DROP POLICY IF EXISTS "character_images_insert" ON storage.objects;
CREATE POLICY "character_images_insert" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'character-images'
    AND EXISTS (
      SELECT 1 FROM public.personagens p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND (
          p.user_id = auth.uid()
          OR p.campanha_id IN (SELECT c.id FROM public.campanhas c WHERE c.dm_id = auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS "character_images_update" ON storage.objects;
CREATE POLICY "character_images_update" ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'character-images'
    AND EXISTS (
      SELECT 1 FROM public.personagens p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND (
          p.user_id = auth.uid()
          OR p.campanha_id IN (SELECT c.id FROM public.campanhas c WHERE c.dm_id = auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS "character_images_delete" ON storage.objects;
CREATE POLICY "character_images_delete" ON storage.objects FOR DELETE
  USING (
    bucket_id = 'character-images'
    AND EXISTS (
      SELECT 1 FROM public.personagens p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND (
          p.user_id = auth.uid()
          OR p.campanha_id IN (SELECT c.id FROM public.campanhas c WHERE c.dm_id = auth.uid())
        )
    )
  );
