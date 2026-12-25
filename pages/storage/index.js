const local = require('../../lib/local')
const backup = require('../../lib/backup')

function size(kb) {
  return kb < 1024 ? kb+' KB' : Number((kb/1024).toFixed(2))+' MB'
}
function message(title,content) {
  wx.showModal({ title, content, showCancel:false })
}
function choose(options) {
  wx.showActionSheet({
    itemList:options.map(o => o.label),
    success:({tapIndex}) => options[tapIndex].run()
  })
}
function cancelled(err) { return /cancel/i.test(err.errMsg || '') }

Page({
  data:{ usage:null, busy:false },
  onShow() { this.refresh() },
  refresh() {
    try {
      const index = local.open()
      const { currentSize, limitSize } = wx.getStorageInfoSync()
      const percent = Math.min(100, currentSize*100/limitSize)
      this.setData({ usage:{
        used:size(currentSize), limit:size(limitSize), percent:percent.toFixed(2),
        sessions:local.count(index), favorites:(index.settings.favorites || []).length,
        pending:!!index.pending, high:percent >= 80
      } })
    } catch (err) { this.setData({usage:null}) }
  },
  exportData() {
    if (this.data.busy) return
    const options = []
    if (wx.shareFileMessage) options.push({label:'导出 JSON 到微信聊天',run:()=>this.exportFile('shareFileMessage')})
    const platform = wx.getDeviceInfo ? wx.getDeviceInfo().platform : ''
    if (wx.saveFileToDisk && ['windows','mac','devtools'].includes(platform)) {
      options.push({label:'保存 JSON 到电脑',run:()=>this.exportFile('saveFileToDisk')})
    }
    options.push({label:'复制备份文本到剪贴板',run:()=>this.copyText()})
    choose(options)
  },
  copyText() {
    try {
      const data = backup.encode()
      if (data.length > 500000) return message('备份较大','请用文件方式导出，避免剪贴板截断。')
      wx.setClipboardData({data,fail:()=>message('复制失败','请尝试文件方式导出。')})
    } catch (e) { message('无法导出','读取训练数据失败，请稍后重试。') }
  },
  exportFile(method) {
    this.setData({busy:true})
    const fileName = 'training-backup-'+Date.now()+'.json'
    const filePath = wx.env.USER_DATA_PATH+'/'+fileName
    const fs = wx.getFileSystemManager()
    const finish = () => {
      fs.unlink({ filePath, fail() {} })
      this.setData({busy:false})
    }
    const fail = err => {
      if (!cancelled(err)) message('导出失败','请检查设备空间或改用备份文本。')
    }
    try {
      fs.writeFileSync(filePath,backup.encode(),'utf8')
      wx[method]({filePath, fileName, fail, complete:finish})
    } catch (err) { finish(); fail(err) }
  },
  importData() {
    if (this.data.busy) return
    const options = []
    if (wx.chooseMessageFile) options.push({label:'从微信聊天选择 JSON',run:()=>this.chooseFile()})
    options.push({label:'读取剪贴板中的备份文本',run:()=>wx.getClipboardData({
      success:res=>this.confirmRestore(res.data), fail:()=>message('读取失败','请允许读取剪贴板或从聊天中选择文件。')
    })})
    choose(options)
  },
  chooseFile() {
    wx.chooseMessageFile({
      count:1, type:'file', extension:['json'],
      success:({tempFiles}) => {
        const file = tempFiles[0]
        if (!file || file.size > backup.maxBytes) return message('文件无效','请选择不超过 12 MB 的 JSON 备份。')
        this.setData({busy:true})
        wx.getFileSystemManager().readFile({
          filePath:file.path, encoding:'utf8',
          success:res=>this.confirmRestore(res.data),
          fail:()=>message('读取失败','请重新选择文件。'),
          complete:()=>this.setData({busy:false})
        })
      },
      fail:err=>{ if (!cancelled(err)) message('无法选择文件','请检查微信版本或改用备份文本。') }
    })
  },
  confirmRestore(text) {
    let data, counts
    try {
      data = backup.decode(text)
      counts = backup.preview(data)
    } catch (err) {
      return message('无法恢复','请检查备份格式和版本。本机记录没有改动。')
    }
    wx.showModal({
      title:'合并到本机？',
      content:'新增 '+counts.newRows+' 次训练、'+counts.newFavorites+' 个收藏、'+counts.newProgress+' 条进展记录。跳过 '+counts.skipped+' 条重复训练，已有进展和设置会保留。',
      confirmText:'确认合并',
      success:({confirm}) => {
        if (!confirm) return
        try {
          const added = local.merge(data)
          this.refresh()
          message('恢复完成','已新增 '+added+' 次训练、'+counts.newProgress+' 条进展记录。')
        } catch (err) {
          message('恢复失败','本机原有数据已保留。请检查可用空间后重试。')
        }
      }
    })
  }
})
