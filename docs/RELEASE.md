# InkLayer 0.9.0-preview.2 交付说明

## 使用

| 包 | 启动方法 |
|---|---|
| Windows x64 Portable | 完整解压后双击 InkLayer.exe，保留 www 和 DLL 同级目录 |
| Windows x64 Setup | 双击安装程序，选“是”安装当前用户版，从开始菜单打开 InkLayer。无管理员权限要求 |
| Offline | 解压后用近期 Chrome 或 Edge 打开 InkLayer.html |
| Site | 将解压目录中的 index.html 和 assets 等一起部署到静态站点，支持子路径 |
| Source | 解压后从项目根安装锁定依赖。内含 .github 目录和锁文件 |

桌面版采用 WinForms、.NET Framework 4.6.2 以上及 [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。目标系统为 Windows 10/11 x64。桌面运行时无需 Node 或开发服务器。当前 EXE 未签名，发布包附 SHA256SUMS.txt。未提供自动更新。

安装版在本机用户的 Programs/InkLayer 下按构建时间保留各版。升级前关闭软件，再运行新版安装器，快捷方式指向新版。请保留每一版安装器。卸载时运行对应安装器，选“否”并确认。仅删除该版本内容未变的程序文件，保留另存的作品、修改过的文件与 WebView 配置。旧版快捷方式不会自动恢复，可用对应安装器重新安装。便携版不写入开始菜单。两者共用本机用户的 InkLayer/WebView 配置。使用公用电脑时请通过工程管理清除备份。

## 构建和检查

Node 22.23.1、pnpm 12.30.1、Windows PowerShell 5.1 或 PowerShell 7。测试使用本机已安装的 Chrome，设置 INKLAYER_BROWSER 为 msedge 可改测 Edge。额外设置 INKLAYER_TEST_FONT 为本地 TTF 路径会检查字体导入，字体不会被打包。

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm format:check
corepack pnpm test
corepack pnpm build
corepack pnpm test:browser
corepack pnpm offline
corepack pnpm test:release
$dir = .\desktop\build.ps1
$setup = .\desktop\package.ps1 -Directory $dir
corepack pnpm bundle $dir
```

桌面构建调用系统 .NET Framework 64 位编译器。首次从 NuGet 下载 WebView2 SDK 1.0.2903.40 并按固定 SHA-256 校验。静态站点输出到 dist，桌面与离线构建及归档输出到 build。离线单文件内嵌 JS、CSS 和图标，不需要本地 HTTP 服务。通过 file 打开时，浏览器可能按文件路径隔离储存。

## 发布前清单

- [x] 维护者已确认公开源码。代码和文档采用 MIT，品牌图形可随 InkLayer 分发，另作品牌须替换。详见 [NOTICE.md](../NOTICE.md)。
- [ ] 在另一台干净的 Windows x64 机器复核 WebView2、中文输入法、拖放及 125% / 150% 系统缩放。
- [ ] 检查真实系统另存、覆盖、取消和权限不足。验证系统字体枚举与取色权限。
- [ ] 手工验证真实开始菜单与升级、卸载。在 GitHub 验证 CI，按发行需求完成签名。
- [ ] 校验归档摘要并检查发布文件，无个人素材、台词、字体、密钥或本机日志。
- [x] 已授权将源码上传到 [snKewyyy/InkLayer](https://github.com/snKewyyy/InkLayer) 公开仓库。安装包发行另行安排。

桌面测试模式 InkLayer.exe --smoke 使用隐藏窗口生成透明图并写入临时测试目录。安装器 --self-test 在安装器同级创建随机隔离目录。两者均以进程退出码 0 表示成功。测试模式跳过交互式另存和真实开始菜单。
