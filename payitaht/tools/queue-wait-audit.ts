import { paceAudit } from '../lib/game/pace-audit'
for (const p of ['gunde1', 'gunde3', 'aktif'] as const) console.log(p, JSON.stringify(paceAudit(p)))
