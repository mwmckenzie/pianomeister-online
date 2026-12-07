/** What the planner reads of a note (milestone 11.5): its key and written span. */
export interface PlannerNote {
  readonly midi: number
  readonly startTick: number
  readonly endTick: number
}
