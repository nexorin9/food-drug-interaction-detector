/**
 * API 认证与访问控制中间件
 * 膳食-药品相互作用检测系统
 */

import { Request, Response, NextFunction } from 'express';
import * as fs from 'fs';
import * as path from 'path';

// API 响应类型
interface ApiResponse {
  success: boolean;
  error?: {
    code: string;
    message: string;
  };
}

// 从环境变量或配置文件获取 API Key
function getApiKey(): string | undefined {
  // 优先从环境变量读取
  const envApiKey = process.env.FDI_API_KEY;
  if (envApiKey) {
    return envApiKey;
  }

  // 从配置文件读取
  try {
    const configPath = path.join(__dirname, '../../..', 'config.json');
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return config.apiKey;
    }
  } catch {
    // 配置文件读取失败，忽略
  }

  return undefined;
}

// 检查是否启用了认证
function isAuthEnabled(): boolean {
  const envEnabled = process.env.FDI_AUTH_ENABLED;
  if (envEnabled !== undefined) {
    return envEnabled === 'true' || envEnabled === '1';
  }

  try {
    const configPath = path.join(__dirname, '../../..', 'config.json');
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return config.authEnabled === true;
    }
  } catch {
    // 配置文件读取失败，忽略
  }

  // 默认不启用认证（更易用）
  return false;
}

/**
 * API Key 认证中间件
 * 检查请求头中的 X-API-Key
 */
export function apiKeyAuth(req: Request, res: Response, next: NextFunction): void {
  // 如果认证未启用，直接放行
  if (!isAuthEnabled()) {
    next();
    return;
  }

  const apiKey = getApiKey();

  // 如果未配置 API Key，默认拒绝访问（安全优先）
  if (!apiKey) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'AUTH_NOT_CONFIGURED',
        message: 'API 认证未配置，请联系管理员设置 FDI_API_KEY 环境变量或 config.json 中的 apiKey',
      },
    };
    res.status(500).json(response);
    return;
  }

  const requestApiKey = req.headers['x-api-key'] as string | undefined;

  if (!requestApiKey) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'MISSING_API_KEY',
        message: '缺少 X-API-Key 请求头，请先获取 API Key',
      },
    };
    res.status(401).json(response);
    return;
  }

  // 使用常量时间比较防止时序攻击
  if (!timingSafeEqual(requestApiKey, apiKey)) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'INVALID_API_KEY',
        message: 'API Key 无效',
      },
    };
    res.status(401).json(response);
    return;
  }

  next();
}

/**
 * 常量时间字符串比较，防止时序攻击
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

/**
 * 获取认证配置信息（用于调试，不暴露真实 Key）
 */
export function getAuthConfig() {
  const apiKey = getApiKey();
  return {
    enabled: isAuthEnabled(),
    hasApiKey: !!apiKey,
    keyPrefix: apiKey ? apiKey.substring(0, 4) + '****' : null,
  };
}
