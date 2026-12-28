-- Bucket "artworks" private
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'artworks',
  'artworks',
  false, -- private: requiere autenticación o URL firmada
  5242880, -- 5MB máximo por archivo
  ARRAY['image/webp', 'image/jpeg', 'image/png'] -- solo imágenes
);

-- Politica: artistas aprobados suben solo en su carpeta
CREATE POLICY "Artists upload own folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'artworks'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND role = 'artist'
        AND status = 'approved'
    )
  );

-- Politica: lectura autenticada (la API controla que obras mostrar)
CREATE POLICY "Authenticated users read artworks"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'artworks');

-- Politica: el artista borra solo su carpeta
CREATE POLICY "Artists delete own files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'artworks'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Politica: el admin borra cualquier archivo
CREATE POLICY "Admins delete any file"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'artworks'
    AND EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    )
  );