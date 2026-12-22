const store = require('../../lib/store')
const pageSize = 20
Page({
  data:{ rows:[], page:0, more:false },
  onShow() { this.load(this.data.page) },
  load(page) {
    const records = store.history(page*pageSize,pageSize+1)
    this.setData({page, more:records.length>pageSize, rows:records.slice(0,pageSize).map(s => ({
      id:s.id, title:s.label, date:new Date(s.time).getFullYear()+' 年 '+s.date,
      count:s.items.length, sets:s.sets, minutes:s.minutes, cardio:s.cardio.done
    }))})
  },
  previous() { if (this.data.page) this.load(this.data.page-1) },
  next() { if (this.data.more) this.load(this.data.page+1) },
  showRecord:store.showRecord
})
