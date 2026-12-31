let context: CanvasRenderingContext2D | null | undefined

/** How wide a text is drawn in the app's font, px: for fitting it into a drawing's box. */
export function textWidth(text: string, size: number): number {
  if (context === undefined) context = document.createElement('canvas').getContext('2d')
  if (context === null) return text.length * size * 0.6
  context.font = `${size}px ${getComputedStyle(document.body).fontFamily}`
  return context.measureText(text).width
}
