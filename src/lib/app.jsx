import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from './store'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }) {
  const [me, setMe] = useState(undefined) // undefined = chargement, null = déconnecté
  const [roster, setRoster] = useState([])
  const [toastMsg, setToastMsg] = useState(null)
  const [dialog, setDialog] = useState(null) // { msg, resolve }
  // Confirmation intégrée à la page (window.confirm est bloqué dans certains cadres).
  const ask = useCallback((msg) => new Promise((resolve) => setDialog({ msg, resolve })), [])
  const closeDialog = (ok) => { dialog?.resolve(ok); setDialog(null) }

  const loadMe = useCallback(async () => {
    try { setMe(await api.me()) } catch { setMe(null) }
  }, [])
  const refreshRoster = useCallback(async () => {
    try { setRoster(await api.roster()) } catch { setRoster([]) }
  }, [])

  useEffect(() => {
    loadMe()
    return api.onAuthChange(loadMe)
  }, [loadMe])
  useEffect(() => { if (me) refreshRoster() }, [me, refreshRoster])

  const toast = useCallback((msg, kind = 'ok') => {
    setToastMsg({ msg, kind, id: Date.now() })
    setTimeout(() => setToastMsg((t) => (t && Date.now() - t.id >= 2400 ? null : t)), 2500)
  }, [])

  const value = useMemo(() => ({
    me, isCoach: me?.role === 'coach', roster,
    rosterById: Object.fromEntries(roster.map((r) => [r.id, r])),
    refreshRoster, reloadMe: loadMe, toast, ask,
  }), [me, roster, refreshRoster, loadMe, toast, ask])

  return (
    <Ctx.Provider value={value}>
      {children}
      {dialog && (
        <div className="no-print fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="card w-full max-w-sm border-gold/25 p-5">
            <p className="text-[15px] text-zinc-100">{dialog.msg}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => closeDialog(false)} autoFocus>Annuler</button>
              <button className="btn-danger" onClick={() => closeDialog(true)}>Confirmer</button>
            </div>
          </div>
        </div>
      )}
      {toastMsg && (
        <div className="no-print fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-8">
          <div className={`rounded-xl border px-4 py-2.5 text-sm font-medium shadow-2xl backdrop-blur ${toastMsg.kind === 'err' ? 'border-bad/40 bg-bad/15 text-red-200' : 'border-gold/40 bg-ink-800/95 text-gold-light'}`}>
            {toastMsg.msg}
          </div>
        </div>
      )}
    </Ctx.Provider>
  )
}
