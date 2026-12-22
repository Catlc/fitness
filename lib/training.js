const { plans, partOrder, warmupActions, stretchActions, stretchParts, stretchModes, getRecommendedStretches } = require('../data/plans')
const parts = partOrder.map(key => ({ key, label: plans[key].label }))
const splits = ['全身训练','上下肢二分化','推拉腿三分化','四分化','自定义']
const types = ['坡度走','椭圆机','动感单车','慢跑','划船机']
const intensities = ['低强度','中低强度','中等强度','高强度间歇']
const warmups = {
  chest: ['warm-band', 'warm-push'], back: ['warm-pull', 'warm-band'],
  legs: ['warm-leg', 'warm-band'], full: ['warm-leg', 'warm-push']
}
const phases = [
  { key: 'warmup', label: '热身动作', hint: '先激活目标肌群' },
  { key: 'formal', label: '正式动作', hint: '按自己的节奏完成' },
  { key: 'stretch', label: '练后拉伸', hint: '放松今天练过的部位' }
]
const actions = {}
const library = []
function register(item, phase, part) {
  const canonical = library.find(a => a.name === item.name)
  const key = canonical ? canonical.id : item.id
  const unit = String(item.reps).includes('秒') ? '秒' : '次'
  const stretch = phase === 'stretch'
  const modeLabel = item.mode === 'partner' ? '双人' : '单人'
  const entry = {
    ...item, key, phase, unit, modeLabel, part: item.part || part,
    muscleGroup: key === 'full-plank' ? '核心' : canonical ? canonical.muscleGroup : (plans[part] || {}).label || '',
    image: '/assets/' + key + '.gif',
    note: stretch ? modeLabel + ' · ' + (item.sides === 2 ? '两侧分别做' : '双侧一起做') : item.equipment,
    target: item.sets + ' 组 × ' + item.reps + (unit === '次' ? ' 次' : '') + (item.sides === 2 ? ' / 侧' : '')
  }
  actions[entry.id] = entry
  if (!canonical) library.push(entry)
}
warmupActions.forEach(a => register(a, 'warmup', ''))
partOrder.forEach(part => plans[part].items.forEach(a => register(a, 'formal', part)))
stretchActions.forEach(a => register(a, 'stretch', a.part))
function getPlan(part, mode) {
  const plan = plans[part]
  const groups = [
    warmups[part].map(id => actions[id]),
    plan.items.map(a => actions[a.id]),
    getRecommendedStretches(part, mode).map(a => actions[a.id])
  ]
  return { ...plan, groups: phases.map((phase, i) => ({ ...phase, rows: groups[i] })),
    fallback: groups[2].some(item => item.mode !== mode) }
}
function filterLibrary(filters, favorites) {
  const { phase, part, mode, equipment, search, onlyFavorites } = filters
  const query = (search || '').trim().toLowerCase()
  return library.filter(a => {
    if (phase !== a.phase || (onlyFavorites && !favorites.includes(a.key))) return false
    if (part && phase === 'formal' && !plans[part].items.some(row => row.name === a.name)) return false
    if (phase === 'stretch' && ((mode && a.mode !== mode) || (part && a.part !== part))) return false
    if (phase !== 'stretch' && equipment) {
      if (equipment === '器械' ? /徒手|弹力带|哑铃|瑜伽垫/.test(a.equipment) : !a.equipment.includes(equipment)) return false
    }
    return (a.name + a.muscles + a.equipment + a.muscleGroup + a.note).toLowerCase().includes(query)
  }).map(a => ({ ...a, favorite: favorites.includes(a.key) }))
}
function toRow(a) {
  return {
    id: a.id, key: a.key, phase: a.phase, name: a.name, image: a.image, note: a.note,
    unit: a.unit, sides: a.sides || 1, done: a.phase !== 'stretch',
    weight: a.weight || '', reps: a.seconds || parseInt(a.reps, 10), sets: a.sets
  }
}
function createGroups(part, mode) {
  return getPlan(part, mode).groups.map(g => ({
    key: g.key, label: g.label, rows: g.rows.map(toRow), count: g.key === 'stretch' ? 0 : g.rows.length
  }))
}
function estimate(groups, cardio, part) {
  const plan = plans[part]
  const plannedSets = plan.items.reduce((n,a) => n+a.sets, 0) + 4
  let sets = 0
  let seconds = 0
  groups.forEach(g => g.rows.filter(r => r.done).forEach(r => {
    if (g.key === 'stretch') seconds += Number(r.reps)*Number(r.sets)*r.sides
    else sets += Number(r.sets)
  }))
  return Math.round(plan.time*sets/plannedSets + (cardio.done ? Number(cardio.minutes) : 0) + seconds/60)
}
const positive = value => Number.isInteger(Number(value)) && Number(value) > 0
function makeSession(form, time) {
  const { groups, cardio, part, minutes, id } = form
  const items = []
  for (const group of groups) {
    for (const row of group.rows) {
      if (!row.done) continue
      if (!positive(row.reps) || !positive(row.sets)) throw Error(row.name + '的次数或秒数、组数需为正整数')
      if (row.weight !== '' && (!Number.isFinite(Number(row.weight)) || Number(row.weight) < 0)) throw Error(row.name + '的重量无效')
      items.push({ id:row.id, phase:row.phase, weight:row.weight, reps:Number(row.reps), sets:Number(row.sets) })
    }
  }
  if (!items.length && !cardio.done) throw Error('请至少选择一项已完成的训练')
  if (cardio.done && !positive(cardio.minutes)) throw Error('请填写有效的有氧时长')
  if (!positive(minutes)) throw Error('请填写本次训练的总时长')
  const date = new Date(time)
  const label = items.length ? plans[part].label : '有氧'
  return { id, time, date: (date.getMonth()+1)+' 月 '+date.getDate()+' 日', part, label, minutes:Number(minutes),
    items, sets:items.reduce((n,row) => n+row.sets,0), cardio:{ ...cardio, minutes:cardio.done ? Number(cardio.minutes) : 0 } }
}
function summarize(session) {
  const groups = phases.map(phase => {
    const rows = session.items.filter(row => row.phase === phase.key).map(row => {
      const action = actions[row.id]
      const weight = row.weight !== '' ? row.weight+' kg × ' : ''
      const value = weight + row.reps + ' ' + action.unit + (action.sides === 2 ? '/侧' : '') + ' × ' + row.sets + ' 组'
      return { ...row, name:action.name, note:phase.key === 'stretch' ? action.note : '', value }
    })
    return { ...phase, rows }
  }).filter(g => g.rows.length)
  if (session.cardio.done) {
    const { type,minutes,intensity } = session.cardio
    groups.push({ key:'cardio', label:'练后有氧', rows:[{ id:'cardio', name:type, value:minutes+' 分钟 · '+intensity }] })
  }
  return groups
}
module.exports = { parts, plans, phases, splits, types, intensities, stretchModes, stretchParts, library, actions, getPlan, filterLibrary, toRow, createGroups, estimate, makeSession, summarize }
