const local = require('./local')
const progress = require('./progress')
const { actions, parts, splits, stretchModes, types, intensities, makeSession } = require('./training')
const format = 'what-to-train'
const version = 1
const maxBytes = 12 * 1024 * 1024

function check(ok) {
  if (!ok) throw Error('备份不完整或版本不兼容')
}
function validObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value)
}
function cleanSettings(raw) {
  check(validObject(raw))
  const settings = {}
  if (raw.progress !== undefined) settings.progress = progress.clean(raw.progress)
  if (raw.profile !== undefined) {
    check(validObject(raw.profile))
    const { name, gym, split } = raw.profile
    check(typeof name === 'string' && name.trim() && Array.from(name).length <= 16)
    check(typeof gym === 'string' && Array.from(gym).length <= 24 && splits.includes(split))
    settings.profile = { name, gym, split }
  }
  if (raw.part !== undefined) {
    check(parts.some(p => p.key === raw.part))
    settings.part = raw.part
  }
  if (raw.mode !== undefined) {
    check(stretchModes.some(m => m.key === raw.mode))
    settings.mode = raw.mode
  }
  if (raw.favorites !== undefined) {
    check(Array.isArray(raw.favorites))
    const favorites = raw.favorites.map(id => {
      check(typeof id === 'string' && Object.prototype.hasOwnProperty.call(actions,id))
      return actions[id].key
    })
    settings.favorites = Array.from(new Set(favorites))
  }
  return settings
}
function cleanSession(session) {
  check(validObject(session))
  const { id, time, items, part, minutes, cardio } = session
  check(typeof id === 'string' && /^\d{1,16}$/.test(id))
  check(Number.isSafeInteger(time) && time > 0 && time < 253402300800000)
  check(parts.some(p => p.key === part) && Number.isSafeInteger(minutes))
  check(validObject(cardio) && typeof cardio.done === 'boolean')
  check(Number.isSafeInteger(cardio.minutes) && types.includes(cardio.type) && intensities.includes(cardio.intensity))
  check(Array.isArray(items) && items.length <= Object.keys(actions).length)
  const seen = new Set()
  // 只接收本版本已知的动作和训练字段，名称、日期与汇总值根据本机动作库重建。
  const groups = items.map(item => {
    check(validObject(item) && typeof item.id === 'string' && Object.prototype.hasOwnProperty.call(actions,item.id))
    const action = actions[item.id]
    check(!seen.has(action.key) && action.phase === item.phase)
    seen.add(action.key)
    const { sets, reps, weight } = item
    check(Number.isSafeInteger(sets) && Number.isSafeInteger(reps))
    check(typeof weight === 'number' || (typeof weight === 'string' && weight.length <= 6))
    return { rows:[{ id:action.id, phase:action.phase, done:true, weight, sets, reps, name:action.name }] }
  })
  return makeSession({ id, part, minutes, groups, cardio:{
    done:cardio.done, minutes:cardio.minutes, type:cardio.type, intensity:cardio.intensity
  } },time)
}
function encode() {
  return JSON.stringify({ format, version, createdAt:Date.now(), ...local.snapshot() })
}
function decode(text) {
  check(typeof text === 'string' && text.length <= maxBytes)
  const data = JSON.parse(text)
  check(validObject(data) && data.format === format && data.version === version && Array.isArray(data.history))
  const settings = cleanSettings(data.settings)
  const history = data.history.map(cleanSession)
  check(new Set(history.map(row => row.id)).size === history.length)
  return { history, settings }
}
function preview(data) {
  const index = local.open()
  const known = new Set()
  for (const m of Object.values(index.months)) m.ids.forEach(id => known.add(id))
  const newRows = data.history.filter(row => !known.has(row.id)).length
  const existing = index.settings.favorites || []
  const newFavorites = (data.settings.favorites || []).filter(id => !existing.includes(id)).length
  const newProgress = progress.merge(index.settings.progress,data.settings.progress).added
  return { newRows, newFavorites, newProgress, skipped:data.history.length - newRows }
}
module.exports = { encode, decode, preview, maxBytes }
