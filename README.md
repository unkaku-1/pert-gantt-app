# PERT和甘特图自动生成应用

> 让时间自己走路 - 从"人工画图 + 手动计算"进化为"描述 + 推导"

一个集成LDAP认证、支持分级权限管理的PERT和甘特图网页应用，包含AI辅助任务生成、邮件通知和导出功能。

## ✨ 核心特性

### 自动计算与推导
- **DAG校验**: 自动检测循环依赖，确保任务依赖关系构成有向无环图
- **PERT计算引擎**: 自动计算ES/EF/LS/LF/Slack，识别关键路径
- **正向/反向推导**: 智能推导项目时间线和任务时差

### 可视化展示
- **PERT网络图**: 使用Mermaid渲染有向图，高亮显示关键路径任务
- **甘特图**: 基于PERT计算结果自动生成，展示任务时间线
- **关键路径高亮**: 直观识别项目瓶颈

### AI辅助功能
- **智能任务生成**: 根据项目描述自动生成任务列表
- **时间估算**: AI辅助估算任务持续时间
- **依赖关系建议**: 智能推荐任务依赖关系

### 权限与安全
- **LDAP集成**: 支持企业LDAP目录服务认证
- **分级权限**: 区分管理员和普通用户角色
- **项目隔离**: 用户只能访问自己的项目，管理员可管理所有项目

### 通知与导出
- **邮件通知**: 关键路径任务完成时自动发送通知
- **多格式导出**: 支持导出PERT图和甘特图为PNG/PDF
- **云存储**: 导出文件自动上传到S3云存储

## 🚀 技术栈

### 前端
- **React 19** - 现代化UI框架
- **Tailwind CSS 4** - 原子化CSS框架
- **tRPC** - 端到端类型安全的API
- **Mermaid** - 图表渲染引擎
- **Wouter** - 轻量级路由

### 后端
- **Node.js + Express** - 服务器运行时
- **tRPC 11** - 类型安全的API层
- **Drizzle ORM** - 类型安全的数据库ORM
- **MySQL/TiDB** - 关系型数据库

### 核心算法
- **PERT计算引擎**: 自研算法，支持DAG校验、正向/反向推导
- **拓扑排序**: Kahn算法实现任务排序
- **DFS循环检测**: 深度优先搜索检测循环依赖

## 📦 安装与运行

### 前置要求
- Node.js 22+
- pnpm 10+
- MySQL 8+ 或 TiDB

### 安装依赖
```bash
pnpm install
```

### 配置环境变量
创建 `.env` 文件并配置以下变量：

```env
# Database
DATABASE_URL=mysql://user:password@host:port/database

# OAuth (Manus平台自动注入)
VITE_APP_ID=your_app_id
OAUTH_SERVER_URL=https://api.manus.im
JWT_SECRET=your_jwt_secret

# LDAP (可选)
LDAP_URL=ldap://your-ldap-server:389
LDAP_BIND_DN=cn=admin,dc=example,dc=com
LDAP_BIND_PASSWORD=your_ldap_password
LDAP_SEARCH_BASE=ou=users,dc=example,dc=com

# S3 Storage (Manus平台自动注入)
S3_ENDPOINT=your_s3_endpoint
S3_ACCESS_KEY=your_access_key
S3_SECRET_KEY=your_secret_key
S3_BUCKET=your_bucket
```

### 数据库迁移
```bash
pnpm db:push
```

### 开发模式
```bash
pnpm dev
```

访问 `http://localhost:3000` 查看应用。

### 生产构建
```bash
pnpm build
pnpm start
```

### 运行测试
```bash
pnpm test
```

## 📖 使用指南

### 1. 创建项目
- 登录后点击"创建新项目"
- 输入项目名称和描述
- 点击"创建项目"

### 2. 添加任务
在项目详情页面：
- 点击"添加任务"按钮
- 填写任务信息：
  - **任务ID**: 简短标识符（如 A, B, C）
  - **任务名称**: 描述性名称
  - **持续时间**: 任务所需时间
  - **单位**: 小时/天/周
  - **前置任务**: 依赖的任务ID（用逗号分隔）
- 点击"保存任务"

