# 膳食-药品相互作用检测系统

## 项目简介

**food-drug-interaction-detector** 是一款面向医院营养科、医保办及临床科室的实用工具，用于检测患者用药期间的膳食禁忌。

当营养科为特定用药患者编排菜单时，系统自动比对菜单成分与患者用药的禁忌知识库，对可能存在相互作用的食物-药品组合给出警示（如华法林-维生素K、MAO抑制剂-酪胺等），并生成直观的 HTML 警示单或 CSV/JSON 报告。

## 核心功能

- **禁忌知识库**：收录西药-食物、中药-食物禁忌规则，支持扩展
- **菜单解析**：支持 CSV/Excel/JSON/纯文本多种格式导入，自动解析菜品食材
- **规则匹配引擎**：快速比对患者用药与菜单成分，输出风险等级（高危/中危/低危）
- **多格式输出**：HTML 警示单、CSV 清单、JSON 结构化数据
- **CLI 工具**：一条命令完成检测
- **REST API**：支持医院信息系统集成
- **批量检测**：支持批量患者-菜单对检测，生成汇总仪表盘

## 技术栈

- **Node.js / TypeScript**（纯规则引擎，无 LLM）
- 核心依赖：`commander`（CLI）、`xlsx`（Excel）、`csv-parse`（CSV）、`ejs`（模板）、`express`（API）

## 快速开始

### 安装

```bash
npm install
```

### 构建

```bash
npm run build
```

### 单次检测

```bash
node dist/bin/cli.js --menu data/sample-menu.csv --patient 华法林 --format html --output output/
```

### 交互模式

```bash
node dist/bin/cli.js
```

### 启动 REST API

```bash
node dist/bin/cli.js --serve --port 3000
```

### 健康检查端点

用于负载均衡器和容器编排探活：

```bash
curl http://localhost:3000/health
# 返回: { "status": "ok", "timestamp": "...", "version": "1.0.0" }
```

### 批量检测

```bash
node dist/bin/cli.js --batch data/batch-input.csv --output batch-output/
```

## 配置说明

系统支持通过配置文件或环境变量进行配置。

### 配置文件

复制 `config.example.json` 为 `config.json` 并修改：

```json
{
  "api": {
    "port": 3000,
    "apiKey": "your-api-key-here"
  },
  "log": {
    "level": "info",
    "directory": "logs"
  },
  "knowledgeBase": {
    "path": "data"
  },
  "data": {
    "path": "data"
  },
  "templates": {
    "path": "templates"
  },
  "env": "dev"
}
```

### 环境变量

环境变量会覆盖配置文件中的对应值：

| 环境变量 | 说明 | 默认值 |
|---------|------|--------|
| `API_PORT` | API 服务端口 | 3000 |
| `API_KEY` | API 认证密钥 | 空 |
| `LOG_LEVEL` | 日志级别 (debug/info/warn/error) | info |
| `LOG_DIRECTORY` | 日志文件目录 | logs |
| `KNOWLEDGE_BASE_PATH` | 知识库目录 | data |
| `DATA_PATH` | 数据目录 | data |
| `TEMPLATES_PATH` | 模板目录 | templates |
| `NODE_ENV` | 运行环境 (dev/test/prod) | dev |

### 多环境配置

生产环境必须设置 `API_KEY`：

```bash
export NODE_ENV=prod
export API_KEY=your-secure-api-key
node dist/bin/cli.js --serve
```

## 示例数据

项目提供三套不同风险的示例菜单和患者数据，便于快速验证功能：

### 示例菜单

| 文件 | 风险等级 | 适用场景 |
|------|---------|---------|
| `data/sample-menu-high-risk.csv` | 高危 | 华法林患者，含有菠菜、猪肝、绿茶等高维生素K食物 |
| `data/sample-menu-medium-risk.csv` | 中等 | 普通菜品，包含常见中西餐 |
| `data/sample-menu-low-risk.csv` | 低危/无风险 | 几乎无禁忌成分的清淡菜品 |

### 示例患者

`data/sample-patients.json` 包含3位模拟患者：

- **患者A**：心房颤动，服用华法林（高危维生素K）
- **患者B**：高脂血症，服用阿托伐他汀（高危西柚）
- **患者C**：胃溃疡史，服用阿司匹林（中危酒精）

### 使用示例

```bash
# 检测高危患者（华法林 vs 高维生素K菜单）
node dist/bin/cli.js --menu data/sample-menu-high-risk.csv --patient 华法林 --format html --output output/

# 使用示例患者数据检测
node dist/bin/cli.js --menu data/sample-menu-medium-risk.csv --patient 阿托伐他汀 --format html --output output/

# 批量模式（需准备 batch-input.csv，格式：patient_id,medications,menu_file_path）
node dist/bin/cli.js --batch data/batch-input.csv --output batch-output/
```

## 目录结构

```
food-drug-interaction-detector/
├── src/
│   ├── bin/          # CLI 入口
│   ├── engine/       # 规则匹配引擎
│   ├── loaders/      # 数据加载器
│   ├── utils/        # 工具函数
│   └── api/          # REST API
├── data/             # 知识库与示例数据
├── templates/         # HTML 模板
├── package.json
└── README.md
```

## 使用场景

- **营养科**：为心血管内科等长期服药患者编排菜单时，预检禁忌成分
- **医保办**：审核患者饮食医嘱时核对禁忌关系
- **信息科**：集成到 HIS/EMR 作为辅助决策插件

## 合规说明

本工具仅提供**饮食建议**，不涉及诊断、治疗或用药调整。所有输出内容仅供参考，具体诊疗决策应由医疗机构和执业医师做出。

## Docker 部署

### 构建 Docker 镜像

```bash
docker build -t food-drug-interaction-detector:latest .
```

### 使用 docker-compose 启动

```bash
# 启动 API 服务
docker-compose up -d

# 查看日志
docker-compose logs -f fdi-api

# 停止服务
docker-compose down
```

### 环境变量配置

| 环境变量 | 说明 | 默认值 |
|---------|------|--------|
| `API_KEY` | API 认证密钥（生产环境必填） | 空 |
| `API_PORT` | API 服务端口 | 3000 |
| `LOG_LEVEL` | 日志级别 (debug/info/warn/error) | info |

### 生产环境示例

```bash
# 设置 API Key
export API_KEY=your-secure-api-key

# 启动服务
docker-compose up -d
```

### 健康检查

容器内置健康检查，自动监控服务状态：

```bash
# 查看容器健康状态
docker inspect --format='{{.State.Health.Status}}' food-drug-interaction-api
```

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
