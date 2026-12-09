import { useEffect, useState, type ReactNode } from 'react'
import Register from '../../Pages/Register'
import Login from '../../Pages/Login'
import type { AuthenticatedUser } from '../../../../shared/garageIQApi'

interface RegisterGateProps {
  children: ReactNode
}

type AuthScreen = 'loading' | 'register' | 'login' | 'authenticated' | 'error'

function RegistrationGate({ children }: RegisterGateProps): React.JSX.Element {
  const [screen, setScreen] = useState<AuthScreen>('loading')
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null)

  useEffect(() => {
    let active = true

    async function checkAuthentication(): Promise<void> {
      try {
        const [hasAccount, session] = await Promise.all([
          window.garageIQ.users.hasLocalAccount(),
          window.garageIQ.auth.getSession()
        ])

        if (!active) return

        if (session) {
          setCurrentUser(session)
          setScreen('authenticated')
        } else if (hasAccount) {
          setScreen('login')
        } else {
          setScreen('register')
        }
      } catch {
        if (active) {
          setScreen('error')
        }
      }
    }

    void checkAuthentication()

    return () => {
      active = false
    }
  }, [])

  function handleLoginSuccess(user: AuthenticatedUser): void {
    setCurrentUser(user)
    setScreen('authenticated')
  }

  function handleRegistrationSuccess(): void {
    setCurrentUser(null)
    setScreen('login')
  }

  if (screen === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1220] text-[#94a3b8]">
        Loading GarageIQ...
      </div>
    )
  }

  if (screen === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1220] text-red-400">
        Unable to load account information
      </div>
    )
  }

  if (screen === 'register') {
    return <Register onRegistered={handleRegistrationSuccess} />
  }

  if (screen === 'login') {
    return (
      <Login onLoginSuccess={handleLoginSuccess} onCreateAccount={() => setScreen('register')} />
    )
  }

  if (screen === 'authenticated' && currentUser) {
    return <>{children}</>
  }

  return <></>
}

export default RegistrationGate
