import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/types'
import { ForgotPasswordPage } from './ForgotPasswordPage'

vi.mock('../api/client', () => ({ api: { post: vi.fn() } }))
import { api } from '../api/client'
const postMock = vi.mocked(api.post)

describe('ForgotPasswordPage', () => {
  beforeEach(() => { postMock.mockReset() })

  it('validates email and submits reset request', async () => {
    const user = userEvent.setup()
    postMock.mockResolvedValue({ code: 'nivas_password_reset_requested', message: 'If the account is eligible, a password reset email will be sent.' })
    render(<MemoryRouter><ForgotPasswordPage /></MemoryRouter>)

    await user.click(screen.getByRole('button', { name: /Send reset link/i }))
    expect(await screen.findByText(/Enter your email address/i)).toBeInTheDocument()
    expect(postMock).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/Registered email address/i), 'broker@example.com')
    await user.click(screen.getByRole('button', { name: /Send reset link/i }))

    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/broker/password/reset/request', { email: 'broker@example.com' }))
    expect(await screen.findByText(/password reset email will be sent/i)).toBeInTheDocument()
  })

  it('handles rate limit and network errors', async () => {
    const user = userEvent.setup()
    postMock.mockRejectedValueOnce(new ApiError({ message: 'Too many requests', status: 429, code: 'nivas_rate_limited' }))
    render(<MemoryRouter><ForgotPasswordPage /></MemoryRouter>)
    await user.type(screen.getByLabelText(/Registered email address/i), 'broker@example.com')
    await user.click(screen.getByRole('button', { name: /Send reset link/i }))
    expect(await screen.findByText(/Too many requests/i)).toBeInTheDocument()

    postMock.mockRejectedValueOnce(new ApiError({ message: 'Network error. Please check your connection and try again.', status: 0, code: 'nivas_network_error', isNetworkError: true }))
    await user.click(screen.getByRole('button', { name: /Send reset link/i }))
    expect(await screen.findByText(/Network error/i)).toBeInTheDocument()
  })
})
