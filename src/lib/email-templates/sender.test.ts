import { describe, expect, it, vi } from 'vitest'
import { createAuthEmailHandler } from '@lovable.dev/email-js'

const route = vi.hoisted(() => ({
  post: undefined as undefined | ((args: { request: Request }) => Promise<Response>),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: {
    server: { handlers: { POST: (args: { request: Request }) => Promise<Response> } },
  }) => {
    route.post = options.server.handlers.POST
    return options
  },
}))

vi.mock('@lovable.dev/email-js', () => ({
  createAuthEmailHandler: vi.fn(() => async () => new Response(null, { status: 200 })),
}))

import '@/routes/lovable/email/auth/webhook'

describe('authentication email sender', () => {
  it('uses the requested root-domain address without changing delivery or replies', async () => {
    if (!route.post) throw new Error('Auth email POST handler is missing')
    await route.post({ request: new Request('https://stagecueshow.com/lovable/email/auth/webhook', { method: 'POST' }) })
    const options = vi.mocked(createAuthEmailHandler).mock.calls[0]?.[0]
    expect(options?.from).toEqual({ name: 'StageCueShow', address: 'noreply@stagecueshow.com' })
    expect(options?.senderDomain).toBe('notify.stagecueshow.com')
    expect(options?.replyTo).toBe('contact@stagecueshow.com')
    expect(Object.keys(options?.emails ?? {}).sort()).toEqual([
      'email_change', 'invite', 'magiclink', 'reauthentication', 'recovery', 'signup',
    ])
  })
})