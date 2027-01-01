export interface KeyboardShortcut {
  readonly label: string;
  readonly keys: readonly string[];
}

export interface KeyboardShortcutGroup {
  readonly title: string;
  readonly shortcuts: readonly KeyboardShortcut[];
}

export const KEYBOARD_SHORTCUT_GROUPS: readonly KeyboardShortcutGroup[] = [
  {
    title: "会话",
    shortcuts: [
      { label: "新建会话标签", keys: ["Ctrl+N", "Ctrl+T"] },
      { label: "在服务器窗口新建会话", keys: ["Ctrl+Shift+N"] },
      { label: "侧边栏搜索会话", keys: ["Ctrl+K"] },
      {
        label: "切换到上一个标签",
        keys: ["Ctrl+Shift+Tab", "Ctrl+PageUp"],
      },
      {
        label: "切换到下一个标签",
        keys: ["Ctrl+Tab", "Ctrl+PageDown"],
      },
      { label: "转到标签 1 至 8", keys: ["Ctrl+1 … Ctrl+8"] },
      { label: "转到最后一个标签", keys: ["Ctrl+9"] },
      { label: "关闭当前标签", keys: ["Ctrl+W", "Ctrl+F4"] },
      { label: "停止正在进行中的会话", keys: ["Esc"] },
    ],
  },
  {
    title: "编辑器",
    shortcuts: [
      { label: "聚焦输入框", keys: ["Ctrl+L"] },
      { label: "发送或追加", keys: ["Enter"] },
      { label: "排队发送（仅运行中）", keys: ["Ctrl+Enter"] },
      { label: "将队尾消息移回输入框（输入框为空时）", keys: ["Alt+↑"] },
      { label: "换行", keys: ["Shift+Enter"] },
      { label: "复制当前 AI 回答 Markdown", keys: ["Ctrl+Shift+C"] },
    ],
  },
  {
    title: "项目",
    shortcuts: [
      { label: "打开项目选择器（仅新会话）", keys: ["Ctrl+O"] },
    ],
  },
  {
    title: "面板",
    shortcuts: [
      { label: "在输入框与消息区之间切换焦点", keys: ["F6"] },
      { label: "消息区向上或向下翻页（输入框或消息区聚焦时）", keys: ["PageUp", "PageDown"] },
      { label: "消息区向上或向下滚动（聚焦后）", keys: ["↑", "↓"] },
      { label: "转到已加载消息顶部或底部（聚焦后）", keys: ["Home", "End"] },
      { label: "显示或隐藏侧边栏", keys: ["Ctrl+B"] },
      { label: "进入或退出专注模式", keys: ["Ctrl+Shift+F"] },
      { label: "显示或隐藏限额详情", keys: ["Alt+L"] },
    ],
  },
  {
    title: "应用",
    shortcuts: [
      { label: "进入或退出全屏", keys: ["F11"] },
      { label: "打开设置", keys: ["Ctrl+,"] },
      { label: "显示键盘快捷键", keys: ["Ctrl+/"] },
      { label: "打开协议检查器", keys: ["Ctrl+Shift+D"] },
      { label: "关闭当前窗口", keys: ["Ctrl+Shift+W"] },
      { label: "退出程序", keys: ["Ctrl+Q"] },
      { label: "关闭最上层浮层", keys: ["Esc"] },
    ],
  },
];
