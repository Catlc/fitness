// Only writes to an in-memory WeChat storage mock.
const assert = require('node:assert/strict')
const train = require('../miniprogram/lib/training')
const store = require('../miniprogram/lib/store')
const local = require('../miniprogram/lib/local')
const backup = require('../miniprogram/lib/backup')
const progress = require('../miniprogram/lib/progress')
const { report } = require('../miniprogram/lib/report')
const db = new Map()
const reads = []
const old = 'what-to-train:v1:'
const current = 'what-to-train:v2:'
let fail = ''
global.wx = {
  getStorageSync(key) {
    reads.push(key)
    return db.has(key) ? structuredClone(db.get(key)) : ''
  },
  setStorageSync(key,value) {
    if (fail && key.startsWith(fail)) throw Error('quota')
    assert.ok(Buffer.byteLength(JSON.stringify(value)) < 1024 * 1024,'single key quota')
    db.set(key,structuredClone(value))
  },
  removeStorageSync(key) { db.delete(key) },
  showToast() {}
}
function row(year,month,day) {
  const time = new Date(year,month-1,day,12).getTime()
  return train.makeSession({
    part:'chest', id:String(time), minutes:48,
    groups:train.createGroups('chest','solo'),
    cardio:{done:true, minutes:15, type:'慢跑', intensity:'低强度'}
  },time)
}
const jan = row(2026,1,1)
const dec = row(2025,12,31)
const profile = {name:'小李',gym:'健身房',split:'全身训练'}
db.set(old+'profile',profile)
db.set(old+'favorites',['chest-press'])
db.set(old+'part','legs')
db.set(old+'mode','partner')
db.set(old+'history',[dec,jan])
db.set('unrelated',123)
const original = structuredClone(db)
// 迁移中断后旧数据仍可读、可导出，不能产生两套独立历史。
fail = current+'history:2026-01'
assert.deepEqual(store.history(),[jan,dec])
assert.equal(store.saveSession(row(2026,2,1)),false)
assert.deepEqual(backup.decode(backup.encode()).history,[jan,dec])
assert.deepEqual(db,original)
fail = current+'index'
assert.deepEqual(store.profile(),profile)
assert.deepEqual(db,original)
fail = ''
assert.deepEqual(store.history(),[jan,dec])
assert.equal(db.has(old+'history'),false)
assert.deepEqual(store.profile(),profile)
assert.deepEqual(store.favorites(),['chest-press'])
assert.equal(store.read('part'),'legs')
assert.equal(store.read('mode'),'partner')
assert.equal(db.get('unrelated'),123)
assert.deepEqual(Object.keys(local.open().months).sort(),['2025-12','2026-01'])
const before = structuredClone(db)
fail = current+'index'
assert.equal(store.saveSession({...jan,minutes:90}),false)
assert.deepEqual(db,before)
fail = ''
assert.equal(store.saveSession({...jan,minutes:90}),true)
assert.equal(store.findSession(jan.id).minutes,90)
assert.equal(store.history().length,2)
const moved = {...row(2026,2,1),id:jan.id}
assert.equal(store.saveSession(moved),true)
assert.equal(store.history().length,2)
assert.deepEqual(Object.keys(local.open().months).sort(),['2025-12','2026-02'])
const encoded = backup.encode()
const parsed = backup.decode(encoded)
assert.deepEqual(parsed,local.snapshot())
assert.equal(local.merge(parsed),0)
const imported = {settings:{profile:{...profile,name:'另一个人'},favorites:['seated-row']},history:[jan,row(2026,3,1),row(2026,4,1)]}
assert.deepEqual(backup.preview(imported),{newRows:2,skipped:1,newFavorites:1,newProgress:0})
const saved = structuredClone(db)
fail = current+'history:2026-04'
assert.throws(()=>local.merge(imported))
assert.deepEqual(db,saved)
fail = ''
assert.equal(local.merge(imported),2)
assert.deepEqual(store.profile(),profile)
assert.deepEqual(store.favorites(),['chest-press','seated-row'])
assert.deepEqual(store.findSession(jan.id),moved)
assert.equal(local.merge(imported),0)
assert.equal(store.history().length,4)
const invalid = [
  obj=>obj.version++,
  obj=>obj.settings.part='invalid',
  obj=>obj.settings.profile.name={},
  obj=>obj.history.push(obj.history[0]),
  obj=>obj.history[0].items[0].id='unknown',
  obj=>obj.history[0].items[0].id='__proto__',
  obj=>obj.history[0].items[0].sets=-1,
  obj=>obj.history[0].cardio.minutes=0,
  obj=>obj.history[0].time='bad'
]
for (const mutate of invalid) {
  const obj = JSON.parse(encoded)
  mutate(obj)
  assert.throws(()=>backup.decode(JSON.stringify(obj)))
}
const all = local.snapshot()
db.clear()
assert.equal(local.merge(backup.decode(encoded)),2)
assert.deepEqual(local.snapshot(),parsed)
assert.equal(all.history.length,4)

