import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";

export const adminKeys = {
  artists: ["admin", "artists"],
  artworks: ["admin", "artworks"],
  categories: ["admin", "categories"],
};

export function useAdminArtists(token, status) {
  const params = status ? `?status=${status}` : "";
  return useQuery({
    queryKey: [...adminKeys.artists, status],
    queryFn: () => apiFetch(`/admin/artists${params}`, { token }),
    enabled: !!token,
    select: (d) => d.items,
  });
}

export function useAdminArtworks(token, status = "pending") {
  return useQuery({
    queryKey: [...adminKeys.artworks, status],
    queryFn: () => apiFetch(`/admin/artworks?status=${status}`, { token }),
    enabled: !!token,
    select: (d) => d.items,
  });
}

export function useAdminCategories(token) {
  return useQuery({
    queryKey: adminKeys.categories,
    queryFn: () => apiFetch("/admin/categories", { token }),
    enabled: !!token,
    select: (d) => d.items,
  });
}
