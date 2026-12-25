const progress = require('./progress')
// 索引记录每月当前使用的副本。所有新副本写好后，最后一次写入才切换索引。
const prefix = 'what-to-train:v2:'
const indexKey = prefix + 'index'
const legacy = 'what-to-train:v1:'
const settingsKeys = ['profile', 'favorites', 'part', 'mode']
const monthKey = (month, slot) => prefix + 'history:' + month + ':' + slot

function monthOf(time) {
  const d = new Date(time)
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2)
}
function groupByMonth(rows) {
  const groups = {}
  for (const row of rows) {
    const month = monthOf(row.time)
    if (!groups[month]) groups[month] = []
    groups[month].push(row)
  }
  return groups
}
function removeUnused(key) {
  // 清理失败不影响已提交的数据。
  try { wx.removeStorageSync(key) } catch (e) { /* 后续写入可复用此位置 */ }
}
function checkRows(rows, ids) {
  if (!Array.isArray(rows) || rows.length !== ids.length ||
      rows.some((row,i) => !row || row.id !== ids[i])) {
    throw Error('训练记录读取不完整')
  }
  return rows
}
function commit(index, changes, settings) {
  if (index.pending) throw Error('旧记录尚未迁移')
  const next = { settings, months:{ ...index.months }, revision:(index.revision || 0) + 1 }
  const staged = []
  const obsolete = []
  try {
    for (const month of Object.keys(changes)) {
      const old = index.months[month]
      if (old) obsolete.push(monthKey(month,old.slot))
      const rows = changes[month].slice().sort((a,b) => b.time - a.time)
      if (!rows.length) {
        delete next.months[month]
        continue
      }
      const slot = old ? 1 - old.slot : 0
      const key = monthKey(month,slot)
      const ids = rows.map(row => row.id)
      staged.push(key)
      wx.setStorageSync(key,rows)
      checkRows(wx.getStorageSync(key),ids)
      next.months[month] = { slot, ids }
    }
    wx.setStorageSync(indexKey,next)
  } catch (err) {
    staged.forEach(removeUnused)
    throw err
  }
  // 未能确认索引时保留两份数据，避免误删仍在使用的副本。
  const saved = wx.getStorageSync(indexKey)
  if (!saved || saved.revision !== next.revision) throw Error('写入索引失败')
  obsolete.forEach(removeUnused)
  return next
}

function open() {
  const current = wx.getStorageSync(indexKey)
  if (current) {
    if (!current.months || !current.settings) throw Error('本机数据索引异常')
    return current
  }
  const settings = {}
  for (const key of settingsKeys) {
    const saved = wx.getStorageSync(legacy + key)
    if (saved !== '' && saved != null) settings[key] = saved
  }
  const rows = wx.getStorageSync(legacy + 'history') || []
  const empty = { settings, months:{} }
  if (!Array.isArray(rows)) throw Error('旧训练记录格式异常')
  if (!rows.length && !Object.keys(settings).length) return empty
  const groups = groupByMonth(rows)
  try {
    const migrated = commit(empty,groups,settings)
    for (const key of [...Object.keys(settings),'history']) removeUnused(legacy + key)
    return migrated
  } catch (error) {
    // 空间不足也要能阅读和导出旧记录，下一次再尝试迁移。
    const months = {}
    for (const m of Object.keys(groups)) {
      groups[m].sort((a,b) => b.time-a.time)
      months[m] = { ids:groups[m].map(s => s.id) }
    }
    return { settings, months, pending:groups }
  }
}

function getMonth(index,month) {
  const ref = index.months[month]
  if (!ref) return []
  if (index.pending) return index.pending[month]
  return checkRows(wx.getStorageSync(monthKey(month,ref.slot)),ref.ids)
}
function locate(index,id) {
  return Object.keys(index.months).find(m => index.months[m].ids.includes(id))
}
function count(index) {
  return Object.values(index.months).reduce((n,ref) => n+ref.ids.length,0)
}
function list(index,offset=0,limit=Infinity) {
  const result = []
  for (const month of Object.keys(index.months).sort().reverse()) {
    const size = index.months[month].ids.length
    if (offset >= size) {
      offset -= size
      continue
    }
    const rows = getMonth(index,month)
    result.push(...rows.slice(offset,offset+limit-result.length))
    if (result.length >= limit) break
    offset = 0
  }
  return result
}
function save(row) {
  const index = open()
  const before = locate(index,row.id)
  const month = monthOf(row.time)
  const changes = {}
  if (before && before !== month) {
    changes[before] = getMonth(index,before).filter(s => s.id !== row.id)
  }
  changes[month] = [row,...getMonth(index,month).filter(s => s.id !== row.id)]
  commit(index,changes,index.settings)
}
function set(key,value) {
  if (key !== 'progress' && !settingsKeys.includes(key)) throw Error('未知的设置项')
  const index = open()
  commit(index,{},{ ...index.settings, [key]:value })
}
function find(id) {
  const index = open()
  const month = locate(index,id)
  return month && getMonth(index,month).find(s => s.id === id)
}
function snapshot() {
  const index = open()
  return { settings:index.settings, history:list(index) }
}
function merge(data) {
  const index = open()
  const settings = { ...data.settings, ...index.settings }
  if (data.settings.progress) {
    settings.progress = progress.merge(index.settings.progress,data.settings.progress).data
  }
  settings.favorites = Array.from(new Set([
    ...(index.settings.favorites || []), ...(data.settings.favorites || [])
  ]))
  const known = new Set()
  for (const m of Object.values(index.months)) m.ids.forEach(id => known.add(id))
  const added = data.history.filter(s => !known.has(s.id))
  const changes = groupByMonth(added)
  for (const m of Object.keys(changes)) changes[m].push(...getMonth(index,m))
  commit(index,changes,settings)
  return added.length
}
module.exports = { open, list, find, count, save, set, merge, snapshot, getMonth, monthOf }