// 旧备份不含进展。按日期、动作、项目合并新记录，已有值优先。
const extra = {
  body:[{date:'2026-01-01',weight:71.2,fat:18.5}],
  pr:[{date:'2026-01-01',name:'卧推',kg:80,reps:5}],
  goal:[{key:'weight',target:70,direction:'down'},{key:'lift',name:'卧推',target:85}]
}
assert.ok(store.write('progress',extra))
const progressJson = backup.encode()
const roundTrip = backup.decode(progressJson)
assert.deepEqual(roundTrip.settings.progress,extra)
assert.equal(local.merge(parsed),0)
assert.deepEqual(store.read('progress'),extra)
db.clear()
assert.equal(backup.preview(roundTrip).newProgress,4)
assert.equal(local.merge(roundTrip),2)
assert.deepEqual(store.read('progress'),extra)
assert.equal(backup.preview(roundTrip).newProgress,0)
const incoming = structuredClone(roundTrip)
incoming.settings.progress.body[0].weight=88
incoming.settings.progress.body.push({date:'2026-02-02',weight:69.9})
incoming.settings.progress.goal[0].target=88
assert.equal(backup.preview(incoming).newProgress,1)
fail = current+'index'
assert.throws(()=>local.merge(incoming))
assert.deepEqual(store.read('progress'),extra)
fail = ''
local.merge(incoming)
local.merge(incoming)
const merged = store.read('progress')
assert.deepEqual(merged.body.map(r=>r.weight),[69.9,71.2])
assert.deepEqual(merged.goal,extra.goal)
assert.deepEqual(merged.pr,extra.pr)
for (const mutate of [
  p=>p.body[0].date='2025-02-29',p=>p.body[0].fat=101,p=>p.body[0].weight=[72],
  p=>p.pr[0].reps=1.5,p=>p.pr[0].kg=-5,p=>p.pr[0].name=' ',
  p=>p.goal[0].target=0,p=>p.goal[0].direction='unknown',p=>p.body.push(p.body[0])
]) {
  const obj = JSON.parse(progressJson)
  mutate(obj.settings.progress)
  assert.throws(()=>backup.decode(JSON.stringify(obj)))
}
const lifts = [
  {id:'chest-press',weight:'32.5',reps:8,phase:'formal'},
  {id:'full-press',weight:32.5,reps:9,phase:'formal'},
  {id:'full-plank',weight:0,reps:55,phase:'formal'},
  {id:'warm-band',weight:0,reps:20,phase:'warmup'}
]
const best = progress.records([{...jan,items:lifts}],merged.pr)
assert.equal(best.length,3)
assert.equal(best.find(r=>r.name==='坐姿推胸').reps,9)
assert.equal(best.find(r=>r.unit==='秒').value,55)
assert.deepEqual(progress.goals(merged,best,1).map(g=>g.done),[true,false])
assert.throws(()=>progress.update(merged,'body',-1,extra.body[0]))
assert.throws(()=>progress.update(merged,'goal',-1,extra.goal[0]))
// 超过旧版单键限制后，分页与本月报告不读取无关年份。
db.clear()
const history = Array.from({length:2200},(_,i)=>row(2018,1,i+1))
assert.ok(Buffer.byteLength(JSON.stringify(history))>1024*1024)
assert.equal(local.merge({settings:{},history}),history.length)
reads.length=0
assert.deepEqual(store.history(0,1)[0],history.at(-1))
assert.equal(reads.filter(k=>k.includes(':history:')).length,1)
assert.deepEqual(store.history(17,20),history.slice().reverse().slice(17,37))
reads.length=0
const start=new Date(2020,1,1)
const end=new Date(2020,2,1)
const feb=store.recent(start,end)
assert.equal(reads.filter(k=>k.includes(':history:')).length,1)
assert.equal(report(feb,'month',start).sessions,29)
assert.equal(report([],'month',start).example,false)
assert.equal(backup.decode(backup.encode()).history.length,history.length)
console.log('OK: migration, rollback, cross-month updates, progress backup, PR ranking, merge, validation, 2200 sessions and bounded reads')
