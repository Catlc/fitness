const { parts, phases, stretchParts, stretchModes, library, filterLibrary } = require('../../lib/training')
const store = require('../../lib/store')
const syncTab = require('../../lib/sync-tab')
const defaults = { part:'', mode:'', equipment:'', search:'', phase:'formal', onlyFavorites:false }
Page({
  data: { parts, phases, stretchParts, stretchModes, filters:defaults, rows:[], count:0,
    equipment:['徒手','哑铃','弹力带','器械'].map(key => ({ key, label:key })) },
  onShow() {
    syncTab(this)
    const app = getApp()
    if (app.globalData.openFavorites) {
      app.globalData.openFavorites = false
      this.openFavorites()
    } else this.refresh()
  },
  refresh(changes = {}) {
    const filters = { ...this.data.filters, ...changes }
    const favorites = store.favorites()
    this.setData({ filters, count:favorites.length, rows:filterLibrary(filters, favorites) })
  },
  openFavorites() {
    const favorites = store.favorites()
    const first = library.find(a => favorites.includes(a.key))
    this.refresh({ ...defaults, phase:first ? first.phase : 'formal', onlyFavorites:true })
  },
  toggle() {
    if (this.data.filters.onlyFavorites) this.refresh({onlyFavorites:false})
    else if (this.data.rows.some(row => row.favorite)) this.refresh({onlyFavorites:true})
    else this.openFavorites()
  },
  search(e) { this.refresh({ search:e.detail.value }) },
  clear() { this.refresh({ search:'' }) },
  filter(e) {
    const { field, key } = e.currentTarget.dataset
    this.refresh(field === 'phase' ? { phase:key,part:'',mode:'',equipment:'' } : { [field]:key })
  },
  favorite(e) { store.toggleFavorite(e.currentTarget.dataset.key); this.refresh() },
  showDetail:store.showDetail
})
