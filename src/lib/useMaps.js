// Liste des cartes gérée par le coach (page « Cartes et zones »), lue depuis la base.
import { useCallback, useEffect, useState } from 'react'
import { api } from './store'

export function useMaps() {
  const [maps, setMaps] = useState(null)
  const reload = useCallback(() => api.maps().then(setMaps).catch(() => setMaps([])), [])
  useEffect(() => { reload() }, [reload])
  const names = (maps || []).map((m) => m.name)
  return { maps: maps || [], names, loading: maps === null, reload }
}
