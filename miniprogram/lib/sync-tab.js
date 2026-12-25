// 从其他页 switchTab 或返回时，也按当前路由高亮。
module.exports = function syncTab(page) {
  const bar = page.getTabBar && page.getTabBar()
  if (bar) bar.setData({ active:page.route })
}