### 3. 计算PERT
- 添加完所有任务后，点击"计算PERT"
- 系统将自动：
  - 验证任务依赖关系（DAG校验）
  - 计算最早/最晚开始/完成时间
  - 识别关键路径
  - 生成PERT网络图

### 4. 查看结果
- **PERT网络图**: 红色节点表示关键路径
- **任务详细信息**: 查看每个任务的ES/EF/LS/LF/Slack值
- **项目总工期**: 显示在顶部汇总卡片中

### 5. AI辅助（可选）
- 在项目描述中详细说明项目目标
- 点击"AI生成任务"按钮
- AI将自动生成任务列表、估算时间和建议依赖关系
- 审核后可一键导入

### 6. 导出图表
- 点击"导出PERT图"或"导出甘特图"
- 选择格式（PNG或PDF）
- 文件将自动上传到云存储
- 获取下载链接

## 🏗️ 项目结构

```
pert-gantt-app/
├── client/                 # 前端代码
│   ├── src/
│   │   ├── pages/         # 页面组件
│   │   ├── components/    # UI组件
│   │   ├── lib/           # 工具库
│   │   └── App.tsx        # 应用入口
│   └── public/            # 静态资源
├── server/                # 后端代码
│   ├── _core/             # 核心框架
│   ├── routers.ts         # tRPC路由
│   ├── db.ts              # 数据库查询
│   ├── pert.ts            # PERT计算引擎
│   ├── ldap.ts            # LDAP认证
│   ├── export.ts          # 导出功能
│   └── storage.ts         # S3存储
├── drizzle/               # 数据库模型
│   └── schema.ts          # 表结构定义
├── shared/                # 共享类型
└── README.md              # 项目文档
```

## 🧪 测试

项目包含完整的单元测试：

- **PERT引擎测试**: `server/pert.test.ts`
  - DAG校验测试
  - ES/EF计算测试
  - LS/LF计算测试
  - 关键路径识别测试
  - Mermaid图生成测试

- **API测试**: `server/auth.logout.test.ts`
  - 认证流程测试
  - 权限检查测试

运行测试：
```bash
pnpm test
```

## 🔐 LDAP集成说明

### 配置LDAP服务器

1. 在 `.env` 文件中配置LDAP连接信息
2. 确保LDAP服务器可访问
3. 配置正确的搜索基准DN和绑定凭据

### LDAP认证流程

1. 用户输入LDAP用户名和密码
2. 系统使用服务账号绑定到LDAP服务器
3. 搜索用户DN
4. 尝试使用用户凭据绑定
5. 成功后创建或更新用户记录
6. 生成会话令牌

### 注意事项

- LDAP配置是可选的，不配置时使用Manus OAuth
- LDAP用户信息会同步到本地数据库
- 支持从LDAP获取用户部门信息

## 📊 数据库模型

### 核心表

- **users**: 用户信息（包含LDAP字段）
- **projects**: 项目信息
- **tasks**: 任务详情（包含PERT计算结果）
- **taskDependencies**: 任务依赖关系
- **projectMembers**: 项目成员
- **exportedFiles**: 导出文件记录
- **aiGenerationHistory**: AI生成历史

### 关系

- 用户 → 项目（一对多）
- 项目 → 任务（一对多）
- 任务 → 任务依赖（多对多）
- 项目 → 成员（多对多）

## 🎨 设计风格

应用采用优雅宁静的视觉风格：

- **配色方案**: 薰衣草紫、腮红粉、淡薄荷的柔和渐变
- **字体**: Playfair Display（衬线，标题）+ Inter（无衬线，正文）
- **布局**: 8pt栅格系统，强调留白和平衡
- **交互**: 柔和的过渡动画，微妙的悬停效果

## 🤝 贡献

欢迎提交Issue和Pull Request！

## 📄 许可证

MIT License

## 👨‍💻 作者

项目由Manus AI开发平台创建和维护。

## 🔗 相关链接

- [Manus平台](https://manus.im)
- [PERT方法论](https://en.wikipedia.org/wiki/Program_evaluation_and_review_technique)
- [关键路径法](https://en.wikipedia.org/wiki/Critical_path_method)

---

**让时间自己走路** - 人负责思考，系统负责算命（而且算得很准）。
