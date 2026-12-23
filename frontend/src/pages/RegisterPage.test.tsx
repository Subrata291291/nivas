import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/types'
import { RegisterPage } from './RegisterPage'

vi.mock('../api/client', () => ({
  api: {
    post: vi.fn(),
  },
}))

import { api } from '../api/client'

const postMock = vi.mocked(api.post)

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<div>VERIFY_EMAIL_PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function fillValidBrokerForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Agency name/i), 'Nivas Realty')
  await user.type(screen.getByLabelText(/Office address/i), 'Bhubaneswar, Odisha')
  await user.type(screen.getByLabelText(/Email address/i), 'broker@example.com')
  await user.type(screen.getByLabelText(/Mobile number/i), '9876543210')
  await user.type(screen.getByLabelText(/^Password$/i), 'Password123')
  await user.type(screen.getByLabelText(/Confirm password/i), 'Password123')
  await user.click(screen.getByLabelText(/I agree to the/i))
}

describe('RegisterPage', () => {
  beforeEach(() => {
    postMock.mockReset()
  })

  it('renders broker registration form and preserves buyer/seller options', () => {
    renderRegister()
    expect(screen.getByRole('heading', { name: /Create your Nivas account/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Buyer' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Seller / Owner' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Broker / Agent' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Create account/i })).toBeEnabled()
  })

  it('buyer selection does not call broker endpoint and shows unavailable state', async () => {
    const user = userEvent.setup()
    renderRegister()

    await user.click(screen.getByRole('radio', { name: 'Buyer' }))
    const submit = screen.getByRole('button', { name: /Registration unavailable/i })
    expect(submit).toBeDisabled()
    expect(screen.getByText(/Buyer registration is not available yet/i)).toBeInTheDocument()
    expect(postMock).not.toHaveBeenCalled()
  })

  it('seller selection does not call broker endpoint', async () => {
    const user = userEvent.setup()
    renderRegister()

    await user.click(screen.getByRole('radio', { name: 'Seller / Owner' }))
    expect(screen.getByRole('button', { name: /Registration unavailable/i })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /Registration unavailable/i }))
    expect(postMock).not.toHaveBeenCalled()
  })

  it('validates required fields and terms acceptance', async () => {
    const user = userEvent.setup()
    renderRegister()

    await user.click(screen.getByRole('button', { name: /Create account/i }))

    expect(await screen.findByText(/Enter your agency or full name/i)).toBeInTheDocument()
    expect(screen.getByText(/Enter your office address/i)).toBeInTheDocument()
    expect(screen.getByText(/Enter your email address/i)).toBeInTheDocument()
    expect(screen.getByText(/Enter your mobile number/i)).toBeInTheDocument()
    expect(screen.getByText(/Create a password/i)).toBeInTheDocument()
    expect(screen.getByText(/You must agree to the terms to continue/i)).toBeInTheDocument()
    expect(postMock).not.toHaveBeenCalled()
  })

  it('validates invalid email, invalid phone and password mismatch', async () => {
    const user = userEvent.setup()
    renderRegister()

    await user.type(screen.getByLabelText(/Agency name/i), 'Nivas Realty')
    await user.type(screen.getByLabelText(/Office address/i), 'Bhubaneswar')
    await user.type(screen.getByLabelText(/Email address/i), 'bad-email')
    await user.type(screen.getByLabelText(/Mobile number/i), '123')
    await user.type(screen.getByLabelText(/^Password$/i), 'Password123')
    await user.type(screen.getByLabelText(/Confirm password/i), 'Password124')
    await user.click(screen.getByLabelText(/I agree to the/i))
    await user.click(screen.getByRole('button', { name: /Create account/i }))

    expect(await screen.findByText(/Enter a valid email address/i)).toBeInTheDocument()
    expect(screen.getByText(/Enter a valid mobile number/i)).toBeInTheDocument()
    expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument()
    expect(postMock).not.toHaveBeenCalled()
  })

  it('submits correct broker registration payload with approved terms_version v1', async () => {
    const user = userEvent.setup()
    postMock.mockResolvedValue({ code: 'nivas_registration_pending_verification', message: 'Registration received.' })
    renderRegister()

    await fillValidBrokerForm(user)
    await user.click(screen.getByRole('button', { name: /Create account/i }))

    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1))
    expect(postMock).toHaveBeenCalledWith('/broker/register', {
      email: 'broker@example.com',
      phone: '9876543210',
      password: 'Password123',
      password_confirmation: 'Password123',
      agency_name: 'Nivas Realty',
      office_address: 'Bhubaneswar, Odisha',
      accepted_terms: true,
      terms_version: 'v1',
    })
    expect(await screen.findByText('VERIFY_EMAIL_PAGE')).toBeInTheDocument()
  })

  it('prevents duplicate submission while request is in flight', async () => {
    const user = userEvent.setup()
    let resolvePost!: (value: unknown) => void
    postMock.mockImplementation(() => new Promise((resolve) => { resolvePost = resolve }))
    renderRegister()

    await fillValidBrokerForm(user)
    const submit = screen.getByRole('button', { name: /Create account/i })
    await user.click(submit)
    expect(screen.getByRole('button', { name: /Creating account/i })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /Creating account/i }))
    expect(postMock).toHaveBeenCalledTimes(1)

    resolvePost({ code: 'nivas_registration_pending_verification', message: 'ok' })
    await screen.findByText('VERIFY_EMAIL_PAGE')
  })

  it('shows backend duplicate email error', async () => {
    const user = userEvent.setup()
    postMock.mockRejectedValue(new ApiError({ message: 'Registration could not be completed with the provided details.', status: 409, code: 'nivas_email_unavailable' }))
    renderRegister()

    await fillValidBrokerForm(user)
    await user.click(screen.getByRole('button', { name: /Create account/i }))

    expect(await screen.findByText(/Registration could not be completed with the provided details/i)).toBeInTheDocument()
  })

  it('shows backend rate limit and network errors', async () => {
    const user = userEvent.setup()
    postMock.mockRejectedValueOnce(new ApiError({ message: 'Too many requests.', status: 429, code: 'nivas_rate_limited' }))
    renderRegister()

    await fillValidBrokerForm(user)
    await user.click(screen.getByRole('button', { name: /Create account/i }))
    expect(await screen.findByText(/Too many registration attempts/i)).toBeInTheDocument()

    postMock.mockRejectedValueOnce(new ApiError({ message: 'Network error. Please check your connection and try again.', status: 0, code: 'nivas_network_error', isNetworkError: true }))
    await user.click(screen.getByRole('button', { name: /Create account/i }))
    expect(await screen.findByText(/Network error/i)).toBeInTheDocument()
  })
})
