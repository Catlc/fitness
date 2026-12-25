const store = require('../../lib/store')
const local = require('../../lib/local')
const progress = require('../../lib/progress')
const { library } = require('../../lib/training')
const strength = library.filter(move => move.phase === 'formal' && move.unit === '次').map(move => move.name)

Page({
  data: {
    metrics:progress.metrics, targets:progress.targets, target:progress.targets[0], targetIndex:0,
    form:{}, type:'', editing:false, names:[], today:''
  },
  onLoad({type,index}) {
    const section = progress.sections.find(s => s.key === type)
    if (!section) return wx.navigateBack()
    try {
      this.saved = local.open().settings.progress || progress.empty()
    } catch (err) {
      wx.showToast({title:'读取本机数据失败',icon:'none'})
      return wx.navigateBack()
    }
    const today = progress.day()
    this.byDate = type === 'body' && index === undefined
    this.index = this.byDate ? this.saved.body.findIndex(row => row.date === today) :
      index === undefined ? -1 : Number(index)
    const row = this.saved[type][this.index]
    if (!row && index !== undefined) return wx.navigateBack()
    const names = Array.from(new Set(['卧推','深蹲','硬拉',...this.saved.pr.map(r => r.name),
      ...this.saved.goal.filter(g => g.name).map(g => g.name), ...strength]))
    const form = row ? { ...row } : { date:today, reps:1, key:'week', name:'' }
    const targetIndex = type === 'goal' ? progress.targets.findIndex(t => t.key === form.key) : 0
    this.setData({ type, today, names, form, editing:!!row, targetIndex, target:progress.targets[targetIndex] })
    wx.setNavigationBarTitle({title:row ? section.edit : section.add})
  },
  chooseDate(e) {
    const date = e.detail.value
    if (!this.byDate) return this.setData({'form.date':date})
    if (date === this.data.form.date) return
    const index = this.saved.body.findIndex(row => row.date === date)
    const existing = this.saved.body[index]
    const form = existing ? { ...existing } : this.index < 0 ? { ...this.data.form, date } : { date }
    this.index = index
    this.setData({ editing:!!existing, form })
    wx.setNavigationBarTitle({ title:existing ? '修改体测' : '记体测' })
  },
  chooseTarget(e) {
    const targetIndex = Number(e.detail.value)
    const target = progress.targets[targetIndex]
    if (targetIndex === this.data.targetIndex) return
    this.setData({ targetIndex, target, 'form.key':target.key, 'form.target':'',
      'form.direction':target.key === 'muscle' ? 'up' : 'down' })
    this.directionChosen = false
  },
  direction(e) {
    this.directionChosen = true
    this.setData({ 'form.direction':e.currentTarget.dataset.value })
  },
  chooseName(e) { this.setData({ 'form.name':this.data.names[Number(e.detail.value)] }) },
  input(e) {
    const { field } = e.currentTarget.dataset
    const value = e.detail.value
    const changes = { ['form.'+field]:value }
    const { key } = this.data.form
    if (field === 'target' && !this.directionChosen && Number(value) > 0 && key !== 'lift' && key !== 'week') {
      const last = this.saved.body.find(row => row[key] !== undefined)
      if (last) changes['form.direction'] = Number(value) > last[key] ? 'up' : 'down'
    }
    this.setData(changes)
  },
  save() {
    try {
      const { type, form, today } = this.data
      if (type !== 'goal' && form.date > today) throw Error('不能记录未来日期')
      this.persist(progress.entry(type,form))
    } catch (err) {
      wx.showToast({title:err.message,icon:'none'})
    }
  },
  remove() {
    wx.showModal({
      title:'删除这条记录？', content:'删除后将重新计算进展，原训练单会保留。',
      confirmText:'删除', confirmColor:'#c64463',
      success:({confirm}) => { if (confirm) this.persist(null) }
    })
  },
  persist(row) {
    const next = progress.update(this.saved,this.data.type,this.index,row)
    if (store.write('progress',next)) wx.navigateBack()
  }
})
