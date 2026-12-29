import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";

export const panelKeys = {
  myArtworks: ["panel", "my-artworks"],
};

export function useMyArtworks(token) {
  return useQuery({
    queryKey: panelKeys.myArtworks,
    queryFn: () => apiFetch("/me/artworks", { token }).then((r) => r.items),
    enabled: !!token,
  });
}
