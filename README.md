# starlane-storybook
星星街·故事小册子

面向家庭的微信小程序：自由布置场景、扮演角色、制作自己的故事小册子，再通过可选小邀请接触数学、识字和拼音。

## 当前进度

已建立横屏单页原型：8种占位贴纸、拖动/点击搬运、复制撤销、角色演出和本地保存。数学、识字、拼音、多页及拼图尚未实现；微信编译与荣耀真机验证待完成。

## 开始运行

用微信开发者工具导入本仓库根目录，代码位于miniprogram/。当前AppID为游客占位值，需要按工具实际要求使用测试入口或配置自己的AppID。无云开发、无npm依赖。

详细步骤：[开发环境与运行](docs/TECH-开发环境与运行.md)。首次安装、登录、注册和手机检查单均在其中。

开发检查（Node.js 20+）：

```powershell
node --test
node scripts/check-project.js
```

## 项目资料

- [开发计划与当前进展](docs/develop_plan.md)
- [产品需求](docs/PRD-星星街.md)
- [P0技术决策与资源出处](docs/TECH-P0实现决策与资源清单.md)
- [全部文档](docs/README.md)
- [Git提交约定](docs/TECH-Git提交约定.md)
