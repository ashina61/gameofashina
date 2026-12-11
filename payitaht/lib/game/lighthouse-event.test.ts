import assert from 'node:assert/strict'
import test from 'node:test'
import { acceptProposal, declineProposal, LIGHTHOUSE_COST, MAX_PROPOSALS } from './ai'
import { advanceEmpire, initialEmpire, parseEmpire } from './empire'
import { claimMilestone, milestoneDone, milestonesFor } from './milestones'
import { peek } from './rivals'

const H = 3600_000, START = Date.UTC(2026, 11, 1)
function fixture(standard = true, colony = true) {
  const e = initialEmpire(START, standard ? 'standard-1x' : undefined)
  if (colony) e.cities.push({ ...structuredClone(e.cities[0]), id: 'city-2', name: 'Deneme kolonisi', islandId: 'zeytin' })
  return e
}
function findRepair() {
  let e = fixture()
  for (let i = 1; i <= 336; i++) {
    const at = START + i * H
    e = advanceEmpire(e, at)
    const p = e.world?.proposals?.find(x => x.kind === 'onarim')
    if (p) return { e: parseEmpire(JSON.stringify(e)), at, p }
  }
  throw Error('No natural repair offer in the 14-day normal-pace seed.')
}

test('a real 1× civilian event branches by explicit support, survives saves and pays only one small nişan', () => {
  const { e, p, at } = findRepair(), g = e.cities[0].game
  const m = milestonesFor(e).find(x => x.id === 'lighthouse')!
  const st = e.world!.stories!.find(x => x.kind === 'fener')!
  const before = g.resources.gold, relation = peek(e, p.rivalId).relation
  assert.equal(p.until - p.time, 24 * H)
  assert.equal(p.want?.amount, LIGHTHOUSE_COST)
  assert.equal(st.next, p.until)
  assert.equal(milestoneDone(e, m), false)
  assert.match(claimMilestone(e, m.id, at)!, /henüz/)
  const paid = acceptProposal(e, p.id, at)
  assert.equal(paid.error, undefined)
  const saved = parseEmpire(JSON.stringify(paid.empire)), financed = saved.world!.stories!.find(x => x.id === st.id)!
  assert.equal(saved.cities[0].game.resources.gold, before - LIGHTHOUSE_COST)
  assert.equal(g.resources.gold, before)
  assert.equal(peek(saved, p.rivalId).relation, relation + 5)
  assert.equal(financed.funded, true)
  assert.equal(financed.next, at + 6 * H)
  assert.equal(milestoneDone(saved, m), false)
  assert.equal(milestoneDone(advanceEmpire(saved, financed.next - 1), m), false)
  const repeat = acceptProposal(saved, p.id, at)
  assert.ok(repeat.error)
  assert.equal(repeat.empire.cities[0].game.resources.gold, before - LIGHTHOUSE_COST)
  const done = parseEmpire(JSON.stringify(advanceEmpire(saved, financed.next)))
  assert.equal(milestoneDone(done, m), true)
  assert.ok(done.world!.news?.some(n => n.story?.id === st.id && n.story.step === 3 && /Desteğinle/.test(n.text)))
  const knowledge = done.cities[0].game.resources.knowledge
  const gold = done.cities[0].game.resources.gold
  assert.equal(claimMilestone(done, m.id, financed.next), undefined)
  assert.equal(done.cities[0].game.resources.knowledge, knowledge + 60)
  assert.equal(done.cities[0].game.resources.gold, gold)
  assert.match(claimMilestone(parseEmpire(JSON.stringify(done)), m.id, financed.next)!, /zaten/)
})

test('no-money, declining and expiry cannot fund the repair or unlock its nişan', () => {
  const { e, p, at } = findRepair(), m = milestonesFor(e).find(x => x.id === 'lighthouse')!
  const st = e.world!.stories!.find(x => x.kind === 'fener')!
  const poor = structuredClone(e)
  poor.cities[0].game.resources.gold = LIGHTHOUSE_COST - 1
  const refused = acceptProposal(poor, p.id, at)
  assert.match(refused.error!, /200 akçe gerekli/)
  assert.equal(refused.empire.cities[0].game.resources.gold, LIGHTHOUSE_COST - 1)
  assert.ok(refused.empire.world?.proposals?.some(x => x.id === p.id))
  const no = declineProposal(e, p.id, at).empire
  assert.equal(peek(no, p.rivalId).relation, peek(e, p.rivalId).relation)
  assert.equal(no.cities[0].game.resources.gold, e.cities[0].game.resources.gold)
  const expired = acceptProposal(e, p.id, p.until)
  assert.ok(expired.error)
  for (const ended of [expired.empire, advanceEmpire(no, p.until)]) {
    assert.equal(milestoneDone(ended, m), false)
    assert.ok(ended.world?.news?.some(n => n.story?.id === st.id && n.story.step === 3 && /kendi bütçesiyle/.test(n.text)))
  }
  let open = e
  for (let i = 1; i < 24; i++) {
    open = advanceEmpire(open, at + i * H)
    assert.ok(open.world?.proposals?.some(x => x.id === p.id))
    assert.ok(open.world!.proposals!.length <= MAX_PROPOSALS)
  }
})

test('the lighthouse is not in legacy or the single-city new-player story pool, and malformed references fail closed', () => {
  for (const [standard, colony] of [[false, true], [true, false]]) {
    let e = fixture(standard, colony)
    assert.equal(milestonesFor(e).some(m => m.id === 'lighthouse'), standard)
    for (let i = 1; i <= 336; i++) {
      e = advanceEmpire(e, START + i * H)
      assert.ok(!e.world?.stories?.some(s => s.kind === 'fener'))
      assert.ok(!e.world?.proposals?.some(p => p.kind === 'onarim'))
    }
  }
  const { e, p } = findRepair()
  const bad = structuredClone(e)
  bad.world!.proposals!.find(x => x.id === p.id)!.want!.amount++
  assert.throws(() => parseEmpire(JSON.stringify(bad)), /Dünya kaydı okunamadı/)
})
