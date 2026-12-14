/// <reference types="vite/client" />
import type { Api } from '@shared/types'

declare global {
  interface Window {
    api: Api
  }
}

declare module '*.mp4' {
  const src: string
  export default src
}

export {}
