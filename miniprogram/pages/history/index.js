const store = require('../../lib/store')
Page({
  data:{ rows:[] },
  onShow() {
    this.setData({rows:store.history().map(s => ({
      id:s.id, title:s.label, date:new Date(s.time).getFullYear()+' 年 '+s.date,
      count:s.items.length, sets:s.sets, minutes:s.minutes, cardio:s.cardio.done
    }))})
  },
  showRecord:store.showRecord
})
