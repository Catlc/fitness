const prefix = 'what-to-train:v1:'
function read(key, fallback) {
  const value = wx.getStorageSync(prefix + key)
  return value === '' || value == null ? fallback : value
}
function write(key, value) {
  try {
    wx.setStorageSync(prefix + key, value)
    return true
  } catch (error) {
    wx.showToast({ title: '保存失败，请检查本机空间', icon: 'none' })
    return false
  }
}
function profile() {
  return read('profile', { name: '李先生', gym: '', split: '上下肢二分化' })
}
function favorites() { return read('favorites', []) }
function toggleFavorite(id) {
  const current = favorites()
  const added = !current.includes(id)
  const next = added ? [...current, id] : current.filter(key => key !== id)
  if (write('favorites', next)) {
    wx.showToast({ title: added ? '已收藏' : '已取消收藏', icon: 'none', duration: 900 })
    return next
  }
  return current
}
function history() { return read('history', []) }
function saveSession(result) {
  const list = history().filter(row => row.id !== result.id)
  return write('history', [result, ...list].sort((a,b) => b.time - a.time))
}
function showDetail(e) {
  wx.navigateTo({ url: '/pages/detail/index?id=' + e.currentTarget.dataset.id })
}
function showRecord(e) {
  wx.navigateTo({ url: '/pages/result/index?id=' + e.currentTarget.dataset.id })
}
module.exports = { read, write, profile, favorites, toggleFavorite, history, saveSession, showDetail, showRecord }
