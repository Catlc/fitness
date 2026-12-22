const store = require('../../lib/store')
const { periods, report } = require('../../lib/report')
Page({
  data:{ periods, period:'week', report:null },
  onShow() {
    const profile = store.profile()
    this.setData({ profile, avatar:Array.from(profile.name)[0], count:store.favorites().length })
    this.refresh(this.data.period)
  },
  refresh(period) {
    const records = store.history()
    this.setData({ period, report:report(records,period), last:records[0] || null })
  },
  select(e) { this.refresh(e.currentTarget.dataset.period) },
  favorites() {
    getApp().globalData.openFavorites = true
    wx.switchTab({url:'/pages/library/index'})
  },
  showRecord:store.showRecord
})
