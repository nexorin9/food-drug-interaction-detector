/**
 * 配置管理模块
 * 膳食-药品相互作用检测系统
 *
 * 支持从 config.json 或环境变量读取配置
 * 环境变量优先级高于配置文件
 */

import * as fs from 'fs';
import * as path from 'path';

// 配置类型定义
export interface AppConfig {
  // API 服务配置
  api: {
    port: number;
    apiKey: string;
  };
  // 日志配置
  log: {
    level: 'debug' | 'info' | 'warn' | 'error';
    directory: string;
  };
  // 知识库路径
  knowledgeBase: {
    path: string;
  };
  // 数据目录
  data: {
    path: string;
  };
  // 模板目录
  templates: {
    path: string;
  };
  // 环境
  env: 'dev' | 'test' | 'prod';
}

// 默认配置
const DEFAULT_CONFIG: AppConfig = {
  api: {
    port: 3000,
    apiKey: '',
  },
  log: {
    level: 'info',
    directory: 'logs',
  },
  knowledgeBase: {
    path: 'data',
  },
  data: {
    path: 'data',
  },
  templates: {
    path: 'templates',
  },
  env: 'dev',
};

// 配置文件名
const CONFIG_FILE = 'config.json';
const CONFIG_example_FILE = 'config.example.json';

/**
 * 加载配置文件
 */
function loadConfigFile(configPath: string): Partial<AppConfig> {
  try {
    if (fs.existsSync(configPath)) {
      const content = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.warn(
      `警告: 配置文件读取失败 ${configPath}:`,
      err instanceof Error ? err.message : String(err)
    );
  }
  return {};
}

/**
 * 从环境变量覆盖配置
 */
function applyEnvOverrides(config: AppConfig): AppConfig {
  // API 端口
  if (process.env.API_PORT) {
    const port = parseInt(process.env.API_PORT, 10);
    if (!isNaN(port) && port > 0 && port < 65536) {
      config.api.port = port;
    }
  }

  // API Key
  if (process.env.API_KEY) {
    config.api.apiKey = process.env.API_KEY;
  }

  // 日志级别
  if (process.env.LOG_LEVEL) {
    const level = process.env.LOG_LEVEL.toLowerCase();
    if (['debug', 'info', 'warn', 'error'].includes(level)) {
      config.log.level = level as AppConfig['log']['level'];
    }
  }

  // 日志目录
  if (process.env.LOG_DIRECTORY) {
    config.log.directory = process.env.LOG_DIRECTORY;
  }

  // 知识库路径
  if (process.env.KNOWLEDGE_BASE_PATH) {
    config.knowledgeBase.path = process.env.KNOWLEDGE_BASE_PATH;
  }

  // 数据目录
  if (process.env.DATA_PATH) {
    config.data.path = process.env.DATA_PATH;
  }

  // 模板目录
  if (process.env.TEMPLATES_PATH) {
    config.templates.path = process.env.TEMPLATES_PATH;
  }

  // 环境
  if (process.env.NODE_ENV) {
    const env = process.env.NODE_ENV.toLowerCase();
    if (['dev', 'test', 'prod'].includes(env)) {
      config.env = env as AppConfig['env'];
    }
  }

  return config;
}

/**
 * 验证配置完整性
 */
function validateConfig(config: AppConfig): void {
  const errors: string[] = [];

  // API Key 验证（生产环境必须配置）
  if (config.env === 'prod' && !config.api.apiKey) {
    errors.push('生产环境必须配置 API_KEY');
  }

  // 端口范围验证
  if (config.api.port <= 0 || config.api.port > 65535) {
    errors.push(`API 端口 ${config.api.port} 无效，端口范围应为 1-65535`);
  }

  // 数据目录验证
  if (!config.data.path) {
    errors.push('数据目录路径不能为空');
  }

  if (errors.length > 0) {
    throw new Error(`配置验证失败:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  }
}

/**
 * 深度合并配置对象
 */
function mergeConfig(base: AppConfig, override: Partial<AppConfig>): AppConfig {
  const result: AppConfig = {
    api: { ...base.api, ...override.api },
    log: { ...base.log, ...override.log },
    knowledgeBase: { ...base.knowledgeBase, ...override.knowledgeBase },
    data: { ...base.data, ...override.data },
    templates: { ...base.templates, ...override.templates },
    env: override.env ?? base.env,
  };
  return result;
}

/**
 * 获取项目根目录
 */
export function getProjectRoot(): string {
  // 检查是否已设置项目根目录环境变量
  if (process.env.PROJECT_ROOT) {
    return process.env.PROJECT_ROOT;
  }

  // 从当前文件位置推断：
  // dist/src/config/index.js -> dist/src/config/ -> dist/src/ -> dist/ -> 项目根
  const currentDir = __dirname;
  const projectRoot = path.resolve(currentDir, '../../..');
  return projectRoot;
}

/**
 * 配置单例
 */
let configInstance: AppConfig | null = null;

/**
 * 加载并返回配置（单例模式）
 */
export function loadConfig(customConfigPath?: string): AppConfig {
  if (configInstance) {
    return configInstance;
  }

  const projectRoot = getProjectRoot();

  // 1. 加载默认配置
  let config: AppConfig = { ...DEFAULT_CONFIG };

  // 2. 加载配置文件（如果存在）
  const configPath = customConfigPath || path.join(projectRoot, CONFIG_FILE);
  const fileConfig = loadConfigFile(configPath);
  config = mergeConfig(config, fileConfig);

  // 3. 应用环境变量覆盖
  config = applyEnvOverrides(config);

  // 4. 解析相对路径为绝对路径
  config.data.path = path.isAbsolute(config.data.path)
    ? config.data.path
    : path.join(projectRoot, config.data.path);

  config.knowledgeBase.path = path.isAbsolute(config.knowledgeBase.path)
    ? config.knowledgeBase.path
    : path.join(projectRoot, config.knowledgeBase.path);

  config.templates.path = path.isAbsolute(config.templates.path)
    ? config.templates.path
    : path.join(projectRoot, config.templates.path);

  config.log.directory = path.isAbsolute(config.log.directory)
    ? config.log.directory
    : path.join(projectRoot, config.log.directory);

  // 5. 验证配置
  validateConfig(config);

  configInstance = config;
  return config;
}

/**
 * 获取配置（需要先调用 loadConfig）
 */
export function getConfig(): AppConfig {
  if (!configInstance) {
    return loadConfig();
  }
  return configInstance;
}

/**
 * 重置配置（用于测试）
 */
export function resetConfig(): void {
  configInstance = null;
}

/**
 * 创建配置示例文件
 */
export function createExampleConfig(): string {
  const exampleConfig: AppConfig = {
    api: {
      port: 3000,
      apiKey: 'your-api-key-here',
    },
    log: {
      level: 'info',
      directory: 'logs',
    },
    knowledgeBase: {
      path: 'data',
    },
    data: {
      path: 'data',
    },
    templates: {
      path: 'templates',
    },
    env: 'dev',
  };

  return JSON.stringify(exampleConfig, null, 2);
}

export default {
  loadConfig,
  getConfig,
  resetConfig,
  getProjectRoot,
  createExampleConfig,
};
