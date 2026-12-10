import { useState } from 'react'
import { ChevronDown, LogOut, RefreshCw, UserRound } from 'lucide-react'

import type { AuthenticatedUser } from '../../../../shared/garageIQApi'

interface AccountMenuProps {
  user: AuthenticatedUser
  onLoggedOut: () => void
}

function AccountMenu({ user, onLoggedOut }: AccountMenuProps): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLogout(): Promise<void> {
    if (loading) return

    setError('')
    setLoading(true)

    try {
      await window.garageIQ.auth.logout()
      onLoggedOut()
    } catch {
      setError('Unable to log out. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {open && (
        <div className="mb-3 w-64 rounded-xl border border-[#253244] bg-[#151e2b] p-2 shadow-2xl">
          <div className="border-b border-[#253244] px-3 py-3">
            <p className="text-sm font-semibold text-[#f1f5f9]">
              {user.firstName} {user.lastName}
            </p>

            <p className="mt-1 truncate text-xs text-[#94a3b8]">{user.email}</p>
          </div>

          <div className="space-y-1 pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleLogout()}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-[#cbd5e1] transition hover:bg-[#203a40] hover:text-[#14b8a6] disabled:opacity-50"
            >
              <RefreshCw size={17} />
              Switch Account
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleLogout()}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-red-400 transition hover:bg-red-950/30 disabled:opacity-50"
            >
              <LogOut size={17} />
              {loading ? 'Logging Out...' : 'Log Out'}
            </button>
          </div>

          {error && (
            <p role="alert" className="px-3 py-2 text-xs text-red-400">
              {error}
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-label="Account menu"
        className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#253244] bg-[#151e2b] px-4 py-3 text-sm text-[#f1f5f9] shadow-xl transition hover:border-[#14b8a6]"
      >
        <span className="rounded-lg bg-[#203a40] p-2 text-[#14b8a6]">
          <UserRound size={19} />
        </span>

        <span className="font-medium">{user.firstName}</span>

        <ChevronDown
          size={16}
          className={`text-[#94a3b8] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
    </div>
  )
}

export default AccountMenu
