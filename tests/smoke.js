// Run from the project root with Node 18+. No external modules required.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { execFileSync } = require('node:child_process')
const train = require('../miniprogram/lib/training')
const { report } = require('../miniprogram/lib/report')
const store = require('../miniprogram/lib/store')
const root = path.resolve(__dirname,'../miniprogram')
const {pages,tabBar} = require('../miniprogram/app.json')
const bin = process.env.WX_COMPILER_DIR || '/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec'
let render
if (fs.existsSync(path.join(bin,'wcc'))) {
  const names = [...pages,'custom-tab-bar/index'].map(page => './'+page)
  const fileNames = ['./lib/cards.wxml','./lib/filters.wxml',...names.map(p=>p+'.wxml')]
  const code = execFileSync(path.join(bin,'wcc'),fileNames,{cwd:root,encoding:'utf8'})
  const context = {window:{},console}
  vm.runInNewContext(code,context)
  render = context.$gwx
  for (const file of ['./app',...names].map(p=>p+'.wxss').filter(f=>fs.existsSync(path.join(root,f)))) {
    execFileSync(path.join(bin,'wcsc'),['-lc',file],{cwd:root})
  }
  console.log('WeChat WXML + WXSS compiled')
} else console.warn('Set WX_COMPILER_DIR to run WeChat template checks.')
for (const tab of tabBar.list) {
  for (const file of [tab.iconPath,tab.selectedIconPath]) assert.ok(fs.statSync(path.join(root,file)).size < 40960)
}
for(const action of train.library) assert.ok(fs.existsSync(path.join(root,action.image)))
const db = new Map()
let definition
const app = {globalData:{}}
global.getApp = () => app
global.wx = {
  getStorageSync:key => db.has(key) ? structuredClone(db.get(key)) : '',
  setStorageSync:(key,value) => db.set(key,structuredClone(value)),
  removeStorageSync:key => db.delete(key),
  getStorageInfoSync:() => ({currentSize:12,limitSize:10240,keys:[...db.keys()]}),
  showToast(){},navigateBack(){},switchTab(){},navigateTo(){}
}
global.Page = config => { definition = config }
assert.equal(tabBar.custom,true)
assert.equal(require('../miniprogram/custom-tab-bar/index.json').component,true)
let bar
global.Component = config => {
  bar = { data:structuredClone(config.data), setData(update) { Object.assign(this.data,update) } }
}
require('../miniprogram/custom-tab-bar/index.js')
assert.deepEqual(bar.data.tabs.map(t=>t.route),tabBar.list.map(t=>t.pagePath))
const definitions = {}
for (const page of pages) {
  JSON.parse(fs.readFileSync(path.join(root,page+'.json'),'utf8'))
  require(path.join(root,page+'.js'))
  definitions[page.split('/')[1]] = definition
}
function event(dataset,value) { return {currentTarget:{dataset},detail:{value}} }
const seen = new Set()
function page(name,options = {}) {
  const def = definitions[name]
  const p = {...def, route:'pages/'+name+'/index', getTabBar:()=>bar, data:structuredClone(def.data), setData(updates){
    for (const [k,v] of Object.entries(updates)) {
      const keys = k.replace(/\[(\d+)\]/g,'.$1').split('.')
      const last = keys.pop()
      const obj = keys.reduce((o,k)=>o[k],this.data)
      obj[last] = v
    }
  }}
  if (p.onLoad) p.onLoad(options)
  if (p.onShow) p.onShow()
  p.check = (needle) => {
    seen.add(name)
    if (!render) return
    const tree = render('./pages/'+name+'/index.wxml')(p.data)
    assert.ok(tree.children.length, name)
    function walk(node) {
      const attr = node.attr || {}
      if (node.tag === 'wx-image') assert.ok(fs.existsSync(path.join(root,attr.src)),attr.src)
      if (node.tag === 'wx-navigator') {
        const route = attr.url.slice(1).split('?')[0]
        assert.ok(pages.includes(route),attr.url)
        assert.equal(attr.openType==='switchTab',tabBar.list.some(t=>t.pagePath===route),attr.url)
      }
      for (const key of Object.keys(attr).filter(k=>/^(bind|catch)/.test(k))) {
        assert.equal(typeof p[attr[key]],'function',name+': '+attr[key])
      }
      if (node.children) node.children.forEach(walk)
    }
    walk(tree)
    if (needle) assert.ok(JSON.stringify(tree).includes(needle),name+' missing '+needle)
  }
  return p
}

