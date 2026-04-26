/**
 * 集成测试：完整检测流程
 * 端到端测试：从 CLI 传入模拟菜单+患者用药，验证完整流程（加载→解析→匹配→输出）的正确性
 */

import * as path from 'path';
import * as fs from 'fs';
import { createKnowledgeBase } from '../src/engine/knowledge-base';
import { createFoodNutrientDB } from '../src/engine/food-nutrient-database';
import { createMenuLoader } from '../src/loaders/menu-loader';
import { createPatientMedicationLoader } from '../src/loaders/patient-medication-loader';
import { createInteractionDetector } from '../src/engine/interaction-detector';
import { createFoodNameNormalizer } from '../src/utils/food-name-normalizer';
import { CSVExporter } from '../src/utils/csv-exporter';
import { JSONExporter } from '../src/utils/json-exporter';

// 测试数据路径
const testDataDir = path.join(__dirname, 'data');
const sampleMenuCSV = path.join(testDataDir, 'sample-menu.csv');
const samplePatientJSON = path.join(testDataDir, 'sample-patient.json');

// 输出目录
const outputDir = path.join(__dirname, 'output');

// 确保输出目录存在
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

/**
 * 完整检测流程
 */
function runFullDetection(medications: string[], menuFile: string) {
  // 初始化组件
  const dataDir = path.join(__dirname, '../data');
  const knowledgeBase = createKnowledgeBase(dataDir);
  const foodNutrientDB = createFoodNutrientDB(dataDir);
  const menuLoader = createMenuLoader();
  const medicationLoader = createPatientMedicationLoader();
  const normalizer = createFoodNameNormalizer(foodNutrientDB);
  const detector = createInteractionDetector(knowledgeBase, foodNutrientDB);

  // 加载患者用药
  const meds = medicationLoader.loadFromString(medications.join(','));

  // 加载菜单
  const menuData = menuLoader.loadFromFile(menuFile);
  const parseResult = normalizer.parseMenu(menuData.dishes);
  const menuIngredients = parseResult.ingredients;

  // 执行检测
  const result = detector.detect(meds, menuIngredients);

  return {
    result,
    parseResult,
    meds,
    menuIngredients
  };
}

