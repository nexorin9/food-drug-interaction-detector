/**
 * 日志模块
 * 膳食-药品相互作用检测系统
 */

import pino from 'pino';
import * as path from 'path';
import * as fs from 'fs';

// 日志目录
const LOGS_DIR = path.resolve(__dirname, '../../logs');

// 确保日志目录存在
if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

// 日志文件路径（按日期分割）
function getLogFilePath(): string {
  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  return path.join(LOGS_DIR, `app-${date}.log`);
}

// 创建 pino 实例
const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    targets: [
      // 控制台输出（带颜色）
      {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
        level: 'info',
      },
      // 文件输出（按日期分割）
      {
        target: 'pino/file',
        options: {
          destination: getLogFilePath(),
          mkdir: true,
        },
        level: 'info',
      },
    ],
  },
  base: {
    pid: process.pid,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

/**
 * 生成请求追踪 ID
 */
export function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * 记录 API 请求
 */
export function logRequest(requestId: string, method: string, path: string, body?: unknown): void {
  logger.info(
    {
      type: 'api_request',
      requestId,
      method,
      path,
      body,
    },
    `API 请求: ${method} ${path}`
  );
}

/**
 * 记录检测事件
 */
export function logDetection(
  requestId: string,
  patientId: string,
  medications: string[],
  ingredients: string[],
  result: { highRisk: number; mediumRisk: number; lowRisk: number }
): void {
  logger.info(
    {
      type: 'detection',
      requestId,
      patientId,
      medications,
      ingredients,
      result,
    },
    `检测完成: 患者 ${patientId}, 高危 ${result.highRisk}, 中危 ${result.mediumRisk}, 低危 ${result.lowRisk}`
  );
}

/**
 * 记录知识库变更
 */
export function logKnowledgeChange(
  requestId: string,
  action: 'add' | 'delete',
  interactionId: string,
  details?: unknown
): void {
  logger.info(
    {
      type: 'knowledge_change',
      requestId,
      action,
      interactionId,
      details,
    },
    `知识库变更: ${action} - ${interactionId}`
  );
}

/**
 * 记录错误
 */
export function logError(requestId: string, error: Error, context?: string): void {
  logger.error(
    {
      type: 'error',
      requestId,
      context,
      error: {
        message: error.message,
        stack: error.stack,
        name: error.name,
      },
    },
    `错误${context ? ` (${context})` : ''}: ${error.message}`
  );
}

/**
 * 记录服务器启动
 */
export function logServerStart(port: number): void {
  logger.info(
    {
      type: 'server_start',
      port,
    },
    `服务器启动: 端口 ${port}`
  );
}

/**
 * 获取日志目录路径
 */
export function getLogsDir(): string {
  return LOGS_DIR;
}

export { logger };
