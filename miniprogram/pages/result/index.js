const store = require('../../lib/store')
const { summarize } = require('../../lib/training')
const sharePoster = require('../../lib/poster')
Page({
  data:{ session:null, groups:[], saved:false },
  onLoad({id}) {
    const session = id ? store.history().find(s => s.id === id) : getApp().globalData.preview
    if (!session) return wx.navigateBack()
    this.setData({session, groups:summarize(session), saved:!!id})
  },
  save() {
    if (this.data.saved) return
    if (store.saveSession(this.data.session)) {
      this.setData({ saved:true })
      wx.showToast({title:'已保存到本机', icon:'success'})
    }
  },
  home() { wx.switchTab({url:'/pages/home/index'}) },
  share() {
    const fail = () => wx.showToast({title:'图片生成失败，请重试',icon:'none'})
    wx.createSelectorQuery().select('#poster').fields({node:true}).exec(res => {
      if (!res[0] || !res[0].node) return fail()
      try { sharePoster(res[0].node,this.data.session,this.data.groups,fail) }
      catch (err) { fail() }
    })
  },
  detail(e) { if (e.currentTarget.dataset.id !== 'cardio') store.showDetail(e) }
})
