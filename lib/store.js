const local = require('./local')
function safeRead(fn, fallback) {
  try {
    return fn()
  } catch (error) {
    wx.showToast({ title:'读取本机数据失败，请稍后重试', icon:'none' })
    return fallback
  }
}
function read(key, fallback) {
  return safeRead(() => {
    const value = local.open().settings[key]
    return value == null ? fallback : value
  }, fallback)
}
function change(fn) {
  try {
    fn()
    return true
  } catch (error) {
    wx.showToast({ title:'保存失败，请检查本机存储空间', icon:'none' })
    return false
  }
}
function write(key,value) { return change(() => local.set(key,value)) }
function profile() {
  return read('profile', { name: '李先生', gym: '', split: '上下肢二分化' })
}
function favorites() { return read('favorites', []) }
function toggleFavorite(id) {
  const saved = safeRead(() => local.open().settings.favorites || [],null)
  if (!saved) return []
  const added = !saved.includes(id)
  const next = added ? [...saved, id] : saved.filter(key => key !== id)
  if (write('favorites', next)) {
    wx.showToast({ title: added ? '已收藏' : '已取消收藏', icon: 'none', duration: 900 })
    return next
  }
  return saved
}
function history(offset,limit) {
  return safeRead(() => local.list(local.open(),offset,limit),[])
}
function findSession(id) { return safeRead(() => local.find(id),null) }
function saveSession(result) { return change(() => local.save(result)) }
function recent(start,end) {
  return safeRead(() => {
    const index = local.open()
    const first = local.monthOf(start)
    const last = local.monthOf(end-1)
    const rows = []
    for (const month of Object.keys(index.months)) {
      if (month >= first && month <= last) rows.push(...local.getMonth(index,month))
    }
    return rows
  }, [])
}
function showDetail(e) {
  wx.navigateTo({ url: '/pages/detail/index?id=' + e.currentTarget.dataset.id })
}
function showRecord(e) {
  wx.navigateTo({ url: '/pages/result/index?id=' + e.currentTarget.dataset.id })
}
module.exports = { read, write, profile, favorites, toggleFavorite, history, recent, findSession, saveSession, showDetail, showRecord }
