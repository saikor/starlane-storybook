# P0 实现决策与资源清单

2026-12-02。实现提交：`3e353d7`。代码实现与静态/逻辑验证记录，尚无微信编译、Android真机或孩子试玩证据。

## 1. 技术路线与参考

原生小程序＋原生movable-area/movable-view处理跟手拖动，业务层只在操作结束保存，不在每帧同步写盘。贴纸坐标按可移动空间归一化，重新测量后映射到像素。层级由物件数组顺序表示，不重复维护两份层级状态。拖动默认无惯性和位置补间，待真机验证事件顺序和触感。

已实际读取微信官方示例的JS、WXML及MIT许可，版本为`0fe5c7df8e90582dd0b89e283df7fe32e04413f9`：

- [官方movable-view示例](https://github.com/wechat-miniprogram/miniprogram-demo/tree/0fe5c7df8e90582dd0b89e283df7fe32e04413f9/miniprogram/packageComponent/pages/view/movable-view)
- [官方项目配置](https://github.com/wechat-miniprogram/miniprogram-demo/blob/0fe5c7df8e90582dd0b89e283df7fe32e04413f9/project.config.json)
- [官方MIT许可证](https://github.com/wechat-miniprogram/miniprogram-demo/blob/0fe5c7df8e90582dd0b89e283df7fe32e04413f9/LICENSE)

采用其展示的原生组件能力及属性绑定方式，项目未复制官方示例文件或引入第三方库。贴纸数据、操作历史、归一化坐标、持久化及页面控制自行实现。官方演示足以验证候选API的存在，不能证明当前手机事件时序或性能；仍待实际工具及真机检查。

未采用完整网页设计编辑器、物理引擎、全科练习App或云开发，避免给单页原型增加DOM适配、网络与构建依赖。没有执行第三方项目的安装/运行。后续确需复制模块时再附文件级来源和许可，不把README级筛选当作代码已验证。

## 2. 存档与编辑边界

- 副本使用独立ID；操作产生新场景，撤销历史记录动作前的快照，同一次拖动只计一步。
- 存档带schemaVersion，加载校验素材、坐标、ID及表情；可识别的上次有效内容另存备份。
- 读取异常、损坏或未知版本时保护主存档；有备份则临时加载，但不会默认覆盖异常主数据。家长可选择保留或明确替换。
- 写入失败保留当前内存场景并显示重试；不宣称事务级持久化，也不承诺操作系统强制杀进程前未完成的写入必定保留。
- 目前单页/单设备，不支持跨设备或备份导出。P2扩展多页时必须设计迁移，不能把现有作品直接丢弃。

## 3. 资源清单

| 路径 | 来源与生成方式 | 用途与状态 |
|---|---|---|
| assets/stickers/*.png，8张 | 本仓库scripts/generate-prototype-assets.js用几何图形生成，无外部图像输入 | 原型占位，192×192透明PNG；不代表最终美术；嘴形由页面叠加 |
| assets/audio/chime.wav | 同脚本合成三音符，16kHz单声道PCM | 测试声音重播、静音和生命周期，不是教学语音 |
| assets/audio/welcome.wav | 本机Microsoft Huihui Desktop，System.Speech离线生成 | 欢迎短句；生成成功及文件结构已检查，尚未人工试听或真机播音验证 |
| 场景背景 | WXSS几何布局 | 原型小店及白纸；暂无外部美术素材 |

欢迎语音文案：“欢迎来到星星街。选一个朋友，摆出你的小世界。”可通过scripts/generate-prototype-voice.ps1再生成。Microsoft语音引擎不是本项目分发内容；音频不是声称自行录制或第三方开源语音。公开分发前核对生成音频的适用条款或换为家长授权录音，不把仓库MIT代码许可自动扩张到语音引擎/字体/系统emoji。

## 4. 本轮实际验证

环境：Windows，Node.js v24.22.3。执行：`node --test`，16项通过；`node scripts/check-project.js`通过。额外用XML兼容方式检查WXML标签嵌套通过（将wx:else布尔属性临时规范化后解析，未改源码）；此方法不是微信编译器。几何小兔PNG已打开检查，无全页面视觉验收。

覆盖：副本隔离、动作撤销、归一化坐标、层级、一次拖动一步历史、读写故障、未知存档保护、备份恢复、播放停止，以及用模拟wx的页面逻辑验证后台结束拖动和保存重试。页面测试不模拟原生movable-view、不渲染WXML，不证明实际触摸事件顺序。

微信编译/模拟器：未执行，工具尚未安装。Android/荣耀：未执行，无AppID及真机访问路径。界面响应、布局、WAV支持与播放、横屏、安全区、素材跟手性能、离线冷启动均待验证。当前miniprogram目录文件总大小约379KB，不等于工具计算的上传包大小；平台限额、基础库最低版本、体验访问和隐私要求待实际后台核实。
