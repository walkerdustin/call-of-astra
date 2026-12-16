// The portable build embeds the same files as the web build. Blob URLs allow
// both paths to share the browser's image, stream and audio decoders.
declare global {
  interface Window {
    __astraFiles?: Record<string, string>
  }
}

export function file(path: string) {
  return window.__astraFiles?.[path] ?? import.meta.env.BASE_URL + path
}
