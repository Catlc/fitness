const training = require('../../lib/training')
const store = require('../../lib/store')

Page({
  data:{
    creating:false, parts:training.parts,
    groups:[], cardio:{}, picker:null, minutes:0, typeIndex:0, intensityIndex:1,
    stretchParts:training.stretchParts, stretchModes:training.stretchModes,
    types:training.types, intensities:training.intensities
  },
  onLoad(options = {}) {
    this.sessionId = String(Date.now())
    const creating = options.mode === 'create'
    if (creating) wx.setNavigationBarTitle({ title:'新建训练' })
    this.reset(store.read('part','chest'), creating)
  },
  reset(part, creating = false) {
    const groups = creating
      ? training.phases.map(({key,label}) => ({ key, label, rows:[], count:0 }))
      : training.createGroups(part, store.read('mode','solo'))
    const cardio = {done:!creating, type:'坡度走', minutes:20, intensity:'中低强度'}
    this.editedTime = false
    this.setData({ creating, part, label:training.plans[part].label, groups, cardio, typeIndex:0, intensityIndex:1,
      minutes:training.estimate(groups,cardio,part) })
  },
  choosePart(e) {
    const part = e.currentTarget.dataset.key
    this.setData({ part, label:training.plans[part].label })
    this.estimate()
  },
  source() {
    wx.showActionSheet({
      itemList:training.parts.map(p => p.label + '训练'),
      success:({tapIndex}) => {
        const choice = training.parts[tapIndex]
        if (choice.key === this.data.part) return
        wx.showModal({ title:'切换到' + choice.label + '训练？', content:'本页已修改的动作和数字将重置。', success:({confirm}) => {
          if (confirm) this.reset(choice.key)
        } })
      }
    })
  },
  estimate() {
    if (this.editedTime) return
    const {groups,cardio,part} = this.data
    this.setData({minutes:training.estimate(groups,cardio,part)})
  },
  time(e) {
    this.editedTime = true
    this.setData({ minutes:e.detail.value })
  },
  toggle(e) {
    const { group, index } = e.currentTarget.dataset
    const rows = this.data.groups[group].rows
    const path = 'groups[' + group + ']'
    const done = !rows[index].done
    this.setData({
      [path+'.rows['+index+'].done']:done,
      [path+'.count']:this.data.groups[group].count+(done?1:-1)
    })
    this.estimate()
  },
  edit(e) {
    const {group,index,field} = e.currentTarget.dataset
    this.setData({ ['groups['+group+'].rows['+index+'].'+field]:e.detail.value })
    if (field === 'sets' || this.data.groups[group].key === 'stretch') this.estimate()
  },
  toggleCardio() {
    this.setData({ 'cardio.done':!this.data.cardio.done })
    this.estimate()
  },
  pickCardio(e) {
    const {field, options} = e.currentTarget.dataset
    this.setData({['cardio.'+field]:this.data[options][e.detail.value], [field+'Index']:Number(e.detail.value)})
  },
  cardioTime(e) {
    this.setData({'cardio.minutes':e.detail.value})
    this.estimate()
  },
  showDetail:store.showDetail,
  openPicker(e) {
    const phase = e.currentTarget.dataset.phase
    const part = this.data.creating && phase === 'formal' ? this.data.part : ''
    this.refreshPicker({ phase, part, mode:'' })
  },
  refreshPicker(filters) {
    const rows = training.filterLibrary(filters,[])
    this.setData({ picker:{...filters, rows} })
  },
  filter(e) {
    const {field,key} = e.currentTarget.dataset
    this.refreshPicker({ ...this.data.picker, [field]:key })
  },
  closePicker() { this.setData({picker:null}) },
  noop() {},
  add(e) {
    const action = training.actions[e.currentTarget.dataset.id]
    const idx = this.data.groups.findIndex(g => g.key === action.phase)
    const group = this.data.groups[idx]
    const rows = group.rows.slice()
    const found = rows.findIndex(r => r.key === action.key)
    const duplicate = found >= 0 && rows[found].done
    if (found >= 0) rows[found] = { ...rows[found], done:true }
    else rows.push({ ...training.toRow(action), done:true })
    this.setData({
      ['groups['+idx+']']:{ ...group, rows, count:rows.filter(r=>r.done).length },
      picker:null
    })
    this.estimate()
    wx.showToast({title:duplicate ? '已在本次记录中' : '已添加' + action.name,icon:'none'})
  },
  preview() {
    try {
      getApp().globalData.preview = training.makeSession({ ...this.data, id:this.sessionId }, Date.now())
      wx.navigateTo({url:'/pages/result/index'})
    } catch (error) {
      wx.showToast({title:error.message,icon:'none'})
    }
  }
})
