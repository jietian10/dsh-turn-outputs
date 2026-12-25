window.__ModuleLoader__.load({
  id: 'dsh-turn-outputs',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback, useId } = React
    const createPortal = ReactDOM && typeof ReactDOM.createPortal === 'function'
      ? ReactDOM.createPortal
      : (ReactDOM && ReactDOM.default && typeof ReactDOM.default.createPortal === 'function'
        ? ReactDOM.default.createPortal
        : null)

    const NS = 'dsh-turn-outputs'
    const ROUTE = 'api/turn-outputs.list'
    const COPY_ROUTE = 'api/turn-outputs.copy'
    const REVEAL_ROUTE = 'api/turn-outputs.reveal'
    const FILES_PER_TURN = 8
    const MENU_WIDTH = 196
    const MENU_HEIGHT = 116

    const zh = {
      'entry.label': '产出物',
      'entry.hint': '查看每轮的文件修改',
      'panel.title': '产出物',
      'panel.subtitle': '按轮次汇总本次对话的文件修改',
      'panel.summary': '{turns} 轮有产出物 · 改动文件点击查看差异对比',
      'panel.summaryTitle': '共 {files} 个文件',
      'panel.summaryEmpty': '还没有产出物',
      'panel.expandAll': '展开全部',
      'panel.collapseAll': '收起全部',
      'panel.expandTurn': '展开第 {turn} 轮',
      'panel.collapseTurn': '收起第 {turn} 轮',
      'panel.showMore': '展开其余 {count} 个文件',
      'panel.showLess': '收起，仅显示前 {limit} 个',
      'panel.refresh': '刷新',
      'panel.loading': '正在读取产出物…',
      'panel.error': '读取产出物失败',
      'panel.errorHint': '请稍后重试；如果一直失败，可能是这个会话的日志不可读。',
      'panel.retry': '重试',
      'panel.refreshError': '刷新失败，请稍后重试',
      'panel.previewError': '打开失败，请重试',
      'panel.emptyTitle': '这次对话还没有文件修改',
      'panel.emptyDesc': '对话中创建、修改或交付文件后，会按轮次出现在这里。',
      'panel.turn': '第 {turn} 轮',
      'panel.files': '{count} 个文件',
      'panel.truncated': '该轮文件较多，仅显示前 {shown} 个',
      'panel.missingFile': '文件已不在磁盘',
      'panel.openFile': '在右栏预览 {name}',
      'panel.openDiff': '在右栏查看 {name} 的修改对比',
      'panel.close': '关闭',
      'panel.fileMenu': '文件操作',
      'panel.rightClickHint': '右键更多操作',
      'panel.viewOriginal': '查看原文件',
      'panel.revealFile': '打开文件位置',
      'panel.revealError': '打开文件位置失败，请重试',
      'panel.revealMissing': '文件不存在，无法打开位置',
      'panel.revealUnsupported': '当前环境不支持打开文件位置',
      'panel.copyFile': '复制文件',
      'panel.copiedFile': '已复制文件',
      'panel.fileMissing': '文件不存在，无法复制',
      'panel.copyUnsupported': '当前系统不支持复制文件',
      'panel.copyError': '复制失败，请稍后重试',
      'status.open': '进行中',
      'status.aborted': '已中止',
      'status.error': '失败',
      'status.max-tokens': '已达输出上限',
      'status.interrupted': '已中断',
      'status.unfinished': '未完成',
      'ops.present': '显式交付',
      'ops.create': '新建',
      'ops.edit': '修改',
      'ops.change': '有改动',
      'ops.move': '移动',
      'ops.delete': '删除',
      'file.binary': '二进制文件',
      'file.oversized': '文件过大，未统计行数',
      'stats.addedLines': '新增行数',
      'stats.deletedLines': '删除行数',
    }

    const en = {
      'entry.label': 'Outputs',
      'entry.hint': 'Review files changed in each turn',
      'panel.title': 'Outputs',
      'panel.subtitle': 'Files changed in each turn of this conversation',
      'panel.summary': '{turns} turns with outputs · Click a changed file to view its diff',
      'panel.summaryTitle': '{files} files in total',
      'panel.summaryEmpty': 'No outputs yet',
      'panel.expandAll': 'Expand all',
      'panel.collapseAll': 'Collapse all',
      'panel.expandTurn': 'Expand turn {turn}',
      'panel.collapseTurn': 'Collapse turn {turn}',
      'panel.showMore': 'Show {count} more files',
      'panel.showLess': 'Show fewer (first {limit})',
      'panel.refresh': 'Refresh',
      'panel.loading': 'Reading outputs…',
      'panel.error': 'Could not read outputs',
      'panel.errorHint': 'Try again in a moment. If it keeps failing, this conversation log may be unreadable.',
      'panel.retry': 'Retry',
      'panel.refreshError': 'Refresh failed. Please try again.',
      'panel.previewError': 'Could not open the view. Please try again.',
      'panel.emptyTitle': 'No file changes yet',
      'panel.emptyDesc': 'Files created, changed or delivered in the conversation will appear here, grouped by turn.',
      'panel.turn': 'Turn {turn}',
      'panel.files': '{count} files',
      'panel.truncated': 'Too many files — showing the first {shown}',
      'panel.missingFile': 'File is no longer on disk',
      'panel.openFile': 'Preview {name} in the sidebar',
      'panel.openDiff': 'Review changes of {name} in the sidebar',
      'panel.close': 'Close',
      'panel.fileMenu': 'File actions',
      'panel.rightClickHint': 'Right-click for more actions',
      'panel.viewOriginal': 'View original file',
      'panel.revealFile': 'Open file location',
      'panel.revealError': 'Could not open the file location. Please try again.',
      'panel.revealMissing': 'File not found; cannot open its location',
      'panel.revealUnsupported': 'Opening the file location is not supported here',
      'panel.copyFile': 'Copy file',
      'panel.copiedFile': 'File copied',
      'panel.fileMissing': 'File not found; cannot copy',
      'panel.copyUnsupported': 'Copying files is not supported on this platform',
      'panel.copyError': 'Copy failed. Please try again.',
      'status.open': 'Running',
      'status.aborted': 'Stopped',
      'status.error': 'Failed',
      'status.max-tokens': 'Output limit reached',
      'status.interrupted': 'Interrupted',
      'status.unfinished': 'Unfinished',
      'ops.present': 'Delivered',
      'ops.create': 'Created',
      'ops.edit': 'Edited',
      'ops.change': 'Changed',
      'ops.move': 'Moved',
      'ops.delete': 'Deleted',
      'file.binary': 'Binary file',
      'file.oversized': 'File too large for line counts',
      'stats.addedLines': 'Added lines',
      'stats.deletedLines': 'Deleted lines',
    }

    const CSS = `
.dto-trigger{display:inline-flex;align-items:center;justify-content:center;gap:5px;flex:none;height:28px;padding:0 9px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:16px;white-space:nowrap;cursor:pointer;transition:background-color .12s ease,color .12s ease}
.dto-trigger svg{display:block;flex:none}
.dto-trigger:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dto-trigger[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dto-trigger:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
.dto-pop{position:fixed;z-index:1200;display:flex;flex-direction:column;width:min(440px,calc(100vw - 16px));overflow:hidden;border:0.5px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-overlay));backdrop-filter:var(--dsw-menu-backdrop-filter,none);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;text-align:left;outline:none}
.dto-pop *,.dto-pop *::before,.dto-pop *::after{box-sizing:border-box}
.dto-head{display:flex;align-items:flex-start;gap:10px;padding:14px 12px 10px 16px;flex:none}
.dto-headtext{flex:1;min-width:0}
.dto-titlerow{display:flex;align-items:center;gap:7px;min-width:0}
.dto-title{font-size:15px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dto-total{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:18px;padding:0 6px;border-radius:9px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-tertiary);font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:11px;line-height:18px;font-weight:500;font-variant-numeric:tabular-nums}
.dto-sub{margin-top:2px;font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dto-headactions{display:flex;align-items:center;gap:2px;flex:none}
.dto-headbtn{display:inline-flex;align-items:center;justify-content:center;height:28px;padding:0 7px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:11.5px;line-height:16px;white-space:nowrap;cursor:pointer}
.dto-headbtn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dto-headbtn:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
.dto-iconbtn{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}
.dto-iconbtn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dto-iconbtn:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
.dto-iconbtn:disabled{opacity:.5;cursor:default}
.dto-spin{animation:dto-spin .9s linear infinite}
@keyframes dto-spin{to{transform:rotate(360deg)}}
.dto-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:0 8px 8px}
.dto-state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:30px 24px 34px;text-align:center;color:var(--dsw-alias-label-secondary)}
.dto-state-icon{display:flex;align-items:center;justify-content:center;width:38px;height:38px;margin-bottom:2px;border-radius:11px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-tertiary)}
.dto-state-title{font-size:13px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary)}
.dto-state-desc{max-width:310px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dto-action{height:28px;margin-top:6px;padding:0 12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:12px;cursor:pointer}
.dto-action:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dto-action:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.dto-turn{padding:4px 4px 4px}
.dto-turn + .dto-turn{margin-top:4px;border-top:0.5px solid var(--dsw-alias-border-l1)}
.dto-turn-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:6px;width:calc(100% + 8px);min-width:0;margin:0 -4px;padding:6px 10px 5px;border:0;border-radius:8px 8px 0 0;background:var(--dsw-specific-menu,var(--dsw-alias-bg-overlay));backdrop-filter:var(--dsw-menu-backdrop-filter,none);color:inherit;font:inherit;text-align:left;cursor:pointer;appearance:none}
.dto-turn-head:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,var(--dsw-specific-menu,var(--dsw-alias-bg-overlay)))}
.dto-turn-head:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
.dto-chev{display:inline-flex;align-items:center;justify-content:center;flex:none;width:16px;height:16px;color:var(--dsw-alias-label-tertiary);transition:transform .14s ease}
.dto-chev[data-expanded="true"]{transform:rotate(90deg)}
.dto-chev svg{display:block}
.dto-turn-name{font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary);white-space:nowrap}
.dto-pill{display:inline-flex;align-items:center;flex:none;height:17px;padding:0 5px;border-radius:5px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:17px;white-space:nowrap}
.dto-pill.is-live{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent);color:var(--dsw-alias-state-business-primary)}
.dto-turn-meta{display:flex;align-items:center;gap:6px;flex:none;margin-left:auto;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
.dto-delta{display:inline-flex;align-items:center;gap:4px;font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:11px;line-height:16px;font-weight:500}
.dto-add{color:var(--dsw-alias-state-success-primary)}
.dto-del{color:var(--dsw-alias-state-error-primary)}
.dto-prompt{margin:2px 6px 5px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:12px;line-height:17px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dto-files{display:flex;flex-direction:column;gap:1px;margin-top:4px}
.dto-row{display:flex;align-items:flex-start;gap:9px;width:100%;padding:7px 6px;border-radius:10px;background:transparent;color:inherit;cursor:pointer;outline:none;text-align:left}
.dto-row:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dto-row:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
.dto-row[aria-disabled="true"]{cursor:default}
.dto-row[aria-disabled="true"]:hover{background:transparent}
.dto-fic{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;margin-top:1px;border-radius:8px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:9px;line-height:1;font-weight:600;letter-spacing:.02em}
.dto-fic-doc{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent);color:var(--dsw-alias-state-business-primary)}
.dto-fic-sheet{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 14%,transparent);color:var(--dsw-alias-state-success-primary)}
.dto-fic-image{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 16%,transparent);color:var(--dsw-alias-state-warn-primary)}
.dto-fic-media{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent);color:var(--dsw-alias-state-business-primary)}
.dto-fic-archive{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 16%,transparent);color:var(--dsw-alias-state-warn-primary)}
.dto-fic-code{color:var(--dsw-alias-label-secondary)}
.dto-rowmain{display:flex;flex:1;flex-direction:column;gap:1px;min-width:0}
.dto-rowtop{display:flex;align-items:center;gap:5px;min-width:0}
.dto-rowname{flex:0 1 auto;min-width:0;font-size:13px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dto-badges{display:inline-flex;align-items:center;gap:4px;flex:none}
.dto-badge{display:inline-flex;align-items:center;height:16px;padding:0 5px;border-radius:4px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);font-size:10px;line-height:16px;white-space:nowrap}
.dto-badge.is-present{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent);color:var(--dsw-alias-state-business-primary)}
.dto-badge.is-create{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 16%,transparent);color:var(--dsw-alias-label-primary)}
.dto-badge.is-delete,.dto-badge.is-missing{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-primary)}
.dto-badge.is-move{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 16%,transparent);color:var(--dsw-alias-state-warn-primary)}
.dto-rowtop .dto-delta{margin-left:auto;flex:none}
.dto-rowpath{font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-caption,var(--dsw-alias-label-tertiary));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dto-rowdesc{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12px;line-height:17px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dto-rownote{font-size:10.5px;line-height:15px;color:var(--dsw-alias-label-secondary)}
.dto-go{display:inline-flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;margin-top:2px;color:var(--dsw-alias-label-tertiary);opacity:.72;transition:opacity .12s ease,color .12s ease}
.dto-go svg{display:block}
.dto-row:hover .dto-go,.dto-row:focus-visible .dto-go{opacity:1;color:var(--dsw-alias-label-primary)}
.dto-row[aria-disabled="true"] .dto-fic{opacity:.55}
.dto-row[aria-disabled="true"] .dto-rowname{color:var(--dsw-alias-label-secondary)}
.dto-row[aria-disabled="true"] .dto-rowpath{opacity:.78}
.dto-more{display:flex;align-items:center;justify-content:center;gap:4px;width:100%;height:28px;margin-top:2px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:11.5px;line-height:16px;cursor:pointer}
.dto-more:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dto-more:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}
.dto-truncated{padding:4px 6px 2px;font-size:10.5px;line-height:15px;color:var(--dsw-alias-label-tertiary)}
.dto-notice{flex:none;margin:0 12px 10px;padding:7px 10px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:17px}
.dto-menu{position:fixed;z-index:1300;min-width:196px;max-width:260px;padding:4px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-overlay));backdrop-filter:var(--dsw-menu-backdrop-filter,none);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary);font-size:12.5px;line-height:18px;text-align:left}
.dto-menu-item{display:flex;align-items:center;gap:8px;width:100%;height:30px;padding:0 8px;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;text-align:left;white-space:nowrap;cursor:pointer}
.dto-menu-item:hover,.dto-menu-item:focus-visible{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);outline:none}
.dto-menu-item svg{display:block;flex:none;color:var(--dsw-alias-label-tertiary)}
.dto-menu-label{min-width:0;overflow:hidden;text-overflow:ellipsis}
.dto-copy-toast{position:absolute;left:50%;bottom:14px;z-index:4;transform:translateX(-50%);max-width:calc(100% - 32px);padding:5px 12px;border-radius:8px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-overlay);font-size:11.5px;line-height:16px;white-space:nowrap;pointer-events:none;box-shadow:var(--dsw-elevation-prominent)}
@media (prefers-reduced-motion:reduce){.dto-trigger{transition:none}.dto-spin{animation:none}.dto-chev{transition:none}}
`

    function dict(t, key, params) {
      let text = t(key)
      if (text === key) return key
      if (params) {
        for (const [name, value] of Object.entries(params)) text = text.replaceAll(`{${name}}`, String(value))
      }
      return text
    }

    function EntryIcon({ size }) {
      return h('svg', {
        width: size || 14, height: size || 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
      },
      h('path', { d: 'M4.1 2.3h4.8l2.9 2.9v8.5H4.1z', stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round' }),
      h('path', { d: 'M8.9 2.5V5.4h2.8', stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round' }),
      h('path', { d: 'M6 8h4.1M6 10.4h2.7', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round' }))
    }

    function RefreshIcon({ spin, size }) {
      const children = [
        h('path', { key: 'a', d: 'M13 8a5 5 0 1 1-1.6-3.65', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
        h('path', { key: 'b', d: 'M11.5 1.9v2.9H8.6', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      ]
      return h('svg', {
        width: size || 15, height: size || 15, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
        className: spin ? 'dto-spin' : undefined,
      }, children)
    }

    function OpenHintIcon() {
      return h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M5.8 4h6.2v6.2', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { d: 'M12 4L4.8 11.2', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }))
    }

    function CopyIcon() {
      return h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 5.5, y: 5.5, width: 8, height: 8, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.25 }),
        h('path', { d: 'M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round' }))
    }

    function FolderIcon() {
      return h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M2.3 4.2A1.2 1.2 0 0 1 3.5 3h2.6l1.4 1.5h5A1.2 1.2 0 0 1 13.7 5.7v5.6a1.2 1.2 0 0 1-1.2 1.2h-9a1.2 1.2 0 0 1-1.2-1.2z', stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round' }))
    }

    function ChevronIcon() {
      return h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M6 3.5L10.5 8 6 12.5', stroke: 'currentColor', strokeWidth: 1.45, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function StateIcon({ kind }) {
      if (kind === 'error') {
        return h('svg', { width: 22, height: 22, viewBox: '0 0 22 22', fill: 'none', 'aria-hidden': true },
          h('circle', { cx: 11, cy: 11, r: 8, stroke: 'currentColor', strokeWidth: 1.4 }),
          h('path', { d: 'M11 6.8v5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
          h('circle', { cx: 11, cy: 14.9, r: 0.9, fill: 'currentColor' }))
      }
      return h(EntryIcon, { size: 21 })
    }

    function categoryOf(ext) {
      if (['md', 'mdx', 'txt', 'pdf', 'doc', 'docx', 'rtf', 'html', 'htm', 'pptx', 'ppt'].includes(ext)) return 'doc'
      if (['csv', 'tsv', 'xlsx', 'xls'].includes(ext)) return 'sheet'
      if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico', 'avif'].includes(ext)) return 'image'
      if (['mp4', 'mov', 'avi', 'mkv', 'mp3', 'wav', 'm4a', 'flac', 'ogg'].includes(ext)) return 'media'
      if (['zip', 'rar', '7z', 'tar', 'gz', 'tgz'].includes(ext)) return 'archive'
      if (['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'json', 'py', 'java', 'go', 'rs', 'c', 'h', 'cpp', 'cs', 'php', 'rb', 'css', 'scss', 'less', 'vue', 'svelte', 'yml', 'yaml', 'toml', 'xml', 'sql', 'sh', 'ps1', 'bat', 'cmd'].includes(ext)) return 'code'
      return 'other'
    }

    function badgesFor(file, t) {
      const badges = []
      const seen = new Set()
      const ops = Array.isArray(file.ops) ? file.ops : []
      const presented = ops.includes('present')
      for (const op of ['present', 'create', 'edit', 'move', 'delete']) {
        if (!ops.includes(op)) continue
        // A delivered file was often created with write in the same turn; the
        // delivery badge carries the useful information, so do not repeat 新建.
        if (op === 'create' && presented) continue
        if (seen.has(op)) continue
        seen.add(op)
        badges.push({ key: op, label: dict(t, `ops.${op}`), cls: op })
      }
      // "change" is inferred from DSH's workspace summary rather than a known
      // tool operation; show a neutral 有改动 only when no specific op is known.
      if (ops.includes('change') && seen.size === 0) {
        badges.push({ key: 'change', label: dict(t, 'ops.change'), cls: 'change' })
      }
      if (!file.exists && !ops.includes('delete') && !ops.includes('move')) {
        badges.push({ key: 'missing', label: dict(t, 'panel.missingFile'), cls: 'missing' })
      }
      return badges
    }

    function reviewOf(file) {
      const review = file && file.review
      if (!review || typeof review !== 'object') return null
      const { seq, index, turn } = review
      if (!Number.isSafeInteger(seq) || seq < 0) return null
      if (!Number.isSafeInteger(index) || index < 0) return null
      if (!Number.isSafeInteger(turn) || turn < 1) return null
      return review
    }

    // DSH's built-in `changes-review` tab: session + `workspace/changes` event seq + turn.
    // The summary index travels as navigation params so the tab selects this file.
    function changesReviewAddress(sessionId, review) {
      return `dsh-resource://changes-review/session/${encodeURIComponent(sessionId)}/${review.seq}/${review.turn}`
    }

    function formatMoment(ms) {
      if (typeof ms !== 'number' || !Number.isFinite(ms)) return ''
      const date = new Date(ms)
      if (Number.isNaN(date.getTime())) return ''
      const now = new Date()
      const sameDay = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()
      try {
        if (sameDay) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
        return date.toLocaleDateString([], { month: 'numeric', day: 'numeric' })
      } catch {
        return ''
      }
    }

    async function requestFileCopy(sessionId, filePath) {
      const response = await fetch(COPY_ROUTE, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sessionId, path: filePath }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok || !body || body.ok !== true) {
        const message = body && body.error && typeof body.error.message === 'string' ? body.error.message : `copy failed (${response.status})`
        const error = new Error(message)
        error.code = body && body.error && typeof body.error.code === 'string' ? body.error.code : undefined
        throw error
      }
      return body
    }

    async function requestFileReveal(sessionId, filePath) {
      const response = await fetch(REVEAL_ROUTE, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sessionId, path: filePath }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok || !body || body.ok !== true) {
        const message = body && body.error && typeof body.error.message === 'string' ? body.error.message : `reveal failed (${response.status})`
        const error = new Error(message)
        error.code = body && body.error && typeof body.error.code === 'string' ? body.error.code : undefined
        throw error
      }
      return body
    }

    function FileRow({ file, t, onPick, onFileMenu }) {
      const review = reviewOf(file)
      const canPreview = file.exists === true
      const canOpen = review !== null || canPreview
      const badges = badgesFor(file, t)
      const ext = typeof file.ext === 'string' ? file.ext : ''
      const typeLabel = (ext || 'file').slice(0, 4).toUpperCase()
      const category = categoryOf(ext)
      const hasDelta = Number.isFinite(file.added) || Number.isFinite(file.deleted)
      const openLabel = review !== null
        ? dict(t, 'panel.openDiff', { name: file.name })
        : canPreview ? dict(t, 'panel.openFile', { name: file.name }) : dict(t, 'panel.missingFile')
      const title = canPreview ? `${openLabel} · ${dict(t, 'panel.rightClickHint')}` : openLabel
      return h('div', {
        className: 'dto-row',
        role: 'button',
        tabIndex: canOpen ? 0 : -1,
        'aria-disabled': canOpen ? undefined : 'true',
        title,
        onClick: () => { if (canOpen) onPick(file) },
        onContextMenu: (event) => {
          event.preventDefault()
          event.stopPropagation()
          if (onFileMenu) onFileMenu(file, event)
        },
        onKeyDown: (event) => {
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault()
            if (onFileMenu) onFileMenu(file, event)
            return
          }
          if (!canOpen) return
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onPick(file)
          }
        },
      },
      h('span', { className: `dto-fic dto-fic-${category}`, 'aria-hidden': true }, typeLabel),
      h('span', { className: 'dto-rowmain' },
        h('span', { className: 'dto-rowtop' },
          h('span', { className: 'dto-rowname', title: file.name }, file.name),
          badges.length > 0
            ? h('span', { className: 'dto-badges' }, badges.map(badge =>
              h('span', { key: badge.key, className: `dto-badge is-${badge.cls}` }, badge.label)))
            : null,
          hasDelta
            ? h('span', { className: 'dto-delta' },
              Number.isFinite(file.added) ? h('span', { className: 'dto-add', title: dict(t, 'stats.addedLines') }, `+${file.added}`) : null,
              Number.isFinite(file.deleted) ? h('span', { className: 'dto-del', title: dict(t, 'stats.deletedLines') }, `−${file.deleted}`) : null)
            : null),
        h('span', { className: 'dto-rowpath', title: file.path }, file.display || file.path),
        file.description ? h('span', { className: 'dto-rowdesc' }, file.description) : null,
        file.binary ? h('span', { className: 'dto-rownote' }, dict(t, 'file.binary')) : null,
        file.oversized ? h('span', { className: 'dto-rownote' }, dict(t, 'file.oversized')) : null),
      canOpen ? h('span', { className: 'dto-go', 'aria-hidden': true }, h(OpenHintIcon)) : null)
    }

    function statusOf(turn, running, t) {
      if (turn.status === 'open') return running ? { label: dict(t, 'status.open'), live: true } : { label: dict(t, 'status.unfinished'), live: false }
      if (turn.status === 'aborted') return { label: dict(t, 'status.aborted'), live: false }
      if (turn.status === 'error') return { label: dict(t, 'status.error'), live: false }
      if (turn.status === 'max-tokens') return { label: dict(t, 'status.max-tokens'), live: false }
      if (turn.status === 'interrupted') return { label: dict(t, 'status.interrupted'), live: false }
      return null
    }

    function TurnSection({ turn, running, t, onPick, onFileMenu, expanded, onToggle, showAll, onToggleFiles, idPrefix }) {
      const status = statusOf(turn, running, t)
      const moment = formatMoment(turn.startedAt ?? turn.endedAt)
      const hasDelta = Number.isFinite(turn.added) && Number.isFinite(turn.deleted) && (turn.added > 0 || turn.deleted > 0)
      const hasOverflow = turn.files.length > FILES_PER_TURN
      const visibleFiles = hasOverflow && !showAll ? turn.files.slice(0, FILES_PER_TURN) : turn.files
      const bodyId = `${idPrefix}-turn-${turn.turn}`
      return h('section', { className: 'dto-turn' },
        h('button', {
          type: 'button',
          className: 'dto-turn-head',
          'aria-expanded': expanded,
          'aria-controls': bodyId,
          title: dict(t, expanded ? 'panel.collapseTurn' : 'panel.expandTurn', { turn: turn.turn }),
          onClick: onToggle,
        },
          h('span', { className: 'dto-chev', 'data-expanded': expanded ? 'true' : 'false' }, h(ChevronIcon)),
          h('span', { className: 'dto-turn-name' }, dict(t, 'panel.turn', { turn: turn.turn })),
          status ? h('span', { className: status.live ? 'dto-pill is-live' : 'dto-pill' }, status.label) : null,
          h('span', { className: 'dto-pill' }, dict(t, 'panel.files', { count: turn.files.length })),
          h('span', { className: 'dto-turn-meta' },
            hasDelta
              ? h('span', { className: 'dto-delta' },
                h('span', { className: 'dto-add' }, `+${turn.added}`),
                h('span', { className: 'dto-del' }, `−${turn.deleted}`))
              : null,
            moment ? h('span', null, moment) : null)),
        expanded ? h(React.Fragment, null,
          turn.prompt ? h('div', { className: 'dto-prompt', title: turn.prompt }, turn.prompt) : null,
          h('div', { className: 'dto-files', id: bodyId }, visibleFiles.map((file, index) =>
            h(FileRow, { key: `${file.path}#${index}`, file, t, onPick, onFileMenu }))),
          hasOverflow
            ? h('button', {
              type: 'button',
              className: 'dto-more',
              'aria-expanded': showAll === true,
              onClick: onToggleFiles,
            }, showAll
              ? dict(t, 'panel.showLess', { limit: FILES_PER_TURN })
              : dict(t, 'panel.showMore', { count: turn.files.length - FILES_PER_TURN }))
            : null,
          turn.truncated ? h('div', { className: 'dto-truncated' }, dict(t, 'panel.truncated', { shown: turn.files.length })) : null)
          : null)
    }

    function fetchTurnOutputs(sessionId, signal) {
      const url = `${ROUTE}?sessionId=${encodeURIComponent(sessionId)}`
      return fetch(url, {
        signal,
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      }).then(async response => {
        const body = await response.json().catch(() => null)
        if (!response.ok) {
          const message = body && body.error && typeof body.error.message === 'string' ? body.error.message : `request failed (${response.status})`
          throw new Error(message)
        }
        if (!body || !Array.isArray(body.turns)) throw new Error('Invalid outputs payload')
        return body
      })
    }

    function encodeSegment(segment) {
      return encodeURIComponent(segment).replace(/%3A/gi, ':')
    }

    function sessionFileAddress(sessionId, path) {
      const normalized = path.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
      const encodedPath = normalized.split('/').map(encodeSegment).join('/')
      return `dsh-resource://file/session/${encodeSegment(sessionId)}/${encodedPath}`
    }

    function fileAddressFor(sessionId, cwd, filePath) {
      const normalized = filePath.replace(/\\/g, '/')
      const absolute = normalized.startsWith('/') || /^[A-Za-z]:[\\/]/.test(normalized)
      if (!absolute) return sessionFileAddress(sessionId, normalized)
      const root = (cwd || '').replace(/\\/g, '/').replace(/\/+$/, '')
      if (root && normalized.startsWith(`${root}/`)) return sessionFileAddress(sessionId, normalized.slice(root.length + 1))
      return sessionFileAddress(sessionId, normalized)
    }

    function TurnOutputsAction(props) {
      const { sessionId, t, sidebarRight, isRunning } = props
      const [open, setOpen] = useState(false)
      const [payload, setPayload] = useState(null)
      const [status, setStatus] = useState('idle')
      const [notice, setNotice] = useState('')
      const [refreshKey, setRefreshKey] = useState(0)
      const [viewState, setViewState] = useState({})
      const [position, setPosition] = useState({ top: 56, right: 16, maxHeight: 520 })
      const [menu, setMenu] = useState(null)
      const [toast, setToast] = useState('')
      const triggerRef = useRef(null)
      const panelRef = useRef(null)
      const menuRef = useRef(null)
      const payloadRef = useRef(null)
      const toastTimerRef = useRef(null)
      const panelId = useId()

      const showToast = useCallback((message) => {
        setToast(message)
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
        toastTimerRef.current = window.setTimeout(() => {
          setToast('')
          toastTimerRef.current = null
        }, 1800)
      }, [])

      const updatePosition = useCallback(() => {
        const rect = triggerRef.current && triggerRef.current.getBoundingClientRect()
        if (!rect) return
        const viewportWidth = window.innerWidth || document.documentElement.clientWidth
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight
        const width = Math.min(440, Math.max(260, viewportWidth - 16))
        const right = Math.max(8, Math.min(Math.max(8, viewportWidth - width - 8), viewportWidth - rect.right))
        const top = Math.max(8, Math.round(rect.bottom + 8))
        const maxHeight = Math.max(220, Math.min(640, viewportHeight - top - 16))
        setPosition({ top, right, maxHeight })
      }, [])

      useEffect(() => {
        setOpen(false)
        setPayload(null)
        payloadRef.current = null
        setStatus('idle')
        setNotice('')
        setRefreshKey(0)
        setViewState({})
        setMenu(null)
        setToast('')
        if (toastTimerRef.current) {
          window.clearTimeout(toastTimerRef.current)
          toastTimerRef.current = null
        }
      }, [sessionId])

      useEffect(() => {
        if (!open) return undefined
        updatePosition()
        const onViewportChange = () => {
          updatePosition()
          setMenu(null)
        }
        window.addEventListener('resize', onViewportChange)
        window.addEventListener('scroll', onViewportChange, true)
        return () => {
          window.removeEventListener('resize', onViewportChange)
          window.removeEventListener('scroll', onViewportChange, true)
        }
      }, [open, updatePosition])

      useEffect(() => {
        if (!open) return undefined
        panelRef.current?.focus?.({ preventScroll: true })
      }, [open])

      useEffect(() => () => {
        if (toastTimerRef.current) {
          window.clearTimeout(toastTimerRef.current)
          toastTimerRef.current = null
        }
      }, [])

      useEffect(() => {
        if (!menu) return undefined
        const first = menuRef.current && menuRef.current.querySelector('.dto-menu-item')
        if (first && typeof first.focus === 'function') first.focus({ preventScroll: true })
        return undefined
      }, [menu])

      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          const target = event.target
          if (menuRef.current?.contains(target)) return
          if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) {
            setMenu(null)
            return
          }
          setMenu(null)
          setOpen(false)
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          if (menu) {
            const returnFocus = menu.returnFocus
            setMenu(null)
            try {
              if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus({ preventScroll: true })
            } catch {}
            return
          }
          setOpen(false)
          triggerRef.current?.focus?.({ preventScroll: true })
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open, menu])

      useEffect(() => {
        if (!open) return undefined
        let stopped = false
        let inFlight = false
        let controller = null
        const run = async (initial) => {
          if (inFlight) return
          inFlight = true
          controller = new AbortController()
          const currentController = controller
          if (initial) setStatus('loading')
          try {
            const data = await fetchTurnOutputs(sessionId, currentController.signal)
            if (stopped) return
            payloadRef.current = data
            setPayload(data)
            setStatus('ready')
            setNotice('')
          } catch (error) {
            if (stopped || (error && error.name === 'AbortError')) return
            if (payloadRef.current) {
              setStatus('ready')
              setNotice(dict(t, 'panel.refreshError'))
            } else {
              setStatus('error')
            }
          } finally {
            inFlight = false
          }
        }
        void run(true)
        const timer = window.setInterval(() => {
          if (document.visibilityState === 'visible') void run(false)
        }, 3000)
        return () => {
          stopped = true
          controller?.abort()
          window.clearInterval(timer)
        }
      }, [open, sessionId, refreshKey, t])

      const toggle = useCallback(() => {
        if (!open) updatePosition()
        setOpen(value => !value)
      }, [open, updatePosition])

      const handlePick = useCallback((file) => {
        const review = reviewOf(file)
        if (review && sidebarRight && typeof sidebarRight.openResource === 'function') {
          try {
            sidebarRight.openResource(changesReviewAddress(sessionId, review), { params: { index: review.index } })
            setOpen(false)
            return
          } catch {
            // A DSH build without the built-in changes-review tab keeps the plain preview.
            if (file.exists !== true) {
              setNotice(dict(t, 'panel.previewError'))
              return
            }
          }
        }
        try {
          if (!sidebarRight || typeof sidebarRight.openResource !== 'function') throw new Error('sidebarRight unavailable')
          const address = fileAddressFor(sessionId, payloadRef.current?.cwd || '', file.path)
          sidebarRight.openResource(address)
          setOpen(false)
        } catch {
          setNotice(dict(t, 'panel.previewError'))
        }
      }, [sessionId, sidebarRight, t])

      const handleViewOriginal = useCallback((file, returnFocus) => {
        setMenu(null)
        try {
          if (!sidebarRight || typeof sidebarRight.openResource !== 'function') throw new Error('sidebarRight unavailable')
          const address = fileAddressFor(sessionId, payloadRef.current?.cwd || '', file.path)
          sidebarRight.openResource(address)
          setOpen(false)
        } catch {
          setNotice(dict(t, 'panel.previewError'))
          try {
            if (returnFocus && returnFocus.isConnected !== false && typeof returnFocus.focus === 'function') {
              returnFocus.focus({ preventScroll: true })
            }
          } catch {}
        }
      }, [sessionId, sidebarRight, t])

      const handleRevealFile = useCallback((file, returnFocus) => {
        const restoreFocus = () => {
          try {
            if (returnFocus && returnFocus.isConnected !== false && typeof returnFocus.focus === 'function') {
              returnFocus.focus({ preventScroll: true })
            }
          } catch {}
        }
        setMenu(null)
        void requestFileReveal(sessionId, file.path).then(() => {
          setNotice('')
          restoreFocus()
        }).catch((error) => {
          const code = error && error.code
          if (code === 'file-not-found') showToast(dict(t, 'panel.revealMissing'))
          else if (code === 'desktop-unavailable') showToast(dict(t, 'panel.revealUnsupported'))
          else setNotice(dict(t, 'panel.revealError'))
          restoreFocus()
        })
      }, [sessionId, showToast, t])

      const openFileMenu = useCallback((file, event) => {
        if (file.exists !== true) {
          showToast(dict(t, 'panel.fileMissing'))
          return
        }
        const native = event && event.nativeEvent ? event.nativeEvent : event
        const target = event && event.currentTarget
        const rect = target && typeof target.getBoundingClientRect === 'function' ? target.getBoundingClientRect() : null
        const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0
        let x = native && typeof native.clientX === 'number' ? native.clientX : 0
        let y = native && typeof native.clientY === 'number' ? native.clientY : 0
        if (!(x > 0 || y > 0)) {
          x = rect ? rect.left + 12 : 8
          y = rect ? rect.bottom : 8
        }
        const maxX = Math.max(8, viewportWidth - MENU_WIDTH - 8)
        const maxY = Math.max(8, viewportHeight - MENU_HEIGHT - 8)
        setMenu({
          file,
          x: Math.max(8, Math.min(x, maxX)),
          y: Math.max(8, Math.min(y, maxY)),
          returnFocus: target && typeof target.focus === 'function' ? target : null,
        })
      }, [showToast, t])

      const handleCopyFile = useCallback((file, returnFocus) => {
        const restoreFocus = () => {
          try {
            if (returnFocus && returnFocus.isConnected !== false && typeof returnFocus.focus === 'function') {
              returnFocus.focus({ preventScroll: true })
            }
          } catch {}
        }
        setMenu(null)
        void requestFileCopy(sessionId, file.path).then(() => {
          setNotice('')
          showToast(dict(t, 'panel.copiedFile'))
        }).catch((error) => {
          const code = error && error.code
          if (code === 'file-not-found') showToast(dict(t, 'panel.fileMissing'))
          else if (code === 'unsupported-platform') showToast(dict(t, 'panel.copyUnsupported'))
          else setNotice(dict(t, 'panel.copyError'))
        }).finally(() => {
          restoreFocus()
        })
      }, [sessionId, showToast, t])

      const setTurnExpanded = useCallback((turn, expanded) => {
        setViewState(prev => ({ ...prev, [turn]: { ...prev[turn], expanded } }))
      }, [])

      const setTurnShowAll = useCallback((turn, showAll) => {
        setViewState(prev => ({ ...prev, [turn]: { ...prev[turn], showAll } }))
      }, [])

      const toggleAllTurns = useCallback(() => {
        if (!payload || payload.turns.length === 0) return
        setViewState(prev => {
          const newest = payload.turns[0].turn
          const everyExpanded = payload.turns.every(turn => {
            const override = prev[turn.turn]
            return override && typeof override.expanded === 'boolean' ? override.expanded : turn.turn === newest
          })
          const next = { ...prev }
          for (const turn of payload.turns) next[turn.turn] = { ...next[turn.turn], expanded: !everyExpanded }
          return next
        })
      }, [payload])

      let running = false
      try {
        running = typeof isRunning === 'function' ? isRunning() === true : false
      } catch {
        running = false
      }
      const newestTurn = payload && payload.turns.length > 0 ? payload.turns[0].turn : null
      const isTurnExpanded = (turn) => {
        const override = viewState[turn.turn]
        return override && typeof override.expanded === 'boolean' ? override.expanded : turn.turn === newestTurn
      }
      const allTurnsExpanded = Boolean(payload && payload.turns.length > 0 && payload.turns.every(isTurnExpanded))

      const trigger = h('button', {
        ref: triggerRef,
        type: 'button',
        className: 'dto-trigger',
        title: dict(t, 'entry.hint'),
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
        'aria-controls': open ? panelId : undefined,
        onClick: toggle,
      }, h(EntryIcon, { size: 14 }), h('span', null, dict(t, 'entry.label')))

      let content = null
      if (!payload && status === 'loading') {
        content = h('div', { className: 'dto-body' },
          h('div', { className: 'dto-state', role: 'status' },
            h('span', { className: 'dto-state-icon' }, h(RefreshIcon, { spin: true, size: 20 })),
            h('span', { className: 'dto-state-desc' }, dict(t, 'panel.loading'))))
      } else if (!payload && status === 'error') {
        content = h('div', { className: 'dto-body' },
          h('div', { className: 'dto-state', role: 'alert' },
            h('span', { className: 'dto-state-icon' }, h(StateIcon, { kind: 'error' })),
            h('span', { className: 'dto-state-title' }, dict(t, 'panel.error')),
            h('span', { className: 'dto-state-desc' }, dict(t, 'panel.errorHint')),
            h('button', { type: 'button', className: 'dto-action', onClick: () => setRefreshKey(value => value + 1) }, dict(t, 'panel.retry'))))
      } else if (payload && payload.turns.length === 0) {
        content = h('div', { className: 'dto-body' },
          h('div', { className: 'dto-state' },
            h('span', { className: 'dto-state-icon' }, h(StateIcon, { kind: 'empty' })),
            h('span', { className: 'dto-state-title' }, dict(t, 'panel.emptyTitle')),
            h('span', { className: 'dto-state-desc' }, dict(t, 'panel.emptyDesc'))))
      } else if (payload) {
        content = h('div', { className: 'dto-body' },
          payload.turns.map(turn => {
            const override = viewState[turn.turn] || {}
            const expanded = isTurnExpanded(turn)
            const showAll = override.showAll === true
            return h(TurnSection, {
              key: turn.turn,
              turn,
              running,
              t,
              onPick: handlePick,
              onFileMenu: openFileMenu,
              expanded,
              showAll,
              idPrefix: panelId,
              onToggle: () => setTurnExpanded(turn.turn, !expanded),
              onToggleFiles: () => setTurnShowAll(turn.turn, !showAll),
            })
          }))
      }

      const panel = open ? h('div', {
        ref: panelRef,
        id: panelId,
        className: 'dto-pop',
        role: 'dialog',
        'aria-label': dict(t, 'panel.title'),
        tabIndex: -1,
        style: { top: `${position.top}px`, right: `${position.right}px`, maxHeight: `${position.maxHeight}px` },
      },
      h('div', { className: 'dto-head' },
        h('div', { className: 'dto-headtext' },
          h('div', { className: 'dto-titlerow' },
            h('span', { className: 'dto-title' }, dict(t, 'panel.title')),
            payload ? h('span', { className: 'dto-total', title: dict(t, 'panel.summaryTitle', { files: payload.totalFiles }) }, payload.totalFiles) : null),
          h('div', { className: 'dto-sub' }, payload
            ? (payload.totalFiles === 0
              ? dict(t, 'panel.summaryEmpty')
              : dict(t, 'panel.summary', { turns: payload.totalTurns, files: payload.totalFiles }))
            : dict(t, 'panel.subtitle'))),
        h('div', { className: 'dto-headactions' },
          payload && payload.turns.length > 0
            ? h('button', {
              type: 'button',
              className: 'dto-headbtn',
              title: dict(t, allTurnsExpanded ? 'panel.collapseAll' : 'panel.expandAll'),
              onClick: toggleAllTurns,
            }, dict(t, allTurnsExpanded ? 'panel.collapseAll' : 'panel.expandAll'))
            : null,
          h('button', {
            type: 'button',
            className: 'dto-iconbtn',
            title: dict(t, 'panel.refresh'),
            'aria-label': dict(t, 'panel.refresh'),
            disabled: status === 'loading',
            onClick: () => setRefreshKey(value => value + 1),
          }, h(RefreshIcon, { spin: status === 'loading' })))),
      content,
      toast ? h('div', { className: 'dto-copy-toast', role: 'status' }, toast) : null,
      notice ? h('div', { className: 'dto-notice', role: 'status' }, notice) : null) : null

      const menuView = menu ? h('div', {
        ref: menuRef,
        className: 'dto-menu',
        role: 'menu',
        'aria-label': dict(t, 'panel.fileMenu'),
        style: { left: `${menu.x}px`, top: `${menu.y}px` },
        onContextMenu: (event) => {
          event.preventDefault()
          event.stopPropagation()
        },
        onKeyDown: (event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          const items = menuRef.current ? Array.from(menuRef.current.querySelectorAll('.dto-menu-item')) : []
          if (items.length === 0) return
          event.preventDefault()
          const at = items.indexOf(document.activeElement)
          const step = event.key === 'ArrowDown' ? 1 : -1
          items[(at + step + items.length) % items.length].focus()
        },
      }, h('button', {
        type: 'button',
        role: 'menuitem',
        className: 'dto-menu-item',
        title: menu.file.path,
        onClick: () => handleCopyFile(menu.file, menu.returnFocus),
      }, h(CopyIcon), h('span', { className: 'dto-menu-label' }, dict(t, 'panel.copyFile'))),
      h('button', {
        type: 'button',
        role: 'menuitem',
        className: 'dto-menu-item',
        title: menu.file.path,
        onClick: () => handleViewOriginal(menu.file, menu.returnFocus),
      }, h(EntryIcon, { size: 13 }), h('span', { className: 'dto-menu-label' }, dict(t, 'panel.viewOriginal'))),
      h('button', {
        type: 'button',
        role: 'menuitem',
        className: 'dto-menu-item',
        title: menu.file.path,
        onClick: () => handleRevealFile(menu.file, menu.returnFocus),
      }, h(FolderIcon), h('span', { className: 'dto-menu-label' }, dict(t, 'panel.revealFile')))) : null

      return h(React.Fragment, null,
        trigger,
        panel && createPortal ? createPortal(panel, document.body) : panel,
        menuView && createPortal ? createPortal(menuView, document.body) : menuView)
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-turn-outputs: dictionaries')
      const t = ctx.locale.bind(NS)

      if (typeof document !== 'undefined') {
        const style = document.createElement('style')
        style.setAttribute('data-plugin', 'dsh-turn-outputs')
        style.setAttribute('data-plugin-css', 'dsh-turn-outputs/panel.css')
        style.textContent = CSS
        document.head.appendChild(style)
        ctx.effect(() => () => style.remove(), 'dsh-turn-outputs: styles')
      }

      const isRunning = (sessionId) => {
        try {
          const state = ctx.sessions?.list?.getSnapshot?.()
          return state?.byId?.[sessionId]?.running === true
        } catch {
          return false
        }
      }

      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'turn-outputs',
        order: 0,
        label: () => t('entry.label'),
      }, props => h(TurnOutputsAction, Object.assign({}, props, {
        t,
        sidebarRight: ctx.sidebarRight,
        isRunning: () => isRunning(props.sessionId),
      }))))
    }

    return {
      inject: ['slots', 'locale', 'sidebarRight', 'sessions'],
      apply,
    }
  },
})
