const { actions } = require('./training')

const metrics = [
  { key:'weight', label:'体重', unit:'kg' },
  { key:'fat', label:'体脂率', unit:'%', deltaUnit:'个百分点' },
  { key:'muscle', label:'骨骼肌量', unit:'kg' },
  { key:'waist', label:'腰围', unit:'cm' }
]
const targets = [
  { key:'week', label:'每周训练', unit:'次' },
  ...metrics,
  { key:'lift', label:'动作重量 PR', unit:'kg' }
]
const sections = [
  { key:'body', label:'体测', add:'记体测', edit:'修改体测' },
  { key:'pr', label:'个人纪录 PR', add:'记 PR', edit:'修改成绩' },
  { key:'goal', label:'目标', add:'设目标', edit:'修改目标' }
]
const empty = () => ({ body:[], pr:[], goal:[] })
const pad = n => ('0' + n).slice(-2)
function day(date = new Date()) {
  return date.getFullYear() + '-' + pad(date.getMonth()+1) + '-' + pad(date.getDate())
}
function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date)) return false
  const [y,m,d] = date.split('-').map(Number)
  return y >= 1900 && day(new Date(y,m-1,d)) === date
}
function amount(value,field) {
  if (!['number','string'].includes(typeof value)) throw Error('数值无效')
  const number = Number(value)
  const integer = field.key === 'week' || field.key === 'reps'
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(String(value)) || !(number > 0 && number <= 9999) ||
      (field.key === 'fat' && number > 100) || (integer && !Number.isInteger(number))) {
    throw Error(field.label + (integer ? '请填正整数' : '数值无效'))
  }
  return number
}
function liftName(name) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 24) throw Error('请填写动作名称')
  return name.trim()
}
// 表单和备份共用校验，只保留已知字段。
function entry(type,raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('无效记录')
  if (type === 'goal') {
    const field = targets.find(f => f.key === raw.key)
    if (!field) throw Error('请选择目标项目')
    const goal = { key:field.key, target:amount(raw.target,field) }
    if (goal.key === 'lift') goal.name = liftName(raw.name)
    else if (goal.key !== 'week') {
      if (!['up','down'].includes(raw.direction)) throw Error('请选择目标方向')
      goal.direction = raw.direction
    }
    return goal
  }
  const { date } = raw
  if (!validDate(date)) throw Error('日期无效')
  if (type === 'pr') {
    return { date, name:liftName(raw.name), kg:amount(raw.kg,{label:'重量'}),
      reps:amount(raw.reps,{key:'reps',label:'次数'}) }
  }
  const row = { date }
  for (const field of metrics) {
    const value = raw[field.key]
    if (value !== undefined && value !== '') row[field.key] = amount(value,field)
  }
  if (Object.keys(row).length === 1) throw Error('至少填写一项体测数据')
  return row
}
function id(type,row) {
  return (type === 'goal' ? row.key : row.date) + ':' + (row.name || '')
}
function sorted(type,rows) {
  return type === 'goal' ? rows : rows.sort((a,b) => b.date.localeCompare(a.date))
}
function clean(data) {
  const result = empty()
  for (const {key} of sections) {
    if (!data || !Array.isArray(data[key])) throw Error('进展数据不完整')
    const rows = data[key].map(item => entry(key,item))
    if (new Set(rows.map(row => id(key,row))).size !== rows.length) throw Error('进展记录重复')
    result[key] = sorted(key,rows)
  }
  return result
}
function merge(current = empty(), incoming = empty()) {
  const data = empty()
  let added = 0
  for (const {key} of sections) {
    const known = new Set(current[key].map(row => id(key,row)))
    const fresh = incoming[key].filter(row => !known.has(id(key,row)))
    data[key] = sorted(key,current[key].concat(fresh))
    added += fresh.length
  }
  return { data, added }
}
function update(data,type,index,row) {
  const rows = data[type].slice()
  if (row) {
    if (rows.some((old,i) => i !== index && id(type,old) === id(type,row))) {
      throw Error(type === 'goal' ? '该目标已存在，请直接修改' : '当天已有记录，请直接修改')
    }
    if (index < 0) rows.unshift(row)
    else rows[index] = row
  } else if (index >= 0) rows.splice(index,1)
  return { ...data, [type]:sorted(type,rows) }
}

// 只比较相同动作和单位。重量相同时优先次数更多的成绩。
function records(sessions,manual) {
  const best = new Map()
  function consider(row) {
    const key = row.name + ':' + row.unit
    const old = best.get(key)
    if (!old || row.value > old.value || (row.value === old.value && row.reps > old.reps)) {
      best.set(key,{ ...row, key })
    }
  }
  for (const session of sessions) {
    for (const item of session.items) {
      const move = actions[item.id]
      if (item.phase !== 'formal' || !move) continue
      const weighted = move.unit === '次' && Number(item.weight) > 0
      consider({ name:move.name, unit:weighted ? 'kg' : move.unit,
        value:weighted ? Number(item.weight) : item.reps, reps:weighted ? item.reps : 0,
        date:day(new Date(session.time)), session:session.id })
    }
  }
  manual.forEach((row,index) => consider({ name:row.name, date:row.date, unit:'kg',
    value:row.kg, reps:row.reps, index }))
  return Array.from(best.values()).sort((a,b) => b.date.localeCompare(a.date))
}
function goals(data,best,weekCount) {
  return data.goal.map(goal => {
    const field = targets.find(f => f.key === goal.key)
    const down = goal.direction === 'down'
    let current
    if (goal.key === 'week') current = weekCount
    else if (goal.key === 'lift') {
      const pr = best.find(row => row.name === goal.name && row.unit === 'kg')
      if (pr) current = pr.value
    } else {
      const last = data.body.find(row => row[goal.key] !== undefined)
      if (last) current = last[goal.key]
    }
    const known = current !== undefined
    const gap = known ? Number(((goal.target-current)*(down ? -1 : 1)).toFixed(2)) : null
    const done = known && gap <= 0
    const status = !known ? (goal.key === 'lift' ? '等待首次成绩' : '等待首次体测') :
      done ? '已达成' : '还差 ' + gap + ' ' + (field.deltaUnit || field.unit)
    return { ...goal, id:id('goal',goal), label:goal.name ? goal.name+' PR' : field.label,
      unit:field.unit, current:known ? current : '—', status, done,
      prefix:goal.direction ? (down ? '降至' : '增至') : '目标',
      percent:!goal.direction && known ? Math.min(100,current*100/goal.target) : null }
  })
}
module.exports = { metrics, targets, sections, empty, day, entry, clean, merge, update, records, goals }
