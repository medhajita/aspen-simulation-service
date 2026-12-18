import { useQuery } from '@tanstack/react-query'
import { classeApi } from '../services/backend'

/** Annuaire de la classe : id du compte -> nom lisible (l'id raccourci si inconnu). */
export function useNomsEtudiants() {
  const annuaire = useQuery({ queryKey: ['classe-etudiants'], queryFn: classeApi.etudiants, retry: false, staleTime: 60000 })
  const noms = new Map((annuaire.data ?? []).map((e) => [e.id, e.nom]))
  return { annuaire, nom: (id: string) => noms.get(id) ?? id.slice(0, 8) }
}
