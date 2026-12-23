import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../api/types'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './AuthContext'

vi.mock('../../../api/client', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
  setNonceGetter: vi.fn(),
  setNonceRefresher: vi.fn(),
}))

import { api } from '../../../api/client'

const getMock = vi.mocked(api.get)
const postMock = vi.mocked(api.post)

function Probe() {
  const { status, profile, nonce, error, login, logout } = useAuth()
  return (
    <div>
      <div data-testid="status">{status}</div>
      <div data-testid="email">{String((profile as { email?: string } | null)?.email || '')}</div>
      <div data-testid="nonce">{nonce || ''}</div>
      <div data-testid="error">{error || ''}</div>
      <button onClick={() => void login('broker@example.com', 'Password123').catch(() => {})}>login</button>
      <button onClick={() => void logout().catch(() => {})}>logout</button>
    </div>
  )
}

describe('AuthProvider', () => {
  beforeEach(() => {
    getMock.mockReset()
    postMock.mockReset()
  })

  it('bootstraps unauthenticated when nonce bootstrap returns 401', async () => {
    getMock.mockRejectedValueOnce(new ApiError({ message: 'Unauthorized', status: 401, code: 'nivas_unauthorized' }))

    render(<AuthProvider><Probe /></AuthProvider>)

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'))
    expect(getMock).toHaveBeenNthCalledWith(1, '/broker/auth/nonce', { signal: undefined, nonce: null })
    expect(getMock).toHaveBeenCalledTimes(1)
  })

  it('restores session: nonce bootstrap then /broker/me', async () => {
    getMock
      .mockResolvedValueOnce({ code: 'nivas_rest_nonce', message: 'ok', data: { rest_nonce: 'fresh-nonce' } })
      .mockResolvedValueOnce({ code: 'nivas_broker_me', message: 'ok', data: { profile: { email: 'broker@example.com' } } })

    render(<AuthProvider><Probe /></AuthProvider>)

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))
    expect(screen.getByTestId('email')).toHaveTextContent('broker@example.com')
    expect(screen.getByTestId('nonce')).toHaveTextContent('fresh-nonce')
    expect(getMock).toHaveBeenNthCalledWith(1, '/broker/auth/nonce', { signal: undefined, nonce: null })
    expect(getMock).toHaveBeenNthCalledWith(2, '/broker/me')
  })

  it('login stores nonce and profile in memory (no nonce required)', async () => {
    const user = userEvent.setup()
    getMock.mockRejectedValueOnce(new ApiError({ message: 'Unauthorized', status: 401, code: 'nivas_unauthorized' }))
    postMock.mockResolvedValueOnce({ code: 'nivas_login_ok', message: 'ok', data: { rest_nonce: 'login-nonce', profile: { email: 'broker@example.com' } } })

    render(<AuthProvider><Probe /></AuthProvider>)
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'))

    await user.click(screen.getByRole('button', { name: 'login' }))

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))
    expect(screen.getByTestId('nonce')).toHaveTextContent('login-nonce')
    expect(postMock).toHaveBeenCalledWith('/broker/auth/login', { identifier: 'broker@example.com', password: 'Password123' }, { signal: undefined, nonce: null })
  })

  it('logout sends nonce and clears state on success', async () => {
    const user = userEvent.setup()
    getMock.mockRejectedValueOnce(new ApiError({ message: 'Unauthorized', status: 401, code: 'nivas_unauthorized' }))
    postMock
      .mockResolvedValueOnce({ code: 'nivas_login_ok', message: 'ok', data: { rest_nonce: 'login-nonce', profile: { email: 'broker@example.com' } } })
      .mockResolvedValueOnce({ code: 'nivas_logout_ok', message: 'ok' })

    render(<AuthProvider><Probe /></AuthProvider>)
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'))
    await user.click(screen.getByRole('button', { name: 'login' }))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))

    await user.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'))
    expect(postMock).toHaveBeenLastCalledWith('/broker/auth/logout', undefined, { nonce: 'login-nonce' })
  })
})
