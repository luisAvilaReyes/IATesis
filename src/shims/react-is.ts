import { Fragment } from 'react'

/** Minimal shim for recharts — only isFragment is required */
export function isFragment(object: unknown): boolean {
  return (
    typeof object === 'object' &&
    object !== null &&
    (object as { type?: unknown }).type === Fragment
  )
}