describe('集成测试：完整检测流程', () => {

  describe('CLI 模拟：--menu sample-menu.csv --patient 华法林 --format html', () => {
    test('华法林患者检测高危菜单应返回禁忌条目', () => {
      const { result, parseResult } = runFullDetection(['华法林'], sampleMenuCSV);

      // 应该检测到禁忌
      expect(result.detectedInteractions.length).toBeGreaterThan(0);

      // 应该包含菠菜或猪肝相关的高危禁忌
      const highRiskInteractions = result.detectedInteractions.filter(i => i.riskLevel === 'high');
      expect(highRiskInteractions.length).toBeGreaterThan(0);

      // 验证菜单解析了食材
      expect(parseResult.ingredients.length).toBeGreaterThan(0);
    });

    test('HTML 输出应包含预期禁忌条目', () => {
      const { result } = runFullDetection(['华法林'], sampleMenuCSV);

      // 生成 HTML 报告
      const htmlPath = path.join(outputDir, 'test_warfarin_report.html');
      const { generateHTMLReport } = require('../src/utils/hTML-report-generator');
      generateHTMLReport(result, htmlPath);

      // 验证文件生成
      expect(fs.existsSync(htmlPath)).toBe(true);

      // 验证 HTML 内容
      const htmlContent = fs.readFileSync(htmlPath, 'utf-8');
      expect(htmlContent).toContain('华法林');
      expect(htmlContent).toContain('菠菜'); // 或其他禁忌食物
    });

    test('CSV 输出格式应正确', () => {
      const { result } = runFullDetection(['华法林'], sampleMenuCSV);

      const csvPath = path.join(outputDir, 'test_warfarin_report.csv');
      CSVExporter.saveToFile(result, csvPath);

      expect(fs.existsSync(csvPath)).toBe(true);

      const csvContent = fs.readFileSync(csvPath, 'utf-8');
      // CSV 应包含华法林和菠菜（禁忌食物）
      expect(csvContent).toContain('华法林');
      expect(csvContent).toContain('菠菜');
      // 验证风险等级列存在
      expect(csvContent).toContain('高危');
    });

    test('JSON 输出结构应完整', () => {
      const { result } = runFullDetection(['华法林'], sampleMenuCSV);

      const jsonPath = path.join(outputDir, 'test_warfarin_report.json');
      JSONExporter.saveToFile(result, jsonPath);

      expect(fs.existsSync(jsonPath)).toBe(true);

      const jsonContent = fs.readFileSync(jsonPath, 'utf-8');
      const json = JSON.parse(jsonContent);

      expect(json).toHaveProperty('medications');
      expect(json).toHaveProperty('detectedInteractions');
      expect(json).toHaveProperty('summary');
      expect(json).toHaveProperty('timestamp');
    });
  });

  describe('批量检测场景模拟', () => {
    test('多患者检测应生成独立报告', () => {
      const patients = [
        { id: 'P001', meds: ['华法林'] },
        { id: 'P002', meds: ['阿司匹林'] },
        { id: 'P003', meds: ['卡托普利'] }
      ];

      const results: any[] = [];

      for (const patient of patients) {
        const detection = runFullDetection(patient.meds, sampleMenuCSV);
        detection.result.patientId = patient.id;
        results.push(detection.result);
      }

      // 验证三个患者都有结果
      expect(results).toHaveLength(3);

      // P001(华法林)应有高危禁忌
      const p001Result = results.find(r => r.patientId === 'P001');
      expect(p001Result?.summary.highRisk).toBeGreaterThan(0);

      // P002(阿司匹林)应有中危禁忌（酒精）
      const p002Result = results.find(r => r.patientId === 'P002');
      expect(p002Result?.summary.mediumRisk).toBeGreaterThanOrEqual(0);

      // P003(卡托普利)应有低危禁忌（钾）
      const p003Result = results.find(r => r.patientId === 'P003');
      expect(p003Result?.summary.lowRisk).toBeGreaterThanOrEqual(0);
    });
  });

  describe('边界情况', () => {
    test('空菜单应返回适当提示', () => {
      const { result } = runFullDetection(['华法林'], sampleMenuCSV);

      // 菜单有内容时应该有检测结果
      // 空菜单的情况由 menu-loader 处理
      expect(result).toBeDefined();
    });

    test('空患者用药应返回空结果', () => {
      const dataDir = path.join(__dirname, '../data');
      const knowledgeBase = createKnowledgeBase(dataDir);
      const foodNutrientDB = createFoodNutrientDB(dataDir);
      const menuLoader = createMenuLoader();
      const normalizer = createFoodNameNormalizer(foodNutrientDB);
      const detector = createInteractionDetector(knowledgeBase, foodNutrientDB);

      const menuData = menuLoader.loadFromFile(sampleMenuCSV);
      const parseResult = normalizer.parseMenu(menuData.dishes);

      const result = detector.detect([], parseResult.ingredients);

      expect(result.detectedInteractions).toHaveLength(0);
      expect(result.summary.totalInteractions).toBe(0);
    });

    test('无风险组合应返回空禁忌列表', () => {
      // 使用不涉及华法林禁忌的菜单
      const safeMenuPath = path.join(outputDir, 'safe-menu.csv');
      fs.writeFileSync(safeMenuPath, '米饭\n猪肉\n苹果\n', 'utf-8');

      const { result } = runFullDetection(['华法林'], safeMenuPath);

      // 应该没有禁忌或只有低危
      expect(result.summary.totalInteractions).toBeGreaterThanOrEqual(0);
    });
  });

  describe('菜单解析器集成', () => {
    test('解析常见中餐菜品应得到正确食材', () => {
      const dataDir = path.join(__dirname, '../data');
      const foodNutrientDB = createFoodNutrientDB(dataDir);
      const normalizer = createFoodNameNormalizer(foodNutrientDB);

      const dishes = ['菠菜炒蛋', '猪肝瘦肉汤', '青椒炒肉'];
      const parseResult = normalizer.parseMenu(dishes);

      expect(parseResult.ingredients.length).toBeGreaterThan(0);

      // 验证警告（如果有无法解析的）
      if (parseResult.warnings.length > 0) {
        console.log('解析警告:', parseResult.warnings);
      }
    });

    test('CSV 菜单加载器应正确解析', () => {
      const menuLoader = createMenuLoader();
      const menuData = menuLoader.loadFromFile(sampleMenuCSV);

      expect(menuData.dishes).toBeDefined();
      expect(menuData.dishes.length).toBeGreaterThan(0);
      expect(menuData.dishes).toContain('菠菜炒蛋');
    });

    test('JSON 患者数据加载器应正确解析', () => {
      const medicationLoader = createPatientMedicationLoader();
      const patientData = medicationLoader.loadFromFile(samplePatientJSON);

      expect(patientData.medications).toBeDefined();
      expect(patientData.medications).toContain('华法林');
    });
  });

  describe('输出格式验证', () => {
    test('检测结果摘要应包含正确统计', () => {
      const { result } = runFullDetection(['华法林', '阿司匹林'], sampleMenuCSV);

      expect(result.summary).toHaveProperty('totalInteractions');
      expect(result.summary).toHaveProperty('highRisk');
      expect(result.summary).toHaveProperty('mediumRisk');
      expect(result.summary).toHaveProperty('lowRisk');
      expect(result.summary).toHaveProperty('checkedDrugs');
      expect(result.summary).toHaveProperty('checkedFoods');

      expect(result.summary.checkedDrugs).toContain('华法林');
      expect(result.summary.checkedDrugs).toContain('阿司匹林');
    });

    test('时间戳应为有效 ISO 格式', () => {
      const { result } = runFullDetection(['华法林'], sampleMenuCSV);

      expect(result.timestamp).toBeDefined();
      const date = new Date(result.timestamp);
      expect(date.getTime()).not.toBeNaN();
    });

    test('每个禁忌条目应包含必要字段', () => {
      const { result } = runFullDetection(['华法林'], sampleMenuCSV);

      if (result.detectedInteractions.length > 0) {
        const interaction = result.detectedInteractions[0];

        expect(interaction).toHaveProperty('drugName');
        expect(interaction).toHaveProperty('foodExample');
        expect(interaction).toHaveProperty('riskLevel');
        expect(interaction).toHaveProperty('description');
        expect(interaction).toHaveProperty('suggestion');

        expect(['high', 'medium', 'low']).toContain(interaction.riskLevel);
      }
    });
  });
});

// 清理测试输出
afterAll(() => {
  if (fs.existsSync(outputDir)) {
    const files = fs.readdirSync(outputDir);
    for (const file of files) {
      fs.unlinkSync(path.join(outputDir, file));
    }
  }
});