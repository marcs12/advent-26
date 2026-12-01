import { useEffect, useState } from 'react'
import { PREVIEW_PATTERN } from '../config'

const check = () => PREVIEW_PATTERN.test(window.location.hash + window.location.search)

/** True when the URL has #marc-preview — updates without a reload. */
export function usePreview() {
  const [preview, setPreview] = useState(check)

  useEffect(() => {
    const update = () => setPreview(check())
    window.addEventListener('hashchange', update)
    window.addEventListener('popstate', update)
    return () => {
      window.removeEventListener('hashchange', update)
      window.removeEventListener('popstate', update)
    }
  }, [])

  return preview
}
