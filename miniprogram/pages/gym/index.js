const store = require('../../lib/store')

Page({
  data: { gym:'', editing:false, draft:'' },
  onShow() {
    const { gym } = store.profile()
    this.setData({ gym, draft:gym, editing:false })
  },
  edit() { this.setData({ editing:true, draft:this.data.gym }) },
  cancel() { this.setData({ editing:false }) },
  input(e) { this.setData({ draft:e.detail.value }) },
  save() {
    const gym = this.data.draft.trim()
    if (!gym) return wx.showToast({title:'请填写健身房名称',icon:'none'})
    if (store.write('profile',{ ...store.profile(), gym })) {
      this.setData({ gym, editing:false })
      wx.showToast({ title:'已保存到本机', icon:'success' })
    }
  }
})
