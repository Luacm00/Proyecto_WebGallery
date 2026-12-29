import { z } from "zod";

export const createArtworkSchema = z.object({
  categoryId: z.number().int().positive(),
  title: z.string().min(1).max(120),
  description: z.string().max(2000).optional(),
  year: z.number().int().min(1000).max(2100).optional(),
  dimensions: z.string().max(60).optional(),
  //Estos los envia el navegador después de comprimir la imagen
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  dominantColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  fileName: z.string().min(1).max(200), //nombre del archivo a subir
});

export const updateArtworkSchema = z.object({
  categoryId: z.number().int().positive().optional(),
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(2000).optional(),
  year: z.number().int().min(1000).max(2100).optional(),
  dimensions: z.string().max(60).optional(),
});

export const idSchema = z.guid();
