// 图片选择（v2.8.1）：安卓/鸿蒙 WebView 走隐藏的 <input type="file" accept="image/*"> 拉起系统
// 文件选择器（WebView 的 onShowFileChooser → ACTION_GET_CONTENT，不需要存储权限）；
// 读入后按最长边缩到 256px 转 dataURL，与桌面端 avatar:pick 行为一致（不写服务器、只存本机配置）。
export function pickImageDataUrl(maxSide = 256): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null)
      return
    }
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.style.position = 'fixed'
    input.style.left = '-9999px'
    input.style.top = '0'
    let settled = false
    const cleanup = (): void => {
      window.removeEventListener('focus', onFocus)
      input.remove()
    }
    const done = (v: string | null): void => {
      if (settled) return
      settled = true
      cleanup()
      resolve(v)
    }
    // 取消选择：回到窗口时 change 未触发（部分 WebView 不发 cancel 事件，用 focus 兜底）
    const onFocus = (): void => {
      window.setTimeout(() => {
        if (!input.files || input.files.length === 0) done(null)
      }, 600)
    }
    input.addEventListener('change', () => {
      const file = input.files && input.files[0]
      if (!file) {
        done(null)
        return
      }
      const reader = new FileReader()
      reader.onerror = () => done(null)
      reader.onload = () => {
        const raw = typeof reader.result === 'string' ? reader.result : ''
        if (!raw) {
          done(null)
          return
        }
        const img = new Image()
        img.onerror = () => done(null)
        img.onload = () => {
          try {
            const w = img.naturalWidth || img.width
            const h = img.naturalHeight || img.height
            if (w <= 0 || h <= 0) {
              done(raw)
              return
            }
            const scale = Math.min(1, maxSide / Math.max(w, h))
            const cw = Math.max(1, Math.round(w * scale))
            const ch = Math.max(1, Math.round(h * scale))
            const canvas = document.createElement('canvas')
            canvas.width = cw
            canvas.height = ch
            const ctx = canvas.getContext('2d')
            if (!ctx) {
              done(raw)
              return
            }
            ctx.drawImage(img, 0, 0, cw, ch)
            done(canvas.toDataURL('image/jpeg', 0.9))
          } catch {
            done(raw)
          }
        }
        img.src = raw
      }
      reader.readAsDataURL(file)
    })
    input.addEventListener('cancel', () => done(null))
    window.addEventListener('focus', onFocus)
    document.body.appendChild(input)
    input.click()
  })
}