assert.equal(train.library.length,25)
const home = page('home')
home.check('今天建议练胸肩')
const me = page('me')
me.check('查看示例')
assert.equal(me.data.report.sessions,0)
me.toggleExample()
me.check('示例数据')
me.toggleExample()
assert.equal(me.data.report.example,false)
me.check('本地数据与备份')
const storage = page('storage')
storage.check('12 KB')
assert.equal(storage.data.usage.sessions,0)
const plan = page('plan')
for (const {key} of train.parts) {
  plan.choose(event({field:'part',key}))
  for(const mode of ['solo','partner']) {
    plan.choose(event({field:'mode',key:mode}))
    plan.check(plan.data.plan.items[0].name)
    assert.equal(plan.data.plan.fallback,mode==='partner' && ['legs','full'].includes(key))
  }
}
const detail = page('detail',{id:'full-press'})
detail.toggle()
detail.check('取消收藏')
assert.deepEqual(store.favorites(),['chest-press'])
const lib = page('library')
lib.check('坐姿推胸')
lib.toggle()
assert.equal(lib.data.rows.length,1)
lib.favorite(event({key:'chest-press'}))
lib.check('点动作右上角')
lib.toggle()
lib.filter(event({field:'equipment',key:'哑铃'}))
lib.search(event({},'上斜'))
assert.deepEqual(lib.data.rows.map(r=>r.id),['incline-press'])
lib.clear()
lib.filter(event({field:'phase',key:'stretch'}))
lib.filter(event({field:'mode',key:'partner'}))
assert.equal(lib.data.rows.length,3)
lib.check('双人辅助肩后侧拉伸')
page('detail',{id:'stretch-shoulder-partner'}).check('搭档怎么配合')
const rec = page('record')
assert.equal(rec.data.cardio.done,true)
assert.equal(rec.data.cardio.minutes,20)
rec.check('平板支撑')
rec.openPicker(event({phase:'formal'}))
rec.check('添加正式动作')
rec.add(event({id:'chest-press'}))
assert.equal(rec.data.groups[1].rows.length,4)
rec.add(event({id:'seated-row'}))
rec.edit(event({group:1,index:1,field:'weight'},'17.5'))
rec.toggle(event({group:1,index:0}))
rec.toggle(event({group:2,index:0}))
rec.edit(event({group:2,index:0,field:'reps'},'0'))
assert.throws(()=> train.makeSession(rec.data, Date.now()))
rec.edit(event({group:2,index:0,field:'reps'},'35'))
rec.openPicker(event({phase:'stretch'}))
rec.filter(event({field:'mode',key:'partner'}))
rec.check('双人支撑背阔肌拉伸')
rec.closePicker()
rec.pickCardio(event({field:'type',options:'types'},'1'))
rec.cardioTime(event({},'25'))
rec.time(event({},'64'))
rec.preview()
const result = page('result')
result.check('17.5 kg')
assert.equal(store.history().length,0)
result.save()
result.save()
assert.equal(store.history().length,1)
assert.equal(store.history()[0].cardio.type,'椭圆机')
rec.time(event({},'68'))
rec.preview()
page('result').save()
assert.equal(store.history().length,1)
page('result',{id:rec.sessionId}).check('35 秒/侧')
page('history').check('68 分钟')
home.onShow()
home.check('上次训练')
me.onShow()
for (const {key} of me.data.periods) {
  me.select(event({period:key}))
  me.check('按正式动作组数')
  assert.equal(me.data.report.minutes,68)
  assert.equal(me.data.report.sessions,1)
  assert.equal(me.data.report.trend.reduce((a,b)=>a+b),68)
}
const settings = page('settings')
settings.edit(event({field:'name'},'小李'))
settings.save()
settings.check('小李')
assert.equal(store.profile().name,'小李')
storage.onShow()
storage.check('从备份恢复')
assert.equal(storage.data.usage.sessions,1)
let json, modal
wx.showActionSheet = opts => opts.success({tapIndex:0})
wx.setClipboardData = ({data}) => { json = data }
wx.showModal = opts => { modal = opts }
storage.exportData()
assert.equal(JSON.parse(json).history.length,1)
wx.getClipboardData = opts => opts.success({data:json})
storage.importData()
assert.match(modal.content,/跳过 1 条/)
modal.success({confirm:false})
assert.equal(store.history().length,1)
storage.confirmRestore('bad json')
assert.equal(modal.title,'无法恢复')
db.clear()
storage.confirmRestore(json)
modal.success({confirm:true})
assert.equal(modal.title,'恢复完成')
assert.equal(store.history()[0].minutes,68)
page('result',{id:rec.sessionId}).check('35 秒/侧')
me.onShow()
assert.ok(me.data.report.parts.length)
assert.equal(store.profile().name,'小李')
assert.equal(storage.data.usage.sessions,1)
// 检查真实文件接口的调用顺序，所有文件均在内存中模拟。
let fileData, unlinked = false
wx.env = {USER_DATA_PATH:'wxfile://usr'}
wx.getFileSystemManager = () => ({
  writeFileSync(filePath,data) { fileData = data },
  unlink(options) { unlinked = true },
  readFile(options) { options.success({data:fileData}); options.complete() }
})
wx.shareFileMessage = opts => {
  assert.match(opts.fileName,/\.json$/)
  assert.equal(unlinked,false)
  opts.complete()
}
storage.exportData()
assert.equal(unlinked,true)
assert.equal(JSON.parse(fileData).history[0].minutes,68)
wx.chooseMessageFile = opts => opts.success({tempFiles:[{path:'wxfile://tmp/test.json',size:fileData.length}]})
storage.importData()
assert.match(modal.content,/跳过 1 条/)
assert.equal(storage.data.busy,false)
modal.success({confirm:true})
assert.equal(store.history().length,1)
wx.getStorageInfoSync = () => ({currentSize:9000,limitSize:10240})
storage.onShow()
storage.check('存储空间快满了')
const times = [new Date(2024,11,31,23),new Date(2025,0,1),new Date(2025,0,6)]
const sample = times.map(d=>({time:d.getTime(),items:[],minutes:15}))
assert.equal(report(sample,'week',times[1]).sessions,2)
assert.equal(report(sample,'year',times[2]).sessions,2)
assert.equal(report(sample,'quarter',times[2]).sessions,2)
assert.equal(report(sample,'month',times[2]).sessions,2)

