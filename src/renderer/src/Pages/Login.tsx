import { useState, type SubmitEvent } from 'react'
import { CarFront, Eye, EyeOff, LogIn } from 'lucide-react'
import type { AuthenticatedUser } from '../../../shared/garageIQApi'

interface LoginProps {
  onLoginSuccess: (user: AuthenticatedUser) => void
  onCreateAccount: () => void
}

function Login({ onLoginSuccess, onCreateAccount }: LoginProps): React.JSX.Element {
  const [userNameOrEmail, setUsernameOrEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')

    if (!userNameOrEmail.trim() || !password) {
      setError('Please enter the username/email or password')
      return
    }

    setLoading(true)

    try {
      const user = await window.garageIQ.auth.login({
        usernameOrEmail: userNameOrEmail.trim(),
        password
      })

      setPassword('')
      onLoginSuccess(user)
    } catch {
      setError('Invalid username/email or password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b1220] px-6 py-10 text-[#f1f5f9]">
      <div className="w-full max-w-lg rounded-3xl border border-[#253244] bg-[#151e2b] p-8 shadow-2xl sm:p-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-5 rounded-2xl bg-[#203a40] p-4 text-[#14b8a6]">
            <CarFront size={36} />
          </div>

          <h1 className="text-3xl font-bold tracking-tight">Welcome Back</h1>

          <p className="mt-2 text-base text-[#94a3b8]">Sign in to your GarageIQ account</p>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-6">
          <div className="space-y-2">
            <label htmlFor="login-username" className="block text-sm font-medium text-[#cbd5e1]">
              Username or Email
            </label>

            <input
              id="login-username"
              type="text"
              required
              autoComplete="username"
              autoFocus
              value={userNameOrEmail}
              onChange={(event) => setUsernameOrEmail(event.target.value)}
              placeholder="Enter your username or email"
              className="w-full rounded-xl border border-[#253244] bg-[#0b1220] px-4 py-3 text-sm text-white outline-none transition placeholder:text-[#64748b] focus:border-[#14b8a6] focus:ring-2 focus:ring-[#14b8a6]/20"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="login-password" className="block text-sm font-medium text-[#cbd5e1]">
              Password
            </label>

            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-[#253244] bg-[#0b1220] px-4 py-3 pr-12 text-sm text-white outline-none transition placeholder:text-[#64748b] focus:border-[#14b8a6] focus:ring-2 focus:ring-[#14b8a6]/20"
              />

              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? 'Hide Password' : 'Show Password'}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-3 flex cursor-pointer items-center text-[#94a3b8] transition hover:text-[#14b8a6]"
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-900/70 bg-red-950/30 p-3 text-sm text-red-400"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#14b8a6] px-5 py-3 font-semibold text-[#0b1220] transition-colors hover:bg-[#2dd4bf] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogIn size={19} />
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-8 border-t border-[#253244] pt-6 text-center">
          <p className="text-sm text-[#94a3b8]">Need another account?</p>
          <button
            type="button"
            onClick={onCreateAccount}
            className="mt-2 cursor-pointer text-sm font-semibold text-[#14b8a6] transition hover:text-[#2dd4bf]"
          >
            Create Another Account
          </button>
        </div>
      </div>
    </main>
  )
}

export default Login
