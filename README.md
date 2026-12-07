# 🐵 jset - Tampermonkey Userscripts

🎯 定制你的网页浏览体验

## ✨ 简介

**jset** 是一个 Tampermonkey 用户脚本集合，用于增强和定制网页功能。

> 📝 **什么是 Tampermonkey？**
> Tampermonkey（篡改猴/油猴）是拥有超过 1000 万用户的浏览器扩展，支持 Chrome、Edge、Firefox、Safari 等主流浏览器。它允许你运行自定义 JavaScript 脚本，修改任意网页的行为和样式。

## 📦 脚本列表

| 脚本 | 功能 | 匹配站点 |
|------|------|----------|
| 🚀 [github-enhancement.user.js](./src/github-enhancement.user.js) | GitHub 增强：高速下载、快捷操作 | `github.com` |
| ~~[lucky-hide-menu-items.user.js](./src/lucky-hide-menu-items.user.js)~~ | **已废弃**：Lucky 官方已内置隐藏菜单项功能，无需使用本脚本 | `mylucky.com` |

> 注意：如果是自托管服务、使用的自己的域名，需要自行修改脚本中 `@match` 字段匹配的网址。

> **关于 Lucky 菜单隐藏脚本**
> Lucky 官方版本已支持在面板中直接隐藏/显示菜单项，本仓库的 `lucky-hide-menu-items.user.js` 已无使用必要，保留仅供存档参考，不再维护更新。建议在 Lucky 管理面板内的相关设置中直接配置。

## 🚀 安装方法

### 1️⃣ 安装 Tampermonkey 扩展

- [Chrome 商店](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
- [Firefox 商店](https://addons.mozilla.org/firefox/addon/tampermonkey/)
- [Edge 商店](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd)

### 2️⃣ 安装脚本

**方式一：Install from URL**
1. 点击 Tampermonkey 扩展图标 → "添加新脚本"
2. 切换到"已安装脚本" → 点击右上角的"实用工具"
3. 在"从 URL 安装"处粘贴脚本原始链接

**方式二：复制粘贴**
1. 打开 [src/](./src/) 目录下的脚本文件
2. 复制全部内容
3. Tampermonkey → 添加新脚本 → 粘贴 → 保存 (Ctrl+S)

## ⚙️ 使用说明

以 **GitHub 增强** 脚本为例：

1. 安装脚本后访问 GitHub 任意页面
2. 点击 Tampermonkey 扩展图标
3. 在菜单命令中切换各功能开关（前缀 ✅/❌ 表示当前状态）：
   - 项目列表单文件快捷下载
   - 添加 git clone 命令
   - 加速按钮显示在包名后 (Release)
   - 加速源: gh-proxy.org（5 节点，默认开启）
   - 加速源: ghproxy.net（备用源，默认关闭）
   - 加速源: ghfast.top（备用源，默认关闭）
   - 反馈 & 建议

> 加速源开关同时作用于 Release、Raw、ZIP 与 git clone；Release、Raw 与 ☁ 切换后立即更新，Clone 与已打开的 ZIP 弹窗需刷新页面生效。「加速按钮显示在包名后」切换后当前页立即重排。

## 🛠️ 开发规范

📖 详细的编码规范请参考 [**AGENTS.md**](./AGENTS.md)

### 快速预览

- 🎨 使用 `.user.js` 扩展名
- 📌 必须包含标准元数据块 (`// ==UserScript==`)
- 🌐 注释使用中文
- 🚫 禁止使用 `innerHTML` 和 `eval()`

## 🔗 相关链接

- 📖 [Tampermonkey 官方文档](https://www.tampermonkey.net/documentation.php)
- 🐙 [Violentmonkey API](https://violentmonkey.github.io/api/gm/)
- 📚 [Greasespot Wiki](https://wiki.greasespot.net/)
