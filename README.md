# METRONOME · 液态玻璃网页节拍器

以 `GUITA_beat` 里的 TEMPO v1.1.3 桌面节拍器为蓝本，重做的浏览器版本（产品名 METRONOME）：

- **功能与交互 1:1**：20–300 BPM、1–12 拍、四级重音、四种细分、四种音色、渐进提速、预备一小节、收藏、12 个扫弦节奏型、全部快捷键。
- **材质换成液态玻璃**：界面主体、侧栏、播放键、收藏条、按钮 / 开关 / 滑块 / 分段控制由 [Glisse](https://glisse.kelvinzhang.ca)（MIT）提供。
- **纯静态 B/S**：一个 `dist/` 就能挂在 GitHub Pages 上，无后端；带 PWA（离线可用、可安装）。

## 本地运行

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # 产物在 dist/
npm run preview    # 预览构建结果
```

## 目录

```
src/
  App.tsx                 窗口、调度循环、全部交互接线
  lib/
    types.ts              设置模型、重音型、节奏型、术语表
    storage.ts            localStorage 读取与字段修复（沿用桌面版键名）
    store.ts              可变设置对象 + useSyncExternalStore 快照
    audio.ts              Web Audio 合成（四种音色 / 预备 / 细分 / 扫弦）
    metronome.ts          提前 120 ms 的音频时钟调度器
    signal.ts / pulse.ts  秒级更新的细粒度信号
  components/             标题栏、摆锤、BPM、节拍灯、走带、侧栏、收藏、Toast
  styles/app.css          版式与动效（沿用桌面版尺寸），玻璃材质覆盖 Glisse
public/                   manifest、Service Worker、PWA 图标
scripts/                  本机验收脚本（截图对照 / 功能 / 降级模式）
```

## 架构要点

- **时钟不进 React**：音频由 `AudioContext` 提前调度，`setInterval(25ms)` 只负责排音符；摆锤、光晕、计时器在 `requestAnimationFrame` 里直接改 DOM。因此 300 BPM 时也不会触发整窗重渲染。
- **设置是可变的单一对象**：调度器按音频时钟读 `store.raw`，界面读不可变快照；改一个 BPM 不会产生两份真相。
- **玻璃分层**：窗口用「低模糊 + 高饱和 + 玻璃边缘」而不是大面积 `backdrop-filter`，避免壁纸漂移时每帧重算整窗背景；小控件（按钮、开关）才用真正的磨砂。

## 部署到 GitHub Pages

1. 仓库设置 → **Settings → Pages → Build and deployment → Source: GitHub Actions**。
2. 推送到 `main`，`.github/workflows/deploy.yml` 会自动构建并发布。
3. 访问 `https://yongkang2.github.io/metronome/`。

`vite.config.ts` 里的 `base: './'` 让同一份构建既能在仓库子路径下运行，也能直接本地打开静态文件。用自定义域名时也无需改动。

## 与原桌面版的差异（如实说明）

| 项 | 桌面版 | 本版 |
| --- | --- | --- |
| 窗口外壳 | WebView2 原生窗口，红绿灯可点 | 网页里的装饰窗口；≤760 px 自动去掉外壳铺满 |
| 拖拽 / 最大化 / 单实例 | 原生窗口能力 | 浏览器不提供；全屏改用 Fullscreen API（`F`） |
| 分发 | `TEMPO.exe` + 单文件 exe | 一个网址 + PWA（可安装、离线） |
| 设置存放 | `%LOCALAPPDATA%\TEMPO` | `localStorage`（键名沿用，换浏览器或清缓存会丢） |
| 控件几何 | 46×28 开关、22 px 圆形滑块 | Glisse 的胶囊形开关与镜头滑块；尺寸随库变化 |
| 标题栏 | 扁平图标 | 四枚玻璃按钮 |
| 音色 / 节奏型 / 快捷键 | — | 完全一致（合成参数逐行移植） |

未做：账号与云同步、收藏导出、原生打包。

## 验收

```bash
npm run build
node scripts/functional.mjs   # 33 项功能断言
node scripts/press-trace.mjs  # 按压手感：延迟、释放稳定、过冲、高光跟随
node scripts/audit.mjs        # 112 格鲁棒性矩阵（视口 × 主题 × 状态）
node scripts/perf.mjs         # 帧节奏、首屏体积、Service Worker 二次加载
node scripts/contrast.mjs     # 关键文字的 WCAG 对比度
node scripts/audio-check.mjs  # 音频节点确实按拍速生成、停止后不再生成
node scripts/fallbacks.mjs    # 降低透明度 / 降低动态效果 的降级截图
node scripts/verify.mjs       # 截图对照、交互、SW、移动端
```

截图写入 `scripts/shots/`（已忽略提交）。本机 Edge headless（GPU 渲染）下的实测结果：

| 维度 | 指标 | 结果 |
| --- | --- | --- |
| 功能 | 33 项断言 | 全通过 |
| 按压 | 反馈延迟 / 释放稳定 / 释放过冲 / 高光跟随 | 23–37ms / 91–187ms / **1.00（无过冲）** / 误差 ≤1.5% |
| 鲁棒性 | 7 视口 × 2 主题 × 8 状态 | **112/112 通过**（无溢出、无截断、无重叠、手机命中区 ≥44px、控制台 0 错误） |
| 性能 | 300 BPM 帧节奏（中位 / P95） | 144.9 / 138.9 fps |
| 性能 | 首屏 gzip | 117.7 KB（限 120 KB） |
| 性能 | Service Worker 二次加载 | 1.8 s，`active` |
| 对比度 | 20 项关键文字 WCAG | 全通过（浅/深主题） |
| 音频 | 120 BPM × 2.1s | 5 振荡器 + 5 噪声，停止后不再新增 |

按压手感按 Apple 规范实现：按下 90ms 缩到 0.97、松手 180ms 无过冲缓回、高光跟随指针；Glisse 自带的欠阻尼弹簧（小按钮按下放大 19%、释放过冲）已通过禁用其 `scale/translate` 并接管运动来消除。

**尚未验证**：真实设备上的声音输出与听感、Safari / Firefox 的玻璃降级、混合 DPI 双屏、长时间后台运行，以及真机上的按压手感。帧率与按压数据来自 headless GPU 渲染，发布前需在真机复测。

## 许可与来源

- 本工程由你提供的 `GUITA_beat` 派生，代码归你。
- [Glisse](https://github.com/0kzh/glisse) · MIT，液态玻璃组件与主题层。
- 字体使用系统字体栈，不含外部字体、图片或统计脚本；声音全部实时合成。