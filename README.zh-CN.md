# 太虚悬境 · The Hanging Realm

一座悬在云海之上的宏大中国山水仙境，完全由 Three.js 程序化生成。没有外部模型、贴图、天空盒或音频文件：山峰、屋瓦、云海、仙鹤、灯笼、行人、匾额与古琴声都在浏览器里实时构建。

**在线访问：** [English edition](https://guoyunfeifeifei.github.io/taixu-hanging-realm/) · [中文版](https://guoyunfeifeifei.github.io/taixu-hanging-realm/zh.html)  
**GitHub 仓库：** https://github.com/guoyunfeifeifei/taixu-hanging-realm

![太虚悬境](screenshots/hero-ui-zh.png)

## 双语版本

| 版本 | 源页面 | 本地开发 | GitHub Pages |
| --- | --- | --- | --- |
| 英文版（默认） | `index.html` | `http://127.0.0.1:5173/` | https://guoyunfeifeifei.github.io/taixu-hanging-realm/ |
| 中文版 | `zh.html` | `http://127.0.0.1:5173/zh.html` | https://guoyunfeifeifei.github.io/taixu-hanging-realm/zh.html |

两个页面共用同一套 WebGL 场景，只在文案上不同。顶栏的地球按钮用于切换语言。英文版里，界面标签、取景标题与说明、提示气泡、页面元信息、建筑匾额以及声音按钮均为英文；中文版保留原版题字、匾额与文案。

## 影片

基于同一场景渲染了 28 秒的英文版与中文版两部影片，均为 1920×1080、24fps，共用同一原创程序化配乐，分镜依次覆盖远景、中景、近景与特写。

**英文版《The Hanging Realm》**（`video.html`）

- 成片（本地保留，未提交到仓库）：`video/final/the-hanging-realm.mp4`，28.00 秒、672 帧，H.264 High、yuv420p、BT.709，AAC 48kHz 立体声，约 -16 LUFS。
- 分镜文档与分镜图：`video/storyboard.md`、`video/storyboard.jpg`。
- 海报：`video/poster.jpg`。
- QA 抽帧图与静帧：`video/qa-sheet.jpg`、`video/stills/`。
- 重新渲染：`npm run video`。

**中文版《太虚悬境》**（`video-zh.html`）

- 成片（本地保留，未提交到仓库）：`video/final/the-hanging-realm-zh.mp4`，28.00 秒、672 帧，H.264 High、yuv420p、BT.709，AAC 48kHz 立体声，约 -16 LUFS；画面文案、片头片尾与建筑牌匾均为中文，片尾指向中文版页面 `/zh.html`。
- 分镜文档与分镜图：`video/storyboard.zh.md`、`video/storyboard-zh.jpg`。
- 海报：`video/poster-zh.jpg`。
- QA 抽帧图与静帧：`video/qa-sheet-zh.jpg`、`video/stills-zh/`。
- 重新渲染：`npm run video:zh`。

环境要求与完整流程见 `video/README.md`。

## 运行

```bash
npm install
npm run dev      # 英文版在 /，中文版在 /zh.html
npm run build    # 同时构建双语页面到 docs/，供 GitHub Pages 使用
npm run preview  # 预览 docs/
npm run shoot    # 可选：重新截取 screenshots/ 成品图
npm run qa       # 可选：双语桌面端与移动端冒烟测试
```

`npm run shoot` 与 `npm run qa` 会自行启动预览服务并驱动本机 Chromium 浏览器。脚本会自动寻找 Edge、Chrome、Thorium 或 Chromium，也可以用环境变量 `CHROME_PATH` 指定。

## 世界里有什么

- **一座悬空巨岛**：约 1350 × 1000 世界单位，主峰高出云海约 750 单位；岛底收拢成下悬岩根与垂石，且不会从山体内部穿出地表。
- **天柱峰与右侧群峰**：喀斯特石柱、山脊与幽谷，以石青、石绿、赭石与泥金铺陈青绿山水。
- **天阙宫**：承露殿、紫宸殿、天阙宫三重台地递进，金色歇山式屋顶、斗拱额枋、白石栏杆、格子窗、檐下灯笼与两座青绿重檐角亭。
- **云梯**：自南天门起三百二十余级石阶，绕过天池西岸盘旋而上，沿途石栏与灯柱相伴。
- **天池**：湖心映月亭、九曲折桥、荷叶莲花、两叶小舟，以及自承露殿前落入湖中的宫阙飞瀑；溪水出湖后沿岛缘跌落成悬瀑。
- **桃源村**：黛瓦白墙的屋舍、湖边小亭、竹篱、金黄油菜花田与青绿茶垄、竹林，以及一棵挂灯系红绸的巨型桃树。
- **蓬莱东屿**：含塔刹约 120 单位高的八角九重塔、挂灯石拱桥、登岛石道、松桃与屿边飞瀑。
- **瀛洲西屿**：重檐水榭与迎风斜出的巨松。
- **四条瀑布**：岛缘悬瀑、东西两屿飞瀑、宫阙入湖飞瀑。
- **活的天空**：程序化天穹与日/月轮、卷云、星子，两层流动云海、实例化广告牌云团、山腰云带、瀑底水雾、漂浮碎石与远山浮岛。
- **微小的人间**：约四十名身着长袍的小人（部分提灯）在云梯与石桥往返，在南天门、村落、天池、宫前与塔下驻足；十六只丹顶鹤绕峰盘旋；桃花瓣与萤火流转。
- **程序化环境声**（可选，点“云音”或按 M）：山风、远处瀑声、D 宫调暖色长音、类古琴拨弦与清磬，全部由 Web Audio 实时合成。

## 尺度

行人高约 2.3 至 2.6 世界单位；主峰约 750 单位；殿宇高 15 至 25 单位；宝塔约 120 单位；巨型桃树约 105 单位。行人、舟船、灯柱与栏杆把“人”缩成山间一芥，强调天地的辽阔。

## 操作

| 操作 | 效果 |
| --- | --- |
| 拖动 | 环绕取景 |
| 滚轮或双指捏合 | 拉近拉远 |
| 右键拖动或双指拖动 | 平移 |
| `1` 至 `6` | 切换六景 |
| `H` | 隐藏或显示界面 |
| `P` | 开启或停止六景自动巡游 |
| `M` | 开关云音 |
| `Esc` | 停止巡游 |

顶部可切换四种天光、云音、巡游、中英文版本与隐藏界面。触屏支持单指旋转与双指缩放。

### 六景

| 序号 | 英文 | 中文 | 画面 |
| --- | --- | --- | --- |
| I | The Hanging Realm | 天阙远眺 | 全景：悬空主岛、东西二屿、日月与云海 |
| II | The Cloud Stair | 云梯问天 | 云梯、灯柱、宫阙与宫阙飞瀑 |
| III | Mirror Lake | 天池镜影 | 天池、九曲桥、映月亭与宫前飞瀑 |
| IV | Peach Blossom Village | 桃源人家 | 巨型桃树、村舍、花田、竹林与花瓣 |
| V | Penglai Pagoda | 蓬莱飞阁 | 石桥、蓬莱东屿、九重塔与云海 |
| VI | Sea of Clouds | 云海俯瞰 | 高位俯瞰整座群岛浮于云海之上 |

### 四种天光

- **晨曦**：冷蓝高空、杏色地平线、暖金主光与柔和灯晕。
- **青岚**：青绿白日，云白天青。
- **暮金**：紫橙落日、强轮廓光，灯火与萤火渐起。
- **月夜**：靛蓝夜空、银月星辰，宫阙、桥灯与宝塔成为画面主角。

## URL 参数

| 参数 | 取值 | 说明 |
| --- | --- | --- |
| `view` | `hero`、`stairs`、`lake`、`village`、`pagoda`、`abyss` | 初始取景 |
| `theme` | `dawn`、`qinglan`、`dusk`、`moon` | 初始天光 |
| `ui` | `0` 或 `1` | `0` 隐藏所有界面与叠加层（包括恢复按钮），便于纯净截图 |
| `intro` | `0` 或 `1` | `0` 跳过开场推镜 |
| `t` | 秒数 | 冻结世界时间 |
| `spin` | `1` | 开启缓慢自动环绕 |
| `quality` | `low` | 降低阴影贴图与像素比 |

示例：

- `/?view=pagoda&theme=dusk&ui=0&intro=0&t=0`（英文版）
- `/zh.html?view=lake&theme=moon&intro=0`（中文版）

## 确定性接口

`window.__app` 提供截图、录制与测试接口：

```js
__app.view('lake', { instant: true }); // 切换取景（默认瞬时）
__app.theme('moon');                   // 切换天光
__app.setTime(12.5);                   // 冻结时间
__app.seekFrame(48, 24);               // 跳到第 48 帧 @ 24fps
__app.resume();                        // 恢复时间流动
__app.views(); __app.themes();
__app.state();                         // 版本、取景、天光、时间、相机、巡游状态等
```

## 目录结构

```
index.html                  英文版页面（默认，部署在根路径）
zh.html                     中文版页面（部署在 /zh.html）
src/
  main.js                   场景装配、渲染器、后期、镜头编排、界面逻辑
  i18n.js                   双语词典（六景、天光、提示、加载语、匾额映射）
  style.css                 玻璃拟态界面、加载动画、双语排版与响应式规则
  audio.js                  Web Audio 程序化环境声
  textures.js               画布生成的云朵贴图、瓦垄、匾额、颗粒
  world/
    layout.js               峰、台地、路径、桥、人物与六景机位
    noise.js                确定性随机、值噪声、fBm、山脊噪声
    terrain.js              极坐标浮岛、岛底、解析高度场、岩石材质、远山
    themes.js               四套天光、天空、水体与自发光配置
    materials.js            建筑、植被与道具共享的 PBR 材质
    sky.js                  天穹着色器、星子、云海面、实例化云团
    water.js                天池、溪流、瀑布、小舟、荷花
    architecture.js         屋顶、殿宇、亭、塔、山门、云梯、桥与灯笼
    vegetation.js           实例化森林、桃林、竹丛、巨桃树、巨松与浮石
    life.js                 小人、仙鹤、花瓣、萤火
public/
  favicon.svg, og-image.jpg  站点图标与分享缩略图
docs/                       GitHub Pages 使用的生产构建（双语页面 + 共享资源）
scripts/
  browser.mjs               测试脚本共用的本机浏览器查找工具
  shoot.mjs                 自带预览服务并截取 screenshots/
  qa.mjs                    双语桌面端与移动端冒烟测试
  video-render.mjs          双语影片逐帧截图、配乐渲染、响度归一编码与 QA
  video_graphics.py         双语分镜图与 QA 抽帧图合成
video.html, video-zh.html, src/video.*  1920×1080 英文版 / 中文版固定舞台、字幕叠加与离线配乐
video/                      双语分镜、海报、静帧、QA 图与本地成片 MP4
screenshots/                最终截图
```

## 实现要点

- **全程序化、确定性**：所有布置来自带种子的随机数或统一高度场，每次打开都得到同一座山。
- **地形**：主岛是 5.1 万顶点的极坐标网格，由解析高度场驱动（峰群、脊状细节、湖盆、溪槽、建筑台地、云梯走廊）。同一套高度场同时用于种树、贴建筑、找瀑布口与计算每个小人的落脚高度。地形材质在 `MeshStandardMaterial` 上注入程序化裂隙、层理与地衣细节，近景依然清晰。
- **屋顶与匾额**：歇山式屋顶与八角塔檐都是带凹曲面与翘角的参数网格，外缘用管状几何勾出金色檐口、垂脊与正脊吻兽；瓦面为无缝画布瓦垄贴图。匾额也是画布贴图，按页面语言本地化：中文页保留毛笔题字，英文页改用衬线大写英文。
- **云**：实例化顶点着色器实现广告牌（每种云贴图一次绘制调用）。贴图 RGB 存柔和明暗，Alpha 存羽化轮廓；多层叠加后云团自带受光顶与冷色腹。下方云海是带伪方向光的 fBm 着色器平面。
- **后期**：HDR 渲染目标 → UnrealBloom → OutputPass（ACES 色调映射 + sRGB）→ 轻量调色（饱和度、冷暖分离、暗角与静态颗粒）。桌面开启 MSAA，移动端 / 低画质降低采样、阴影分辨率与像素比。
- **夜景**：灯笼本体为实例化椭球，光晕全部合批为一个加色 Points 绘制；窗纸、灯笼与塔顶明珠的自发光随天光切换；宫前、村落、湖心亭与塔下各有一盏暖色点光源。
- **离线可用**：字体（Noto Serif SC、Ma Shan Zheng、Cormorant Garamond）通过 `@fontsource` 打包，运行时零网络请求。
- **竖屏适配**：每个取景带 `mobileScale`，竖屏时相机自动后拉，让整座悬空世界仍能落入画幅；英文长文案在桌面与 390×844 移动端均有单独排版规则。

## GitHub Pages

生产构建位于 `main` 分支的 `docs/` 目录，Pages 设置为从该目录发布。

```bash
npm run build
git add docs && git commit -m "Update site build"
git push
```

`docs/index.html` 是部署在站点根路径的英文版，`docs/zh.html` 是中文版，两页以相对路径共享 `docs/assets/`。构建目录包含 `.nojekyll`，GitHub Pages 会按静态文件原样发布。

## 截图

| 文件 | 内容 |
| --- | --- |
| `hero-ui.png` | 英文版桌面主视图（含界面，1920×1080） |
| `hero-ui-zh.png` | 中文版桌面主视图（含界面，1920×1080） |
| `ui-lake-moon.png` | 英文版月夜天池与宫阙飞瀑 |
| `ui-lake-moon-zh.png` | 中文版月夜天池与宫阙飞瀑 |
| `hero-dawn.png`、`hero-qinglan.png`、`hero-dusk.png`、`hero-moon.png` | 四种天光下的纯净主视图 |
| `view-stairs.png`、`view-lake.png`、`view-village.png`、`view-pagoda.png`、`view-abyss.png` | 晨曦下的其余五景 |
| `mobile-hero.png`、`mobile-village.png` | 英文版 390×844 移动端 |
| `mobile-hero-zh.png` | 中文版 390×844 移动端 |

## 许可

本仓库代码与生成截图供项目所有者使用。第三方依赖遵循各自许可：Three.js（MIT）、Vite（MIT），以及通过 `@fontsource` 引入的 SIL Open Font License 字体。
