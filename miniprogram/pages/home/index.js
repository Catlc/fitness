const { getPlan } = require('../../lib/training')
const store = require('../../lib/store')
const syncTab = require('../../lib/sync-tab')
Page({
  data: { plan:null, last:null },
  onShow() {
    syncTab(this)
    const part = store.read('part','chest')
    const plan = getPlan(part,store.read('mode','solo'))
    const profile = store.profile()
    const hour = new Date().getHours()
    const greeting = hour < 6 ? '你好' : hour < 12 ? '上午好' : hour < 18 ? '下午好' : '晚上好'
    const last = store.history(0,1)[0] || null
    this.setData({ plan, part, greeting, profile, avatar:Array.from(profile.name)[0], last })
  },
  showRecord:store.showRecord
})
