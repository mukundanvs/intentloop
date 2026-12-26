import { useEffect, useState } from 'react'
import { checkHealth } from './health'

type Status = 'checking' | 'online' | 'offline'

export default function ApiStatus() {
  const [status, setStatus] = useState<Status>('checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    const timeout = setTimeout(() => controller.abort(), 5000)

    checkHealth(controller.signal)
      .then(() => {
        if (active) setStatus('online')
      })
      .catch(() => {
        if (active) setStatus('offline')
      })
      .finally(() => clearTimeout(timeout))

    return () => {
      active = false
      controller.abort()
      clearTimeout(timeout)
    }
  }, [attempt])

  const labels = {
    checking: 'Checking API...',
    online: '● API connected',
    offline: '● API offline',
  }

  return (
    <button
      type="button"
      className={`api-status ${status}`}
      title="Check API connection again"
      onClick={() => {
        setStatus('checking')
        setAttempt(value => value + 1)
      }}
    >
      {labels[status]}
    </button>
  )
}
