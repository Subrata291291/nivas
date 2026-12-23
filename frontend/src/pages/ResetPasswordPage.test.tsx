import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/types'
import { ResetPasswordPage } from './ResetPasswordPage'

vi.mock('../api/client', () => ({ api: { post: vi.fn() } }))
import { api } from '../api/client'
const postMock = vi.mocked(api.post)

function renderPage(entry = '/reset-password') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/login" element={<div>LOGIN_PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ResetPasswordPage', () => {
  beforeEach(() => { postMock.mockReset(); localStorage.clear(); sessionStorage.clear() })

  it('extracts token and login from URL params', () => {
    renderPage('/reset-password?token=abc123&login=broker1')
    expect(screen.getByLabelText(/Reset token/i)).toHaveValue('abc123')
    expect(screen.getByLabelText(/Email or login/i)).toHaveValue('broker1')
  })

  it('validates missing fields', async () => {
    const user = userEvent.setup()
    renderPage('/reset-password')
    await user.click(screen.getByRole('button', { name: /Update password/i }))
    expect(await screen.findByText(/Enter the reset token/i)).toBeInTheDocument()
    expect(screen.getByText(/Enter your email address or login/i)).toBeInTheDocument()
    expect(postMock).not.toHaveBeenCalled()
  })

  it('submits correct reset confirm payload and shows login link', async () => {
    const user = userEvent.setup()
    postMock.mockResolvedValue({ code: 'nivas_password_reset_ok', message: 'Password has been reset. Please log in again.' })
    renderPage('/reset-password?token=reset-key&email=broker@example.com')

    await user.type(screen.getByLabelText(/^New password$/i), 'Password123')
    await user.type(screen.getByLabelText(/Confirm new password/i), 'Password123')
    await user.click(screen.getByRole('button', { name: /Update password/i }))

    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/broker/password/reset/confirm', {
      token: 'reset-key',
      email: 'broker@example.com',
      new_password: 'Password123',
      new_password_confirmation: 'Password123',
    }))
    expect(await screen.findByText(/Password has been reset/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Continue to sign in/i })).toHaveAttribute('href', '/login')
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('handles invalid token error', async () => {
    const user = userEvent.setup()
    postMock.mockRejectedValue(new ApiError({ message: 'The reset token is invalid or expired.', status: 400, code: 'nivas_invalid_reset_token' }))
    renderPage('/reset-password?token=bad&login=broker1')
    await user.type(screen.getByLabelText(/^New password$/i), 'Password123')
    await user.type(screen.getByLabelText(/Confirm new password/i), 'Password123')
    await user.click(screen.getByRole('button', { name: /Update password/i }))
    expect(await screen.findByText(/invalid or expired/i)).toBeInTheDocument()
  })
})
