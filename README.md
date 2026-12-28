# 星期五 · CS Quest
Vue 3 + TypeScript + @xyflow/vue. 个人学习闯关 MVP。V1.3 已上线三个模块：编程与数据基础、前后端与请求链、程序运行时与操作系统；共 10 个知识点、30 小关、150 道原创练习。原题 ID 和云端学习记录结构保持不变。第二模块包含 HTTP/REST、JSON 数据契约、前后端与请求链。第三模块以 TinyJIT 为案例，覆盖编译器与 JIT、虚拟机与运行时、垃圾回收与内存、进程与内存共享。案例参考公开的 [TinyJIT 设计文档](https://github.com/RSI-Labs/TinyJIT/blob/main/docs/DESIGN.md)；不嵌入其源码或宣称已复现其性能。首次答对 4/5 解锁下一档；错误题可重试，但不改变首次正确率。首版历史进度存储在浏览器 localStorage；1.1 起使用受认证保护的云端同步，保留本地离线缓存。复习到期规则为 1/3/7 天。同一题不重复刷 XP。手动复制进度可用于早报反馈。
## 开发
`npm ci`，`npm run dev`，`npm test`，`npm run build`。
知识地图使用 MIT 许可的 Vue Flow，保留其署名及许可。学习题目与界面为本项目原创。公开仓库不含个人学习记录。部署版使用现有 ChatGPT 登录身份进行权限控制。

## License
MIT. Vue Flow license is included at public/XYFLOW-LICENSE.txt.

## 1.1 云端同步
网页使用同一 ChatGPT 账号的站点身份作为学习记录主键，Cloudflare D1 保存学习进度。每次完成一轮结算或复习后同步，窗口恢复焦点、联网和定时也会同步；离线暂存本地。服务端使用参数化 SQL 和版本比较更新，合并已通关、题目经验、学习日期和错题复习事件。源代码中不保存账号、凭证或用户学习记录。
部署到相应支持认证的私人站点时，添加 D1 binding `DB`，执行 `drizzle/0000_learning_progress.sql`，以 `dist/server/index.js` 为 Worker 入口。身份由可信任的托管认证层注入，非受信任代理不得允许外部直接伪造身份头。Vite 开发服务器提供仅本机使用的合成身份和内存 SQLite 同步模拟；生产构建不包含此开发中间件。
