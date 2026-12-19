import { useState } from 'react'
import { errorMessage } from '../api/client'

export function useAction() {
  const [error, setError] = useState<string>()
  const [message, setMessage] = useState<string>()
  const [pending, setPending] = useState(false)

  async function run(action: () => Promise<void>, success?: string) {
    setError(undefined)
    setMessage(undefined)
    setPending(true)
    try {
      await action()
      setMessage(success)
    } catch (reason) {
      setError(reason instanceof Error && reason.name === 'Error' ? reason.message : errorMessage(reason))
    } finally {
      setPending(false)
    }
  }

  return { error, message, pending, run }
}
