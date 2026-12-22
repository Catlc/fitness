const training = require('../../lib/training')
const store = require('../../lib/store')

Page({
  data:{
    groups:[], cardio:{}, picker:null, minutes:0, typeIndex:0, intensityIndex:1,
    stretchParts:training.stretchParts, stretchModes:training.stretchModes,
    types:['坡度走','椭圆机','动感单车','慢跑','划船机'],
    intensities:['低强度','中低强度','中等强度','高强度间歇']
  },
  onLoad() {
    this.sessionId = String(Date.now())
    this.reset(store.read('part','chest'))
  },
  reset(part) {
    const groups = training.createGroups(part, store.read('mode','solo'))
    const cardio = {done:true, type:'坡度走', minutes:20, intensity:'中低强度'}
    this.editedTime = false
    this.setData({ part, label:training.plans[part].label, groups, cardio, typeIndex:0, intensityIndex:1,
      minutes:training.estimate(groups,cardio,part) })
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
    this.refreshPicker({ phase:e.currentTarget.dataset.phase, part:'', mode:'' })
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
