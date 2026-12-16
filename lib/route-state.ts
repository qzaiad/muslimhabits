import { useLayoutEffect, useRef, useState } from 'react'

// Next keeps a route you leave mounted but hidden (<Activity>), with all its state. Hiding
// it runs layout-effect cleanups, which is where these hooks hang on.

/** A status message that is gone when the user comes back to the route. */
export function useNotice<T>() {
  const [notice, setNotice] = useState<T | null>(null)
  useLayoutEffect(() => () => setNotice(null), [])
  return [notice, setNotice] as const
}

/** Whether the component is still on screen, for work that finishes later. */
export function useOnScreen() {
  const onScreen = useRef(true)
  useLayoutEffect(() => {
    onScreen.current = true
    return () => {
      onScreen.current = false
    }
  }, [])
  return onScreen
}
