import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkHealth, isHealthy } from './health'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('health response validation', () => {
  it('accepts the IntentLoop health response', () => {
    expect(isHealthy({
      status: 'ok',
      service: 'intentloop',
    })).toBe(true)
  })

  it('rejects invalid responses', () => {
    expect(isHealthy(null)).toBe(false)
    expect(isHealthy({ status: 'ok' })).toBe(false)
    expect(isHealthy({
      status: 'ok',
      service: 'other',
    })).toBe(false)
  })
})

describe('API health client', () => {
  it('accepts a successful health request', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        status: 'ok',
        service: 'intentloop',
      }), { status: 200 }),
    ))

    await expect(checkHealth()).resolves.toBeUndefined()
  })

  it('rejects a server error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response('', { status: 503 }),
    ))

    await expect(checkHealth()).rejects.toThrow('HTTP 503')
  })

  it('rejects an unexpected response body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'unknown' }), {
        status: 200,
      }),
    ))

    await expect(checkHealth()).rejects.toThrow(
      'Unexpected API health response',
    )
  })
})
