/** Visual progression is independent from building prices, save schema and statistics. */
export const BUILDING_VISUAL_MILESTONES = [1, 5, 10, 15, 20] as const
export type BuildingVisualMilestone = typeof BUILDING_VISUAL_MILESTONES[number]

export function buildingVisualMilestone(level: number): BuildingVisualMilestone {
  for (let i = BUILDING_VISUAL_MILESTONES.length - 1; i > 0; i--) {
    const milestone = BUILDING_VISUAL_MILESTONES[i]
    if (level >= milestone) return milestone
  }
  return 1
}

/** Null above the final design, even if gameplay still allows upgrades. */
export function nextBuildingVisualMilestone(level: number): BuildingVisualMilestone | null {
  return BUILDING_VISUAL_MILESTONES.find(milestone => milestone > level) ?? null
}
