// Only writes to an in-memory WeChat storage mock.
const assert = require('node:assert/strict')
const train = require('../miniprogram/lib/training')
const store = require('../miniprogram/lib/store')
const local = require('../miniprogram/lib/local')
const backup = require('../miniprogram/lib/backup')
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
assert.deepEqual(backup.preview(imported),{newRows:2,skipped:1,newFavorites:1})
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
console.log('OK: migration, rollback, cross-month updates, merge, validation, 2200 sessions and bounded reads')
