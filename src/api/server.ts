/**
 * REST API 服务
 * 膳食-药品相互作用检测系统
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import * as path from 'path';
import * as fs from 'fs';
import archiver from 'archiver';
import { createKnowledgeBase, KnowledgeBase } from '../engine/knowledge-base';
import { createFoodNutrientDB, FoodNutrientDB } from '../engine/food-nutrient-database';
import { createMenuLoader, MenuLoader } from '../loaders/menu-loader';
import {
  createPatientMedicationLoader,
  PatientMedicationLoader,
} from '../loaders/patient-medication-loader';
import { createInteractionDetector, InteractionDetector } from '../engine/interaction-detector';
import { createFoodNameNormalizer, FoodNameNormalizer } from '../utils/food-name-normalizer';
import { generateHTMLReport } from '../utils/hTML-report-generator';
import { generateDashboard, DashboardGenerator } from '../utils/dashboard-generator';
import { JSONExporter } from '../utils/json-exporter';
import { CSVExporter } from '../utils/csv-exporter';
import { apiKeyAuth } from '../middleware/auth';
import { DetectionResult, InteractionMatch, PatientData } from '../types';
import {
  logger,
  generateRequestId,
  logRequest,
  logDetection,
  logKnowledgeChange,
  logError,
  logServerStart,
} from '../utils/logger';
import { loadConfig, getProjectRoot } from '../config';

// 配置
const config = loadConfig();

// API 响应类型
interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

// 存储患者报告数据（内存中，用于生成报告）
const patientReports: Map<string, DetectionResult> = new Map();

// 项目根目录（支持源码运行和编译后运行）
const PROJECT_ROOT = getProjectRoot();

/**
 * 初始化检测引擎组件
 */
function initComponents() {
  const knowledgeBase = createKnowledgeBase(config.knowledgeBase.path);
  const foodNutrientDB = createFoodNutrientDB(config.data.path);
  const menuLoader = createMenuLoader();
  const medicationLoader = createPatientMedicationLoader();
  const normalizer = createFoodNameNormalizer(foodNutrientDB);
  const detector = createInteractionDetector(knowledgeBase, foodNutrientDB);

  return { knowledgeBase, foodNutrientDB, menuLoader, medicationLoader, normalizer, detector };
}

/**
 * 执行检测的核心逻辑
 */
function runDetection(
  medications: string[],
  menuIngredients: string[],
  normalizer: FoodNameNormalizer,
  detector: InteractionDetector
): DetectionResult {
  const result = detector.detect(medications, menuIngredients);
  return result;
}

/**
 * 创建 Express 应用
 */
