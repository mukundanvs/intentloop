export function isHealthy(data: unknown): boolean {
  if (typeof data !== 'object' || data === null) {
    return false
  }

  const response = data as Record<string, unknown>

  return response.status === 'ok'
    && response.service === 'intentloop'
}

export async function checkHealth(signal?: AbortSignal): Promise<void> {
  const response = await fetch('/api/health', { signal })

  if (!response.ok) {
    throw new Error(`API returned HTTP ${response.status}`)
  }

  const data: unknown = await response.json()

  if (!isHealthy(data)) {
    throw new Error('Unexpected API health response')
  }
}