const gym = page('gym')
gym.check('添加健身房')
const profile = store.profile()
gym.edit()
gym.check('输入健身房名称')
gym.input(event({},'  '))
gym.save()
assert.equal(gym.data.editing,true)
gym.input(event({},'  山海健身  '))
gym.save()
assert.deepEqual(store.profile(),{...profile,gym:'山海健身'})
gym.edit()
gym.input(event({},'不保存'))
gym.cancel()
gym.check('山海健身')
me.onShow()
me.check('山海健身')
const editProfile = page('settings')
assert.equal(editProfile.data.gym,'山海健身')
editProfile.edit(event({field:'gym'},'城市运动馆'))
editProfile.save()
gym.onShow()
gym.check('城市运动馆')

const progress = page('progress')
progress.check('记下第一次体测')
me.check('我的健身房')
assert.ok(!tabBar.list.some(tab=>tab.pagePath===gym.route))
for (const current of [home,lib,progress,me]) {
  current.onShow()
  assert.equal(bar.data.active,current.route)
  if (!render) continue
  const slots = render('./custom-tab-bar/index.wxml')(bar.data).children[0].children
  assert.equal(slots.length,5)
  const add = slots.splice(2,1)[0]
  assert.equal(add.attr.url,'/pages/record/index?mode=create')
  assert.equal(add.attr.openType || 'navigate','navigate')
  slots.forEach((slot,i) => {
    const tab = tabBar.list[i]
    assert.equal(slot.attr.url,'/'+tab.pagePath)
    assert.equal(slot.attr.openType,'switchTab')
    assert.equal(slot.children[1].children[0],tab.text)
    assert.equal(slot.children[0].attr.src,'/'+(tab.pagePath===current.route ? tab.selectedIconPath : tab.iconPath))
  })
}
let title, destination
wx.setNavigationBarTitle = opts => { title = opts.title }
wx.navigateTo = opts => { destination = opts.url }
const custom = page('record',{mode:'create'})
assert.equal(title,'新建训练')
assert.equal(custom.data.cardio.done,false)
assert.equal(custom.data.minutes,0)
assert.ok(custom.data.groups.every(g=>!g.rows.length))
custom.check('添加有氧')
custom.preview()
assert.equal(destination,undefined)
const preferredPart = store.read('part')
custom.openPicker(event({phase:'warmup'}))
custom.check('添加热身动作')
custom.add(event({id:'warm-band'}))
custom.choosePart(event({key:'back'}))
custom.openPicker(event({phase:'formal'}))
assert.equal(custom.data.picker.part,'back')
custom.check('添加正式动作')
custom.add(event({id:'seated-row'}))
assert.equal(store.read('part'),preferredPart)
custom.preview()
assert.equal(destination,'/pages/result/index')
assert.equal(store.history().length,1)
const created = page('result')
assert.equal(created.data.session.label,'背部')
assert.deepEqual(created.data.session.items.map(item=>item.id),['warm-band','seated-row'])
assert.equal(created.data.session.cardio.minutes,0)
created.save()
assert.equal(store.history().length,2)

