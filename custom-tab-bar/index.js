Component({
  data: {
    active: '',
    tabs: [
      { key:'home', text:'首页' },
      { key:'library', text:'动作库' },
      { key:'progress', text:'进展' },
      { key:'me', text:'我的' }
    ].map(tab => ({ ...tab, route:'pages/' + tab.key + '/index' }))
  }
})
