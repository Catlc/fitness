const examples = require('../data/example-report')
const { actions } = require('./training')
const periods = [
  { key:'week', label:'周', name:'本周' }, { key:'month', label:'月', name:'本月' },
  { key:'quarter', label:'季', name:'本季度' }, { key:'year', label:'年', name:'本年' }
]
const fmt = d => (d.getMonth()+1)+'.'+d.getDate()
function interval(period, date) {
  const y = date.getFullYear()
  const month = date.getMonth()
  if (period === 'week') {
    const day = date.getDate() - (date.getDay()+6)%7
    return [new Date(y,month,day),new Date(y,month,day+7)]
  }
  const span = { month:1, quarter:3, year:12 }[period]
  const start = Math.floor(month/span)*span
  return [new Date(y,start,1),new Date(y,start+span,1)]
}
function chart(data) {
  const max = Math.max(1,...data.trend)
  const bars = data.trend.map((value,i) => ({
    value, label:data.trendLabels[i], height:value ? Math.max(5,Math.round(value/max*120)) : 3
  }))
  return { ...data, bars }
}
function example(period) { return chart({...examples[period], example:true}) }
function report(records,period,now=new Date()) {
  const [start,end] = interval(period,now)
  const [previous] = interval(period,new Date(start.getTime()-1))
  const sessions = records.filter(s => s.time >= start && s.time < end)
  const last = records.filter(s => s.time >= previous && s.time < start).length
  const diff = sessions.length - last
  const minutes = sessions.reduce((sum,s) => sum+s.minutes,0)
  const days = new Date(end.getTime()-1).getDate()
  const labels = {
    week:['一','二','三','四','五','六','日'],
    month:Array.from({length:Math.ceil(days/7)},(_,i) => (i*7+1)+'日'),
    quarter:[1,2,3].map(i => (start.getMonth()+i)+'月'),
    year:Array.from({length:12},(_,i) => i+1)
  }[period]
  const trend = labels.map(()=>0)
  let totalSets = 0
  const dist = {}
  sessions.forEach(s => {
    const date = new Date(s.time)
    const index = period === 'week' ? (date.getDay()+6)%7 :
      period === 'month' ? Math.floor((date.getDate()-1)/7) : date.getMonth()-start.getMonth()
    trend[index] += s.minutes
    s.items.filter(row=>row.phase === 'formal').forEach(row => {
      const part = actions[row.id].muscleGroup
      dist[part] = (dist[part] || 0) + row.sets
      totalSets += row.sets
    })
  })
  const parts = Object.keys(dist).sort((a,b)=>dist[b]-dist[a]).map(name=>({
    name, value:Math.round(dist[name]/totalSets*100)
  }))
  const elapsed = (new Date(now.getFullYear(),now.getMonth(),now.getDate()+1) - start)/86400000
  const frequency = sessions.length/Math.max(1,elapsed/7)
  return chart({
    label:periods.find(p=>p.key===period).name,
    range:start.getFullYear()+' · '+fmt(start)+' – '+fmt(new Date(end.getTime()-1)),
    sessions:sessions.length, minutes, frequency:Number(frequency.toFixed(1))+' 次/周',
    change:diff === 0 ? '与上期持平' : '比上期'+(diff>0?'多':'少')+Math.abs(diff)+'次',
    insight:parts.length ? parts[0].name+'练得最多，共 '+dist[parts[0].name]+' 组。' :
      sessions.length ? '本期暂无正式动作。' : '本期还没有训练记录。',
    parts, trend, trendLabels:labels, example:false
  })
}
module.exports = { periods, report, example, interval }