progress.edit(event({}))
assert.equal(destination,'/pages/progress-edit/index?type=body')
const body = page('progress-edit',{type:'body'})
body.check('骨骼肌量')
body.save()
assert.equal(store.read('progress'),undefined)
body.chooseDate(event({},'2023-12-01'))
body.input(event({field:'weight'},'73'))
body.input(event({field:'fat'},'22.3'))
body.save()
const today = page('progress-edit',{type:'body'})
today.input(event({field:'weight'},'72.5'))
today.save()
assert.equal(page('progress-edit',{type:'body'}).data.editing,true)
progress.onShow()
progress.check('减少 0.5 kg')
assert.equal(progress.data.chart.points.length,2)
progress.chooseMetric(event({key:'fat'}))
progress.check('首次记录')
assert.equal(progress.data.chart.date,'2023-12-01')
progress.select(event({index:1}))
progress.check('坐姿划船')
assert.ok(progress.data.best.some(b=>b.session===created.data.session.id))
progress.showBest(event({id:created.data.session.id}))
assert.equal(destination,'/pages/result/index?id='+created.data.session.id)
const pr = page('progress-edit',{type:'pr'})
pr.check('动作名称')
pr.chooseName(event({},'0'))
pr.input(event({field:'kg'},'80'))
pr.input(event({field:'reps'},'3'))
pr.save()
progress.onShow()
progress.check('卧推')
progress.showBest(event({index:0}))
assert.equal(destination,'/pages/progress-edit/index?type=pr&index=0')
assert.equal(store.history().length,2)
progress.select(event({index:2}))
progress.check('设一个小目标')
const weekly = page('progress-edit',{type:'goal'})
weekly.check('每周训练')
weekly.input(event({field:'target'},'3'))
weekly.save()
const weight = page('progress-edit',{type:'goal'})
weight.chooseTarget(event({},'1'))
weight.input(event({field:'target'},'75'))
weight.check('增至')
assert.equal(weight.data.form.direction,'up')
weight.save()
const lift = page('progress-edit',{type:'goal'})
lift.chooseTarget(event({},'5'))
lift.chooseName(event({},'0'))
lift.input(event({field:'target'},'80'))
lift.check('动作重量 PR')
lift.save()
progress.onShow()
progress.check('已达成')
progress.check('还差 2.5 kg')
assert.equal(progress.data.goals.find(g=>g.key==='week').current,2)
const remove = page('progress-edit',{type:'pr',index:'0'})
remove.check('删除记录')
remove.remove()
modal.success({confirm:false})
assert.equal(store.read('progress').pr.length,1)
remove.remove()
modal.success({confirm:true})
progress.onShow()
progress.check('等待首次成绩')
assert.equal(store.read('progress').pr.length,0)
assert.equal(store.profile().gym,'城市运动馆')
assert.equal(seen.size,pages.length)
console.log('OK: '+seen.size+' pages, tabs, custom workouts, gym, progress, PRs, goals, plans, favorites, history, reports and settings')
