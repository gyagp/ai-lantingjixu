# 兰亭集序 · 神龙本

**[在线观卷](https://gyagp.github.io/ai-lantingjixu/)** · [观看 33.5 秒演示](https://gyagp.github.io/ai-lantingjixu/demo/) · [下载离线版](https://raw.githubusercontent.com/gyagp/ai-lantingjixu/main/兰亭集序.html) · [对照两处“畅”的笔顺](./畅字笔顺对照.jpg)

点击播放，跟随毛笔读完《兰亭集序》的 324 个字。点 **品字** 可慢看一字的提按与转折，点 **赏帖** 可自由放大、旋转完整的神龙本摹卷。

离线使用时，将 **兰亭集序.html** 保存到本地后双击打开。文件包含 Three.js、摹本、笔迹数据、男声朗诵和配乐。推荐使用开启硬件加速的 Chrome 或 Edge。

## 创作模型与素材来源

| 创作环节 | 模型或工具 | 用途 |
| --- | --- | --- |
| 交互设计与编程 | OpenAI Codex（项目署名 GPT-6.3 Astra） | 实现毛笔运动、逐笔显墨、镜头控制和朗诵同步，编写测试 |
| 页面题签 | Google Nano Banana 2（`gemini-3.1-flash-image`） | 生成页面左上角的“兰亭集序”四字题签 |
| 男声朗诵 | Microsoft Azure AI Speech 云健（`zh-CN-YunjianNeural`） | 按句合成人声，设置读音、语气和停顿 |

卷中书法取自唐冯承素摹《兰亭序》神龙本的影像。程序按推演的笔顺逐步显示原图墨迹，Three.js 实时绘制毛笔和卷面。配乐由本地脚本合成。在线观卷和离线播放都使用已备好的素材，无需 API 密钥。

## 功能演示

[演示短片](https://gyagp.github.io/ai-lantingjixu/demo/)从开篇朗诵进入“品字”。第 7 秒开始慢看“暮春之初”的“之”，第 16 秒切换到“山阴之兰亭”的“之”。左上角保留第一处写法，方便比较末笔。第 25 秒进入赏帖，展示缩放与旋转。

演示页收录了[英文帖文](./demo/post.txt)。录制用的英文字幕和对照小图仅出现在短片中。交互版独立运行，无需加载视频。

## 渲染设置

右上角齿轮可切换 **WebGPU** 与 **WebGL**。默认优先使用 WebGPU，不可用时自动回退到 WebGL 2，设置面板显示实际后端。切换时保留镜头和进度。打开 **显示帧率** 后，左上角显示当前后端与最近约 0.75 秒的实际绘制帧率。暂停且镜头静止时会停止重绘，显示 0 FPS。偏好保存在当前浏览器的本地存储中。

## 先品一个字

打开后直接点 **品字**，即可慢看“永”。卷面上只有一支毛笔，笔锋沿底本墨线运动。笔杆随转折改变倾角，笔毫按墨线粗细弯曲和铺开。每个字在原速下约需 4.4 至 12 秒，收笔后提笔回到起点，循环演示。品字期间暂停朗诵和配乐。

想对照两处“畅”，可拖到约 00:41 的“畅叙幽情”，点 **品字**，再点 **下一处** 跳到“惠风和畅”。这两处分别按摹本的“暢”字描线。写完左边的“申”，接着写右上“日”，再往下写。笔速调到 **0.5×** 时更容易看清提按。

在“暮春之初”点选“之”，进入品字，点击 **下一处** 可逐一对看卷中 20 个“之”。“永”、20 个“之”和部分转折、交叉复杂的字按摹本单独描线。其余字先配准笔顺参考路径，再从摹本提取墨线，在交叉处沿原方向接续笔画。切换同字依据简体释文，卷中实际字形可能不同。

## 观整卷

- 点击播放，跟随毛笔从右向左、从上到下显墨。原速全长约 3 分 06 秒。点 **笔速** 以 0.05 倍为步长在 0.25× 至 1.5× 之间调整，或用方括号键微调。整卷使用 Web Audio 分开播放人声和配乐。慢放以加长字间留白为主，同时稍延韵母，句末多留一点余韵。保留声母和原有音高，缺少稳定有声段的字保持原音。原速与快放使用原录音，快放只缩短停顿。可缩短的停顿用尽后优先读完整个字，所以 1.5× 快览全长约 2 分 45 秒。配乐在慢放时会循环。
- 右上角 ⓘ 可查看生僻字读音和完整释文。词语和全文中只给生僻字注音，相同字每次出现都会标出。**赏帖** 时卷面和底部释文均不显示拼音，返回书写后恢复单字拼音。
- **随行** 跟随笔锋，**全卷** 复位看整幅，**赏帖** 暂停并显示完整摹本。滚轮缩放，左键平移，右键拖动可转动和倾斜卷面。触屏支持双指缩放与旋转。用底部加减按钮可以保持随行并改变距离。
- 双击字迹定位并放大，点击释文中的字可以跳读。左右方向键逐字切换，Shift 加左右键切换句子。空格播放或暂停，F 随行，0 全卷，D 切换品字，Esc 退出品字或赏帖。
- 品字时前后按钮逐字切换，进度条仍按全篇选字。返回长卷时，若已换字则从所选位置接续，否则保留进入前的位置。右下角可关闭声音。

## 底本与演绎

王羲之原迹已佚，取唐冯承素摹《兰亭序》神龙本。卷面来自 4513 × 1480 像素的影像，28 行。显墨用同一张图像的像素逐步还原，保留涂改、旁补和鉴藏印。藏印与部分涂改在显墨前即可见。未写区域用图像修补模拟纸面，可能残留痕迹。收卷后与赏帖模式使用完整底图。

运笔次序和提按轻重根据静态墨迹推演。交叠、添改与连笔处尤其有不确定性。朗诵按 36 句、324 字的通行本处理，简体释文与卷上异体、增删有别。Azure Speech 云健男声按文意分段调整语气，字时刻由词边界、音频波形及换行所需的提笔时间估算。慢放时原录音中的连读音节可能有轻微切分痕迹。拼音显示本调。配乐由本地脚本合成。题签使用先前生成的图像，卷上书法来自摹本。

- [故宫博物院藏品说明](https://www.dpm.org.cn/collection/handwriting/228279.html)
- [摹本影像与来源说明](https://commons.wikimedia.org/wiki/File:LantingXu.jpg)
- [Three.js 许可](assets/THREE-LICENSE.txt)

## 工程

| 文件 | 用途 |
| --- | --- |
| src/path.js、src/brush.js | 逐字定位、笔势分析、提笔飞渡与单字循环 |
| src/pen.js | 三维笔杆、笔毫弯曲与提按 |
| src/scroll.js、src/main.js、src/recital.js | WebGPU 与 WebGL 共用的 Three.js 节点材质、显墨、镜头、音频同步和交互 |
| tools/trace.py、tools/ink_order.py、tools/columns.txt、tools/order.txt、tools/boxes.json、tools/hand.json、tools/zhi.json、tools/sequence.json | 行列配准、墨迹分离、路径提取、人工描线和笔顺校正 |
| tools/soundtrack.py、tools/vowels.py | 配乐与人声切分、寻找可轻微延长的有声片段 |
| assets/shenlong.jpg、paper.webp、reveal.png、flight.json | 底卷、临时纸面、显墨时间图、轨迹与墨线半径 |
| poem.txt、reading.txt、assets/timing.json、assets/clips.json、assets/vowels.json、assets/voice.mp3、assets/music.mp3 | 释文、注音、时间表、音轨 |

安装 Node.js、npm 和 Python 3 后执行以下命令。已有素材随工程提供，打包不调用语音或图像服务。

```powershell
npm ci
npm run build
```

打包更新 assets/stage.js 和兰亭集序.html。直接双击 index.html 时会转到同目录单文件，以兼容浏览器对本地纹理的限制。分文件调试可运行 `python -m http.server 8000 --bind 127.0.0.1` 后访问 http://127.0.0.1:8000/ 。

本机安装 Chrome 和 Python Playwright 后，运行 `npm test` 检查离线交互。用 `python tools/test_all.py` 在 1.5 倍速下连播全篇并核对字幕、拼音和收卷画面，约需三分钟。连播测试依赖浏览器实时渲染，宜单独运行。

可用 `python tools/test_ink.py` 检查显墨时间图。该检查使用 NumPy 和 Pillow，逐段采样笔锋下的墨迹，检测交叉处是否留白到下一笔。它还检查两处“畅”的右上部比右下部先显墨。静态摹本无法证明历史笔顺。

用 `python tools/test_voice.py` 检查离线页面的半速朗诵和中途变速。以当前男声录音为例，0.5× 时，324 个字的时长增量中位数为 43 毫秒，321 个字略微延长，其余 3 个保留原音。慢放的主要变化仍是字间停顿。

### 录制演示

安装 Chrome、Python Playwright 和 FFmpeg 后，运行 `python tools/demo/record.py` 从在线页面录制。需要浏览器支持 WebGPU。输出保存在 `work/demo/`，加 `--quick` 只生成抽样截图。录制脚本使用 `tools/demo/opening.mp3` 中的开篇朗诵和 `assets/music.mp3` 中的配乐。

运行 `python tools/demo/validate.py` 检查仓库中的视频、英文帖文和演示页。检查需要 NumPy、Chrome、Python Playwright、FFmpeg 和 FFprobe。

### 调整单字路径

文字按释文从 0 编号到 323。tools/order.txt 每行首项是字序号，后面的每一组数字表示一笔。每两个数字是一个点，第一位为横坐标，第二位为纵坐标，0 至 9 对应 tools/boxes.json 中该字边框的两端。程序按参考顺序和方向匹配实存的墨线。标记为星号的字采用单独描线。tools/hand.json 可覆盖任意字的参考路径，使用该字墨迹边框左上角为原点的像素坐标，斜线表示提笔。20 个“之”的路径在 tools/zhi.json 中，“永”在 tools/trace.py 中。

tools/sequence.json 按字在卷中的位置保存整笔顺序。每项列出接续墨线后的全部笔画编号，编号从 1 起。修改时要保留每一笔且只出现一次。新顺序同时用于笔锋动作与显墨时间图，避免交换次序时截断同一笔。检查右侧上下顺序时还需分辨收尾点、封口横等回到上方的笔画。

只有改动轨迹或底图才需要重新运行 `python tools/trace.py`，依赖 numpy、scipy、opencv-python 和 scikit-image。重做配音时 tools/recite.ps1 使用 Azure Speech 服务，复用 work/man 的逐句缓存。需安装 azure-cognitiveservices-speech，设置环境变量 `SPEECH_KEY` 和 `SPEECH_REGION`（默认 japaneast）。也可登录 Azure CLI，配置 `SPEECH_RESOURCE_GROUP` 和 `SPEECH_ACCOUNT` 来读取当前订阅下的语音密钥。随后以安装 numpy、scipy 且可调用 FFmpeg 的环境运行 `python tools/soundtrack.py` 重建时间表和音轨。改动资源后重新打包。
