const { parts, stretchModes, getPlan } = require('../../lib/training')
const store = require('../../lib/store')
Page({
  data:{ parts, stretchModes, plan:null },
  onLoad() { this.refresh() },
  refresh() {
    const part = store.read('part','chest')
    const mode = store.read('mode','solo')
    this.setData({ part, mode, plan:getPlan(part,mode) })
  },
  choose(e) {
    const { field, key } = e.currentTarget.dataset
    if (store.write(field,key)) this.refresh()
  },
  showDetail:store.showDetail
})
