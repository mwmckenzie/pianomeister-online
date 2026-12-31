/** One mark of a chart as its key draws it. */
export interface KeyShape {
  readonly form:
    | 'dot'
    | 'ring'
    | 'diamond'
    | 'arrow'
    | 'arrowDown'
    | 'middle'
    | 'line'
    | 'dash'
    | 'bar'
    | 'block'
    | 'outline'
    | 'limit'
    | 'note'
  readonly colour: string
  readonly opacity?: number
}

/** A chart's mark or colour in words. */
export interface KeyItem {
  readonly shapes: readonly KeyShape[]
  readonly text: string
}
