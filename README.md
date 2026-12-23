# dsh-turn-outputs

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![DSH plugin](https://img.shields.io/badge/DSH-plugin-4f7cf7)](https://github.com/jietian10/dsh-turn-outputs)
[![DSH](https://img.shields.io/badge/DSH-0.3.0--rc.4-4f7cf7)](https://github.com/jietian10/dsh-turn-outputs)

DeepSeek Harness（DSH）桌面端插件：在会话标题栏**右上角**加一个「产出物」按钮，按轮次查看这次对话里每一轮修改或显式交付的文件。

> 不用再往上翻聊天记录找文件：点一下按钮，每一轮改了什么、交付了什么，一目了然。

![右上角「产出物」按钮](docs/screenshots/header-button.png)

标签 / Topics：`dsh-plugin` · `dsh` · `deepseek-harness` · `deepseek` · `deliverables` · `productivity`

## 亮点

- **右上角常驻入口**：会话标题栏右侧工具区，图标 +「产出物」文字，和原生工具按钮风格一致。
- **按轮次汇总**：最新一轮在最上面，每轮显示轮次、状态、时间、当轮提问摘要、文件数，以及 `+新增 / −删除` 行数。
- **可折叠，长列表更好翻**：
  - 默认只展开**最新一轮**，更早的轮次收起为一行；点击任意轮次标题即可单独展开 / 收起。
  - 面板右上角提供「全部展开 / 收起全部」。
  - 单轮超过 **8** 个文件时默认只列出前 8 个，可点「展开其余 N 个文件」或再收回；轮次标题上的文件数仍是完整数量。
  - 滚动时轮次标题吸顶，不会看着看着忘了这些文件属于哪一轮。
- **两种文件来源**：
  - **显式交付**：`present` 工具交付的文件，保留交付描述与「显式交付」徽标。即使文件后来被删除，仍保留这条记录并标出「文件已不在磁盘」。
  - **文件修改**：DSH `workspaceChanges` 的每轮净变更摘要（Git 变更或文件工具改动，带 `+新增 / −删除` 行数），以及日志中成功的 `write`、`edit`、`str_replace_editor`、`apply_patch` 调用（新建、修改、有改动、移动、删除徽标）。
- **点击预览**：文件仍在磁盘上时，行尾常显 ↗，点击即在右栏打开 DSH 原生文件预览；已丢失的文件行会弱化且不可点。
- **右键复制文件本身**：右键仍在磁盘上的文件行，选择「复制文件」会把**文件本身**以 Windows 文件对象（`CF_HDROP` / FileDrop，复制效果）写入系统剪贴板，可直接在文件资源管理器、聊天窗口等位置粘贴该文件。复制成功轻提示「已复制文件」；文件不存在时简单提示「文件不存在，无法复制」；其它失败提示「复制失败，请稍后重试」。支持键盘 `Shift+F10` / 菜单键打开，`Esc` 或点击别处关闭。
- **刷新与状态**：面板打开时每 3 秒自动刷新，也可手动刷新；加载中、空态、读取失败可重试、文件缺失等都有明确提示。深浅色跟随 DSH 主题。
- **纯本地**：列表只读取本机会话日志、`workspaceChanges` 摘要和文件状态；复制文件只写本机系统剪贴板，不联网上传任何内容。

## 截图

默认只展开最新一轮，旧轮次收起（点一下即可展开）：

![默认折叠状态](docs/screenshots/default.png)

展开某一轮，单轮 10 个文件时先显示前 8 个，底部可展开其余 2 个；行尾可见 `+N −N`：

![单轮展开与文件级折叠](docs/screenshots/turn-expanded.png)

「收起全部」后的紧凑列表，轮次再多也只占几行；每行仍有状态、文件数、增删行数和时间：

![全部收起](docs/screenshots/all-collapsed.png)

## 安装

在 DSH 侧边栏「插件」页点安装，填入本仓库地址即可，无需手动构建（源码即运行文件）：

```
https://github.com/jietian10/dsh-turn-outputs
```

也可以下载仓库 zip，解压后在 DSH「插件」页添加本地目录（`package.json` 所在目录）。

> 插件运行在 DSH 当前 profile 中，会出现在所有会话的会话标题栏右上角。卸载/停用可在「插件」页操作。

## 使用

1. 打开任一有对话的会话。
2. 点会话标题栏右上角的「产出物」。
3. 面板按轮次（最新在最上）列出文件：
   - 点轮次标题：展开 / 收起该轮；
   - 点标题栏「全部展开 / 收起全部」：一次切换所有轮次；
   - 单轮文件超过 8 个：点底部「展开其余 N 个文件」/「收起，仅显示前 8 个」；
   - 点仍在磁盘上的文件：在右栏预览；
   - 右键仍在磁盘上的文件行（或聚焦后按 `Shift+F10` / 菜单键）：点「复制文件」，把文件本身复制到系统剪贴板；文件不存在时只提示「文件不存在，无法复制」。
4. 点面板外部或按 `Esc` 关闭；右上角刷新按钮可手动刷新。

## 数据来源与限制

- 会话数据只读自 DSH `sessionQuery.readSession()`；文件改动计数来自同进程 `workspaceChanges.summary()`。
- 每轮**净变更摘要只保存在 DSH 当前 Host 进程内**。DSH 重启后，旧轮次只能回退到会话日志里成功的文件工具调用（且仅列出当前仍在磁盘上的文件）和显式交付记录；仅由 shell 命令产生、又不在可用摘要里的旧修改无法回溯。
- 一轮里临时创建、随后在轮内删除且从未显式交付的文件不会列出，避免把过程性临时文件当成「产出物」。
- 单轮展示的文件数以 DSH `workspaceChanges` 摘要上限（默认 500）为准，超出时面板会提示。
- 文件/行数归属按记录时为准，不包含之后在 DSH 之外对文件做的改动；行数只来自可用的 `workspaceChanges` 摘要。
- 右键「复制文件」依赖 Windows 剪贴板的文件对象格式（由宿主用 Windows PowerShell STA 写入 `CF_HDROP`）；仅支持 Windows，其它系统会提示不支持。目标应用程序是否接受粘贴文件取决于其自身。
- 已在 **Windows + DSH Desktop 0.3.0-rc.4** 上实测；macOS / Linux 未实测（代码使用跨平台路径 API）。
- 安装后请在「插件」页确认 `dsh-turn-outputs` 已启用；首次安装若当前会话界面未出现按钮，重新打开会话或重启 DSH 即可。

## 开发与测试

纯 JavaScript，无需构建、无运行时依赖：

```bash
node --check index.js
node --check client.js
node --test tests/*.test.mjs
```

结构：

- `index.js`：Host 半，注册认证只读路由 `GET /api/turn-outputs.list?sessionId=`，以及本机文件复制路由 `POST /api/turn-outputs.copy`（校验是当前会话产出物且仍存在后，把文件本身写入 Windows 剪贴板）。
- `lib/fold.js`：把会话事件 + 变更摘要折叠成按轮次分组的产出物列表。
- `client.js`：Client 半，右上角按钮、弹层、折叠/展开、按文件数量折叠、右栏预览、右键复制文件菜单。
- `locale/zh.json`、`locale/en.json`、`icon.svg`：插件管理页展示元数据与图标。

## 许可证

[MIT](LICENSE) © 2026 jietian10
