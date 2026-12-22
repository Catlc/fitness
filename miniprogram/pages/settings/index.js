const store = require('../../lib/store')
const { splits } = require('../../lib/training')
Page({
  data:{ splits, selected:0 },
  onLoad() {
    const profile = store.profile()
    this.setData({ ...profile, selected:this.data.splits.indexOf(profile.split) })
  },
  edit(e) { this.setData({[e.currentTarget.dataset.field]:e.detail.value}) },
  choose(e) { this.setData({selected:Number(e.detail.value)}) },
  save() {
    const {name,gym,splits,selected} = this.data
    if (!name.trim()) return wx.showToast({title:'请填写昵称',icon:'none'})
    if (store.write('profile',{name:name.trim(),gym:gym.trim(),split:splits[selected]})) wx.navigateBack()
  }
})
