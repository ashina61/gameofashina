import type { BuildingId } from '@/lib/game/engine'
import type { CoastFacing } from '@/lib/asset'
import { cityBuildingImage } from '@/lib/game/city-map/building-art-catalogue'
import { BUILDING_VISUAL_MILESTONES, buildingVisualMilestone, nextBuildingVisualMilestone } from '@/lib/game/city-map/building-visual-milestones'

/** Never label a legacy or partial art family as complete. */
export function BuildingVisualProgress({ id, level, facing }: {
  id: BuildingId
  level: number
  facing?: CoastFacing
}) {
  if (level < 1) return null
  const stages = BUILDING_VISUAL_MILESTONES.map(at => ({
    at, src: cityBuildingImage(id, at, facing),
  }))
  if (new Set(stages.map(stage => stage.src)).size !== BUILDING_VISUAL_MILESTONES.length) return null
  const current = buildingVisualMilestone(level)
  const next = nextBuildingVisualMilestone(level)
  return <details className="building-description">
    <summary>Görsel gelişim · {next ? `sıradaki seviye ${next}` : 'son aşama'}</summary>
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Binanın beş görünümü">
      {stages.map(({ at, src }) => <li key={at} aria-current={current === at ? 'step' : undefined}>
        <figure className="m-0 grid gap-1 text-center">
          <img src={src} alt="" height={84} width={116} loading="lazy" decoding="async" className={`mx-auto h-[84px] w-full object-contain${facing === 'right' ? ' -scale-x-100' : ''}`} />
          <figcaption>Seviye {at}{current === at ? ' · Şu an' : ''}</figcaption>
        </figure>
      </li>)}
    </ol>
  </details>
}
