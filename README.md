<div align="center">

<img src="icon/app-256.png" width="120" alt="Pointers-BOX" />

# Pointers-BOX

**Pointers 资源分享平台官方客户端 —— 打开即浏览资源、一键领取，完全免费**

支持 Windows / Linux / macOS 电脑、Android 手机、鸿蒙手机与 PC；
客户端与 [Pointers 资源分享平台](https://pointers-box.cc.cd/) 同源，资源与公告由平台统一管理，下载即用、不要求账号。

</div>

---

> 本仓库为 Pointers-BOX 客户端的**统一仓库**：`src/` 为跨端主线（Electron，覆盖 Windows / Linux / macOS，并出 Android 包），`desktop-cs/` / `android-kt/` / `harmony-arkts/` 为各端原生线，发布产物统一归档在根目录 `release/`。

## 功能一览

- **资源库** —— 浏览平台发布的资源，分类筛选 / 关键词搜索 / 多种排序，点击资源即领取分享链接
- **首页** —— 今日随机推荐、平台公告（重要更新启动弹窗提醒）、版本日志、快捷入口
- **链接管理** —— 保存你自己常用的资源链接，跨重启保留，一键打开
- **用户设置** —— 本地用户卡片（用户名 / 状态 / 签名 / 头像），保存在本机、不上传
- **主题外观** —— 浅色/深色双主题 + 强调色自定义，玻璃零染色纯光学质感，侧栏与底栏统一折射
- **更新检查** —— 启动自动检测、强制更新提醒、稳定/测试渠道切换、网盘手动下载
- **下载管理** —— Windows 端应用内管理下载任务；Android 端在系统浏览器内下载

**三个承诺**：

- **完全免费** —— 软件与资源均不收取任何费用，没有卡密、会员、付费解锁
- **无需注册登录** —— 下载即用，不要求账号
- **不收集个人信息** —— 软件不会收集你的任何个人数据

## 下载与安装

从 [GitHub Releases 页面](https://github.com/PointersMZX/Pointers-BOX/releases) 下载最新版（文件名中 `x.X.X` 为版本号）：

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| Windows 10 / 11 | `Pointers-BOX_Setup_vX.X.X x64.exe` | 标准版安装包 |
| Windows 7 / 8 | `Pointers-BOX_Setup_vX.X.X_Windows7 x64.exe` | Win7 兼容版安装包 |
| Android | `Pointers-BOX_vX.X.X.apk` | 安卓安装包 |
| Linux | `Pointers-BOX_vX.X.X.AppImage` / `Pointers-BOX_vX.X.X_amd64.deb` | 免安装通用版 / deb 安装包 |
| macOS | `Pointers-BOX_vX.X.X_{arm64,x64}.dmg` | 苹果芯片 / Intel 芯片 |
| 鸿蒙 | `Pointers-BOX_vX.X.X_harmony-phone-signed.hap` / `Pointers-BOX_vX.X.X_harmony-pc-signed.hap` | 鸿蒙手机 / 鸿蒙 PC |

- **Windows**：运行安装程序按向导完成安装即可
- **Android**：允许「未知来源」后安装 APK 即可使用
- **Linux（AppImage）**：`chmod +x` 赋予执行权限后运行；（deb）：`sudo dpkg -i` 安装
- **macOS**：打开 dmg 将应用拖入「应用程序」后，首次打开会被安全提示拦截——Intel 芯片在应用图标上**右键 → 打开**；Apple 芯片（M 系列）提示「已损坏」时，在终端执行一次 `xattr -cr /Applications/Pointers-BOX.app` 即可正常打开
- **鸿蒙**：手机 / PC 分别安装对应 HAP 文件（通过 hdc 命令行或华为应用市场安装）

## 更新

- **Windows**：启动后自动检测新版本，重大更新弹窗提示强制更新；也可在设置页手动检查，或通过「网盘更新」手动下载。更新模式可选稳定版 / 测试版（测试版接受正式版与 Pre releases）
- **Android / 鸿蒙 / Linux / macOS**：应用内检查到新版本后，到 Releases 页面下载新安装包覆盖安装（macOS 替换后若再遇「已损坏」提示，重新执行一次上述 `xattr` 命令即可）

## 交流

- 社区 QQ 群：**335753296**
- 投稿与咨询：`466620751@qq.com`
- 使用遇到问题请加入 QQ 群、发邮件反馈，或开 [Issue](https://github.com/PointersMZX/Pointers-BOX/issues)

## 版权

Copyright © 2026 Pointers-BOX All Rights Reserved

本仓库为 Pointers-BOX 客户端的源码仓库。软件与资源均完全免费：若有任何人（自称作者、平台客服或第三方渠道）以 Pointers-BOX 的名义向你收费、索要卡密或引导购买，均为冒充诈骗，请勿付款，并可通过上方【交流】向作者核实。
