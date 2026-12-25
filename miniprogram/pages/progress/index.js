const store = require('../../lib/store')
const syncTab = require('../../lib/sync-tab')
const progress = require('../../lib/progress')
const { interval } = require('../../lib/report')

const pageSize = 10
function trend(rows,field) {
  const values = rows.filter(row => row[field.key] !== undefined).slice(0,7).reverse()
  if (!values.length) return null
  const numbers = values.map(row => row[field.key])
  const last = values.length - 1
  const low = Math.min(...numbers)
  const range = Math.max(...numbers) - low
  const delta = last ? Number((numbers[last]-numbers[last-1]).toFixed(2)) : 0
  const change = !last ? '首次记录' : !delta ? '与上次持平' :
    '比上次' + (delta > 0 ? '增加 ' : '减少 ') + Math.abs(delta) + ' ' + (field.deltaUnit || field.unit)
  // 每次测量等距展示，折线和圆点共用同一组坐标。
  const points = []
  values.forEach((row,i) => {
    const x = last ? i*552/last : 276
    const y = range ? 94*(1-(numbers[i]-low)/range) : 47
    const p = { date:row.date, value:numbers[i], x, y, style:'left:'+x+'rpx;top:'+y+'rpx' }
    const prev = points[i-1]
    if (prev) {
      const dx = x-prev.x
      const dy = y-prev.y
      prev.line = 'width:'+Math.sqrt(dx*dx+dy*dy)+'rpx;transform:rotate('+Math.atan2(dy,dx)+'rad)'
    }
    points.push(p)
  })
  return { ...field, value:numbers[last], date:values[last].date, change, points }
}
Page({
  data: {
    sections:progress.sections, section:progress.sections[0], metric:'weight',
    summary:[], chart:null, best:[], goals:[], rows:[], more:false
  },
  onShow() {
    syncTab(this)
    this.saved = store.read('progress',progress.empty())
    this.best = null
    this.refresh()
  },
  select(e) {
    this.setData({ section:progress.sections[e.currentTarget.dataset.index] })
    this.refresh()
  },
  chooseMetric(e) {
    this.setData({ metric:e.currentTarget.dataset.key })
    this.showChart()
  },
  showChart() {
    const field = progress.metrics.find(m => m.key === this.data.metric)
    this.setData({ chart:trend(this.saved.body,field) })
  },
  refresh() {
    const type = this.data.section.key
    if (type === 'body') {
      const summary = progress.metrics.map(field => {
        const last = this.saved.body.find(row => row[field.key] !== undefined)
        return { ...field, value:last ? last[field.key] : '—' }
      })
      if (!summary.some(m => m.key === this.data.metric && m.value !== '—')) {
        const first = summary.find(m => m.value !== '—')
        if (first) this.setData({ metric:first.key })
      }
      this.setData({summary})
      this.showChart()
    } else if (type === 'pr') {
      this.setData({ best:this.getBest() })
    } else {
      const best = this.saved.goal.some(g => g.key === 'lift') ? this.getBest() : []
      const [start,end] = interval('week',new Date())
      const weekCount = this.saved.goal.some(g => g.key === 'week') ? store.recent(start,end).length : 0
      this.setData({ goals:progress.goals(this.saved,best,weekCount) })
    }
    if (type !== 'goal') this.history(pageSize)
  },
  getBest() {
    if (!this.best) this.best = progress.records(store.history(),this.saved.pr)
    return this.best
  },
  history(limit) {
    const type = this.data.section.key
    const list = this.saved[type]
    const rows = list.slice(0,limit).map((row,index) => {
      const summary = type === 'pr' ? row.name+' · '+row.kg+' kg × '+row.reps+' 次' :
        progress.metrics.filter(m => row[m.key] !== undefined).map(m => m.label+' '+row[m.key]+m.unit).join('　')
      return { date:row.date, summary, index }
    })
    this.setData({ rows, more:list.length > limit })
  },
  more() { this.history(this.data.rows.length + pageSize) },
  edit(e) {
    const { index } = e.currentTarget.dataset
    const query = index === undefined ? '' : '&index='+index
    wx.navigateTo({ url:'/pages/progress-edit/index?type='+this.data.section.key+query })
  },
  showBest(e) {
    if (e.currentTarget.dataset.id) store.showRecord(e)
    else this.edit(e)
  }
})
