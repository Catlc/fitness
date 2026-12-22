// 将用户确认的训练单绘制在本机，只有用户主动选择分享时才会发送。
function sharePoster(canvas, session, groups, fail) {
  const width = 375
  const height = 196 + groups.reduce((n,g) => n + 44 + g.rows.length*36, 0)
  canvas.width = width * 2
  canvas.height = height * 2
  const ctx = canvas.getContext('2d')
  ctx.scale(2,2)
  const bg = ctx.createLinearGradient(0,0,width,height)
  bg.addColorStop(0,'#e4f6ff')
  bg.addColorStop(1,'#efebff')
  ctx.fillStyle = bg
  ctx.fillRect(0,0,width,height)
  function text(str,x,y,size,color,align) {
    ctx.font = size + 'px sans-serif'
    ctx.textAlign = align || 'left'
    ctx.fillStyle = color
    ctx.fillText(str,x,y)
  }
  text('练什么    /    '+session.date,24,37,14,'#6757e8')
  text(session.label+'训练单',24,78,27,'#1d2940')
  text(session.minutes+' 分钟',350,77,17,'#6757e8','right')
  text(session.items.length+' 个动作   ·   '+session.sets+' 组'+(session.cardio.done?'   ·   有氧 '+session.cardio.minutes+' 分钟':''),24,108,14,'#64748b')
  ctx.fillStyle = 'white'
  ctx.fillRect(16,129,343,height-188)
  let y = 130
  groups.forEach(group => {
    y+=34
    text(group.label,30,y,15,'#6757e8')
    y+=10
    group.rows.forEach(row => {
      y+=32
      text(row.name,30,y,13,'#1d2940')
      text(row.value,345,y,12,'#5c6c83','right')
      y+=4
    })
  })
  text('练什么    ·    实际训练记录',24,height-24,13,'#6757e8')
  wx.canvasToTempFilePath({
    canvas,
    success({tempFilePath}) {
      const preview = () => wx.previewImage({urls:[tempFilePath],fail})
      if (!wx.showShareImageMenu) return preview()
      wx.showShareImageMenu({ path:tempFilePath, fail:e => {
        if (!/cancel/.test(e.errMsg)) preview()
      } })
    },
    fail
  })
}
module.exports = sharePoster