export function createApp(): Express {
  const app = express();

  // 中间件
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // 请求日志中间件 - 添加请求追踪ID
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = generateRequestId();
    (req as Request & { requestId: string }).requestId = requestId;
    res.setHeader('X-Request-ID', requestId);
    logRequest(requestId, req.method, req.path, req.body);
    next();
  });

  // 健康检查端点（无需认证）
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    });
  });

  // API 认证中间件（仅对 /api/ 路径生效）
  app.use('/api', apiKeyAuth);

  // 初始化组件
  const { knowledgeBase, foodNutrientDB, menuLoader, medicationLoader, normalizer, detector } =
    initComponents();

  // ========== 路由定义 ==========

  // ----------
  // POST /api/detect
  // ----------
  app.post('/api/detect', (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId: string }).requestId;
    try {
      const { patient_id, medications, menu } = req.body as {
        patient_id?: string;
        medications: string[];
        menu: { dishes: string[] };
      };

      // 参数校验
      if (!medications || !Array.isArray(medications) || medications.length === 0) {
        const response: ApiResponse = {
          success: false,
          error: { code: 'INVALID_MEDICATIONS', message: 'medications 必须是非空数组' },
        };
        res.status(400).json(response);
        return;
      }

      if (!menu || !menu.dishes || !Array.isArray(menu.dishes)) {
        const response: ApiResponse = {
          success: false,
          error: { code: 'INVALID_MENU', message: 'menu.dishes 必须是字符串数组' },
        };
        res.status(400).json(response);
        return;
      }

      // 解析菜单食材
      const parseResult = normalizer.parseMenu(menu.dishes);

      // 执行检测
      const result = runDetection(medications, parseResult.ingredients, normalizer, detector);

      if (patient_id) {
        result.patientId = patient_id;
        patientReports.set(patient_id, result);
      }

      // 生成摘要
      const summary = {
        patientId: patient_id || 'anonymous',
        medications,
        totalInteractions: result.detectedInteractions.length,
        highRisk: result.summary.highRisk,
        mediumRisk: result.summary.mediumRisk,
        lowRisk: result.summary.lowRisk,
        timestamp: result.timestamp,
      };

      // 记录检测事件
      logDetection(
        requestId,
        patient_id || 'anonymous',
        medications,
        parseResult.ingredients,
        result.summary
      );

      const response: ApiResponse<{
        patient_id: string;
        interactions: InteractionMatch[];
        summary: typeof summary;
      }> = {
        success: true,
        data: {
          patient_id: patient_id || 'anonymous',
          interactions: result.detectedInteractions,
          summary,
        },
      };

      res.json(response);
    } catch (err) {
      logError(requestId, err instanceof Error ? err : new Error(String(err)), 'POST /api/detect');
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'DETECTION_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
      res.status(500).json(response);
    }
  });

  // ----------
  // GET /api/knowledge
  // ----------
  app.get('/api/knowledge', (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId: string }).requestId;
    try {
      const interactions = knowledgeBase.getAllInteractions();
      const response: ApiResponse<{
        total: number;
        interactions: typeof interactions;
      }> = {
        success: true,
        data: {
          total: interactions.length,
          interactions,
        },
      };
      res.json(response);
    } catch (err) {
      logError(
        requestId,
        err instanceof Error ? err : new Error(String(err)),
        'GET /api/knowledge'
      );
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'KNOWLEDGE_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
      res.status(500).json(response);
    }
  });

  // ----------
  // POST /api/knowledge
  // ----------
  app.post('/api/knowledge', (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId: string }).requestId;
    try {
      const interaction = req.body;

      // 输入校验：检查必填字段
      if (!interaction || typeof interaction !== 'object') {
        const response: ApiResponse = {
          success: false,
          error: { code: 'INVALID_INPUT', message: '请求体必须是对象' },
        };
        res.status(400).json(response);
        return;
      }

      const requiredFields = [
        'id',
        'drugName',
        'foodCategory',
        'riskLevel',
        'description',
        'suggestion',
      ];
      const missingFields = requiredFields.filter((field) => !(field in interaction));
      if (missingFields.length > 0) {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'MISSING_FIELDS',
            message: `缺少必填字段: ${missingFields.join(', ')}`,
          },
        };
        res.status(400).json(response);
        return;
      }

      // 风险等级校验
      const validRiskLevels = ['high', 'medium', 'low'];
      if (!validRiskLevels.includes(interaction.riskLevel)) {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'INVALID_RISK_LEVEL',
            message: `riskLevel 必须是以下之一: ${validRiskLevels.join(', ')}`,
          },
        };
        res.status(400).json(response);
        return;
      }

      // 检查 ID 是否已存在
      const existingInteractions = knowledgeBase.getAllInteractions();
      if (existingInteractions.some((i) => i.id === interaction.id)) {
        const response: ApiResponse = {
          success: false,
          error: { code: 'DUPLICATE_ID', message: `ID 为 ${interaction.id} 的规则已存在` },
        };
        res.status(409).json(response);
        return;
      }

      // 添加规则到知识库（内存）
      knowledgeBase.addInteraction(interaction);
      logKnowledgeChange(requestId, 'add', interaction.id, {
        drugName: interaction.drugName,
        foodCategory: interaction.foodCategory,
      });

      // 持久化到文件
      const filePath = path.join(config.knowledgeBase.path, 'drug-food-interactions.json');
      knowledgeBase.saveToFile(filePath);

      const response: ApiResponse<{ message: string; interaction: typeof interaction }> = {
        success: true,
        data: { message: '规则添加成功', interaction },
      };
      res.status(201).json(response);
    } catch (err) {
      logError(
        requestId,
        err instanceof Error ? err : new Error(String(err)),
        'POST /api/knowledge'
      );
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'ADD_RULE_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
      res.status(500).json(response);
    }
  });

  // ----------
  // DELETE /api/knowledge/:id
  // ----------
  app.delete('/api/knowledge/:id', (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId: string }).requestId;
    try {
      const { id } = req.params;

      if (!id || typeof id !== 'string' || id.trim() === '') {
        const response: ApiResponse = {
          success: false,
          error: { code: 'INVALID_ID', message: '规则 ID 不能为空' },
        };
        res.status(400).json(response);
        return;
      }

      const interactions = knowledgeBase.getAllInteractions();
      const interactionIndex = interactions.findIndex((i) => i.id === id);

      if (interactionIndex === -1) {
        const response: ApiResponse = {
          success: false,
          error: { code: 'NOT_FOUND', message: `未找到 ID 为 ${id} 的规则` },
        };
        res.status(404).json(response);
        return;
      }

      const deletedInteraction = interactions[interactionIndex];

      // 从内存中删除（从后往前删除避免索引问题）
      interactions.splice(interactionIndex, 1);

      // 重建索引并更新内存中的知识库
      const newKb = new KnowledgeBase();
      newKb.loadFromObject({ interactions });
      // 替换服务器使用的知识库实例
      Object.assign(knowledgeBase, newKb);

      // 持久化到文件
      const filePath = path.join(config.knowledgeBase.path, 'drug-food-interactions.json');
      knowledgeBase.saveToFile(filePath);
      logKnowledgeChange(requestId, 'delete', id, { drugName: deletedInteraction.drugName });

      const response: ApiResponse<{
        message: string;
        deletedInteraction: typeof deletedInteraction;
      }> = {
        success: true,
        data: { message: '规则删除成功', deletedInteraction },
      };
      res.json(response);
    } catch (err) {
      logError(
        requestId,
        err instanceof Error ? err : new Error(String(err)),
        'DELETE /api/knowledge/:id'
      );
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'DELETE_RULE_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
      res.status(500).json(response);
    }
  });

  // ----------
  // GET /api/foods
  // ----------
  app.get('/api/foods', (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId: string }).requestId;
    try {
      const { name } = req.query as { name?: string };
      const foods = foodNutrientDB.search(name || '');
      const response: ApiResponse<{ foods: typeof foods }> = {
        success: true,
        data: { foods },
      };
      res.json(response);
    } catch (err) {
      logError(requestId, err instanceof Error ? err : new Error(String(err)), 'GET /api/foods');
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'FOOD_QUERY_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
      res.status(500).json(response);
    }
  });

  // ----------
  // GET /api/report/:patientId
  // ----------
  app.get('/api/report/:patientId', (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId: string }).requestId;
    try {
      const patientId = String(req.params.patientId);
      const result = patientReports.get(patientId);

      if (!result) {
        const response: ApiResponse = {
          success: false,
          error: { code: 'NOT_FOUND', message: `未找到患者 ${patientId} 的报告` },
        };
        res.status(404).json(response);
        return;
      }

      // 生成 HTML 报告
      const templatesDir = path.join(PROJECT_ROOT, 'templates');
      const htmlPath = path.join(PROJECT_ROOT, `temp_${Date.now()}_${patientId}.html`);
      generateHTMLReport(result, htmlPath);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="report_${patientId}.html"`);
      res.sendFile(htmlPath);
    } catch (err) {
      logError(
        requestId,
        err instanceof Error ? err : new Error(String(err)),
        'GET /api/report/:patientId'
      );
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'REPORT_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
      res.status(500).json(response);
    }
  });

  // ----------
  // POST /api/reports/batch
  // ----------
  app.post('/api/reports/batch', (req: Request, res: Response) => {
    const requestId = (req as Request & { requestId: string }).requestId;
    try {
      const { patients } = req.body as {
        patients: Array<{
          patient_id: string;
          medications: string[];
          menu: { dishes: string[] };
        }>;
      };

      if (!patients || !Array.isArray(patients) || patients.length === 0) {
        const response: ApiResponse = {
          success: false,
          error: { code: 'INVALID_REQUEST', message: 'patients 必须是包含患者数据的非空数组' },
        };
        res.status(400).json(response);
        return;
      }

      // 创建临时输出目录
      const outputDir = path.join(PROJECT_ROOT, `temp_batch_${Date.now()}`);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      const results: Array<{
        patientId: string;
        medications: string[];
        result: DetectionResult;
      }> = [];

      for (const patient of patients) {
        const parseResult = normalizer.parseMenu(patient.menu.dishes);
        const result = runDetection(
          patient.medications,
          parseResult.ingredients,
          normalizer,
          detector
        );
        result.patientId = patient.patient_id;
        patientReports.set(patient.patient_id, result);

        // 生成单个 HTML 报告
        const patientDir = path.join(outputDir, patient.patient_id);
        if (!fs.existsSync(patientDir)) {
          fs.mkdirSync(patientDir, { recursive: true });
        }
        const htmlPath = path.join(patientDir, `report.html`);
        generateHTMLReport(result, htmlPath);

        results.push({
          patientId: patient.patient_id,
          medications: patient.medications,
          result,
        });
      }

      // 生成汇总仪表盘
      const dashboardData = DashboardGenerator.createPatientDataFromResults(results, outputDir);
      const dashboardPath = path.join(outputDir, 'index.html');
      generateDashboard(dashboardData, dashboardPath);

      // 生成 ZIP 文件
      const zipPath = path.join(outputDir, `batch_reports_${Date.now()}.zip`);

      const output = fs.createWriteStream(zipPath);
      const archive = archiver.create('zip', { zlib: { level: 9 } });

      archive.pipe(output);

      // 添加所有报告文件
      archive.directory(outputDir, false);

      archive.finalize();

      // 等待 ZIP 生成完成
      output.on('close', () => {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="batch_reports_${Date.now()}.zip"`
        );
        const zipData = fs.readFileSync(zipPath);
        res.send(zipData);

        // 清理临时文件
        fs.rmSync(outputDir, { recursive: true, force: true });
      });

      archive.on('error', (err: Error) => {
        throw err;
      });
    } catch (err) {
      logError(
        requestId,
        err instanceof Error ? err : new Error(String(err)),
        'POST /api/reports/batch'
      );
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'BATCH_REPORT_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
      res.status(500).json(response);
    }
  });

  // 404 处理
  app.use((_req: Request, res: Response) => {
    const response: ApiResponse = {
      success: false,
      error: { code: 'NOT_FOUND', message: 'API 路由不存在' },
    };
    res.status(404).json(response);
  });

  // 错误处理
  app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
    const requestId = (req as Request & { requestId: string }).requestId || 'unknown';
    logError(requestId, err, 'Unhandled error');
    const response: ApiResponse = {
      success: false,
      error: { code: 'SERVER_ERROR', message: err.message },
    };
    res.status(500).json(response);
  });

  return app;
}

/**
 * 启动 API 服务器
 */
export function startServer(port?: number): void {
  const actualPort = port ?? config.api.port;
  const app = createApp();
  app.listen(actualPort, () => {
    logServerStart(actualPort);
    console.log('='.repeat(60));
    console.log('  膳食-药品相互作用检测系统 - REST API');
    console.log('='.repeat(60));
    console.log(`  服务地址: http://localhost:${port}`);
    console.log(`  健康检查: http://localhost:${port}/health`);
    console.log(`  检测接口: POST http://localhost:${port}/api/detect`);
    console.log(`  知识库接口: GET http://localhost:${port}/api/knowledge`);
    console.log(`  食物查询: GET http://localhost:${port}/api/foods`);
    console.log('='.repeat(60));
    console.log('');
    console.log('按 Ctrl+C 停止服务');
  });
}
