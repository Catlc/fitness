const store = require('../../lib/store')
const syncTab = require('../../lib/sync-tab')
const { periods, report, example, interval } = require('../../lib/report')
Page({
  data:{ periods, period:'week', report:null },
  onShow() {
    syncTab(this)
    const profile = store.profile()
    this.setData({ profile, avatar:Array.from(profile.name)[0], count:store.favorites().length, last:store.history(0,1)[0] || null })
    this.refresh(this.data.period,false)
  },
  refresh(period,demo) {
    if (demo) return this.setData({period,report:example(period)})
    const now = new Date()
    const [start,end] = interval(period,now)
    const [previous] = interval(period,new Date(start.getTime()-1))
    const rows = store.recent(previous,end)
    this.setData({ period, report:report(rows,period,now) })
  },
  select(e) { this.refresh(e.currentTarget.dataset.period,this.data.report.example) },
  toggleExample() { this.refresh(this.data.period,!this.data.report.example) },
  favorites() {
    getApp().globalData.openFavorites = true
    wx.switchTab({url:'/pages/library/index'})
  },
  showRecord:store.showRecord
})
