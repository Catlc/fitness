const { actions } = require('../../lib/training')
const store = require('../../lib/store')
Page({
  data:{ action:null, favorite:false },
  onLoad({id}) {
    const action = actions[id]
    if (action) this.setData({action, favorite:store.favorites().includes(action.key)})
    else wx.navigateBack()
  },
  toggle() {
    const key = this.data.action.key
    this.setData({favorite:store.toggleFavorite(key).includes(key)})
  }
})
