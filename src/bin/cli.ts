/**
 * CLI 入口文件
 * 膳食-药品相互作用检测系统
 */

import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import { parse } from 'csv-parse/sync';
import { createKnowledgeBase } from '../engine/knowledge-base';
import { createFoodNutrientDB } from '../engine/food-nutrient-database';
import { createMenuLoader } from '../loaders/menu-loader';
import { createPatientMedicationLoader } from '../loaders/patient-medication-loader';
import { createInteractionDetector } from '../engine/interaction-detector';
import { createFoodNameNormalizer } from '../utils/food-name-normalizer';
import { generateHTMLReport } from '../utils/hTML-report-generator';
import { CSVExporter } from '../utils/csv-exporter';
import { JSONExporter } from '../utils/json-exporter';
import { generateDashboard, DashboardGenerator } from '../utils/dashboard-generator';
import { startInteractiveMode, shouldEnterInteractiveMode } from '../utils/interactive-cli';
import { startServer } from '../api/server';
import { DetectionResult, PatientData } from '../types';

// 输出格式化
function formatOutput(result: DetectionResult, format: string): string {
  switch (format) {
    case 'json':
      return JSON.stringify(result, null, 2);

    case 'csv':
      return formatCSV(result);

    case 'html':
    case 'text':
    default:
      return formatText(result);
  }
}

function formatCSV(result: DetectionResult): string {
  const lines: string[] = [];
  lines.push('序号,药品名称,别名,禁忌食物分类,禁忌成分,风险等级,说明,建议');

  let index = 1;
  for (const interaction of result.detectedInteractions) {
    lines.push(
      [
        index++,
        interaction.drugName,
        interaction.drugAlias || '',
        interaction.foodCategory,
        interaction.nutrient || '',
        interaction.riskLevel,
        interaction.description,
        interaction.suggestion,
      ]
        .map((field) => `"${String(field).replace(/"/g, '""')}"`)
        .join(',')
    );
  }

  return lines.join('\n');
}

function formatText(result: DetectionResult): string {
  const lines: string[] = [];

  lines.push('='.repeat(60));
  lines.push('  膳食-药品相互作用检测报告');
  lines.push('='.repeat(60));
  lines.push('');
  lines.push(`检测时间: ${result.timestamp}`);
  lines.push(`患者用药: ${result.medications.join(', ')}`);
  lines.push('');

  if (result.detectedInteractions.length === 0) {
    lines.push('✓ 未检测到禁忌相互作用');
    lines.push('');
    return lines.join('\n');
  }

  lines.push(`检测到 ${result.detectedInteractions.length} 条禁忌相互作用:`);
  lines.push('');

  // 按风险等级分组
  const highRisk = result.detectedInteractions.filter((i) => i.riskLevel === 'high');
  const mediumRisk = result.detectedInteractions.filter((i) => i.riskLevel === 'medium');
  const lowRisk = result.detectedInteractions.filter((i) => i.riskLevel === 'low');

  if (highRisk.length > 0) {
    lines.push('【高危】');
    for (const interaction of highRisk) {
      lines.push(`  ⚠ ${interaction.drugName} + ${interaction.foodExample}`);
      lines.push(`     禁忌原因: ${interaction.description}`);
      lines.push(`     饮食建议: ${interaction.suggestion}`);
      lines.push('');
    }
  }

  if (mediumRisk.length > 0) {
    lines.push('【中危】');
    for (const interaction of mediumRisk) {
      lines.push(`  ⚡ ${interaction.drugName} + ${interaction.foodExample}`);
      lines.push(`     禁忌原因: ${interaction.description}`);
      lines.push(`     饮食建议: ${interaction.suggestion}`);
      lines.push('');
    }
  }

  if (lowRisk.length > 0) {
    lines.push('【低危】');
    for (const interaction of lowRisk) {
      lines.push(`  ℹ ${interaction.drugName} + ${interaction.foodExample}`);
      lines.push(`     禁忌原因: ${interaction.description}`);
      lines.push(`     饮食建议: ${interaction.suggestion}`);
      lines.push('');
    }
  }

  lines.push('='.repeat(60));
  lines.push('摘要:');
  lines.push(`  高危: ${result.summary.highRisk} 条`);
  lines.push(`  中危: ${result.summary.mediumRisk} 条`);
  lines.push(`  低危: ${result.summary.lowRisk} 条`);
  lines.push('='.repeat(60));

  return lines.join('\n');
}

function runDetection(
  menuFile: string | undefined,
  patientMed: string | undefined,
  outputFile: string | undefined,
  format: string
): void {
  // 初始化组件
  const dataDir = path.join(__dirname, '../../../data');
  const knowledgeBase = createKnowledgeBase(dataDir);
  const foodNutrientDB = createFoodNutrientDB(dataDir);
  const menuLoader = createMenuLoader();
  const medicationLoader = createPatientMedicationLoader();
  const normalizer = createFoodNameNormalizer(foodNutrientDB);
  const detector = createInteractionDetector(knowledgeBase, foodNutrientDB);

  // 加载患者用药
  let medications: string[] = [];
  if (patientMed) {
    // 直接从命令行字符串加载
    medications = medicationLoader.loadFromString(patientMed);
  } else if (menuFile) {
    // 尝试从文件名推断（不使用患者用药）
    console.warn('警告: 未指定患者用药，将只进行菜单成分分析');
  }

  if (medications.length === 0) {
    console.error('错误: 未指定患者用药列表');
    console.error('使用 --patient 参数指定用药，例如: --patient 华法林,阿司匹林');
    process.exit(1);
  }

  // 加载菜单
  let menuIngredients: string[] = [];
  if (menuFile) {
    const menuData = menuLoader.loadFromFile(menuFile);
    const parseResult = normalizer.parseMenu(menuData.dishes);
    menuIngredients = parseResult.ingredients;

    if (parseResult.warnings.length > 0) {
      console.warn('警告: 部分菜品无法解析');
      for (const warning of parseResult.warnings) {
        console.warn(`  ${warning}`);
      }
    }
  }

  // 执行检测
  const result = detector.detect(medications, menuIngredients);

  // 输出结果
  const output = formatOutput(result, format);

  if (outputFile) {
    fs.writeFileSync(outputFile, output, 'utf-8');
    console.log(`结果已保存到: ${outputFile}`);
  } else {
    console.log(output);
  }
}

/**
 * 批量检测模式
 * 批量CSV格式: patient_id,medications,menu_file_path
 */
function runBatchDetection(batchFile: string, outputDir: string, format: string): void {
  // 初始化组件
  const dataDir = path.join(__dirname, '../../../data');
  const knowledgeBase = createKnowledgeBase(dataDir);
  const foodNutrientDB = createFoodNutrientDB(dataDir);
  const menuLoader = createMenuLoader();
  const medicationLoader = createPatientMedicationLoader();
  const normalizer = createFoodNameNormalizer(foodNutrientDB);
  const detector = createInteractionDetector(knowledgeBase, foodNutrientDB);

  // 读取批量检测文件
  if (!fs.existsSync(batchFile)) {
    console.error(`错误: 批量检测文件不存在: ${batchFile}`);
    process.exit(1);
  }

  // 创建输出目录
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // 解析 CSV
  const content = fs.readFileSync(batchFile, 'utf-8');
  const records = parse(content, { skip_empty_lines: true, trim: true });

  if (records.length < 2) {
    console.error('错误: 批量检测文件至少需要包含标题行和1条数据');
    process.exit(1);
  }

  // 检查标题行
  const header = records[0].map((h: string) => h.toLowerCase().trim());
  const patientIdIdx = header.indexOf('patient_id');
  const medicationsIdx = header.indexOf('medications');
  const menuFileIdx = header.indexOf('menu_file_path');

  if (medicationsIdx === -1 || menuFileIdx === -1) {
    console.error('错误: 批量检测文件必须包含 medications 和 menu_file_path 列');
    process.exit(1);
  }

  const results: { patientId: string; medications: string[]; result: DetectionResult }[] = [];
  let processedCount = 0;
  let errorCount = 0;

  console.log(`开始批量检测，共 ${records.length - 1} 条记录...`);

  // 处理每条记录
  for (let i = 1; i < records.length; i++) {
    const record = records[i];
    const patientId =
      patientIdIdx !== -1 && record[patientIdIdx] ? record[patientIdIdx].trim() : `patient_${i}`;
    const medicationsStr = record[medicationsIdx] ? record[medicationsIdx].trim() : '';
    const menuFile = record[menuFileIdx] ? record[menuFileIdx].trim() : '';

    if (!medicationsStr || !menuFile) {
      console.warn(`跳过第 ${i + 1} 行: 缺少必要参数`);
      errorCount++;
      continue;
    }

    try {
      // 加载患者用药
      const medications = medicationLoader.loadFromString(medicationsStr);

      // 加载菜单
      if (!fs.existsSync(menuFile)) {
        console.warn(`跳过第 ${i + 1} 行: 菜单文件不存在 - ${menuFile}`);
        errorCount++;
        continue;
      }

      const menuData = menuLoader.loadFromFile(menuFile);
      const parseResult = normalizer.parseMenu(menuData.dishes);
      const menuIngredients = parseResult.ingredients;

      if (parseResult.warnings.length > 0) {
        console.warn(`患者 ${patientId}: 部分菜品无法解析`);
        for (const warning of parseResult.warnings) {
          console.warn(`  ${warning}`);
        }
      }

      // 执行检测
      const result = detector.detect(medications, menuIngredients);
      result.patientId = patientId;

      // 为该患者生成报告
      const patientOutputDir = path.join(outputDir, patientId);
      if (!fs.existsSync(patientOutputDir)) {
        fs.mkdirSync(patientOutputDir, { recursive: true });
      }

      const baseName = `${patientId}_report`;
      let reportPath: string;
          switch (format) {
            case 'html':
              reportPath = path.join(patientOutputDir, `${baseName}.html`);
              generateHTMLReport(result, reportPath);
              console.log(
                `  [${i}/${records.length - 1}] ${patientId}: 已生成 HTML 报告 -> ${reportPath}`
              );
              break;
            case 'csv':
              reportPath = path.join(patientOutputDir, `${baseName}.csv`);
              CSVExporter.saveToFile(result, reportPath);
              console.log(`  [${i}/${records.length - 1}] ${patientId}: 已生成 CSV 报告 -> ${reportPath}`);
              break;
            case 'json':
              reportPath = path.join(patientOutputDir, `${baseName}.json`);
              JSONExporter.saveToFile(result, reportPath);
              console.log(
                `  [${i}/${records.length - 1}] ${patientId}: 已生成 JSON 报告 -> ${reportPath}`
              );
              break;
            default:
              console.log(
                `  [${i}/${records.length - 1}] ${patientId}: 检测到 ${result.detectedInteractions.length} 条禁忌`
              );
          }

      results.push({ patientId, medications, result });
      processedCount++;
    } catch (err) {
      console.warn(
        `处理患者 ${patientId} 时出错: ${err instanceof Error ? err.message : String(err)}`
      );
      errorCount++;
    }
  }

  // 生成汇总报告
  const summary = {
    totalPatients: records.length - 1,
    processed: processedCount,
    errors: errorCount,
    highRisk: results.filter((r) => r.result.summary.highRisk > 0).length,
    mediumRisk: results.filter((r) => r.result.summary.mediumRisk > 0).length,
    lowRisk: results.filter((r) => r.result.summary.lowRisk > 0).length,
    noRisk: results.filter((r) => r.result.summary.totalInteractions === 0).length,
    timestamp: new Date().toISOString(),
  };

  // 保存汇总JSON
  const summaryPath = path.join(outputDir, 'batch_summary.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf-8');

  // 生成汇总仪表盘HTML
  const summaryHtmlPath = path.join(outputDir, 'index.html');
  const dashboardData = DashboardGenerator.createPatientDataFromResults(results, outputDir);
  generateDashboard(dashboardData, summaryHtmlPath);

  console.log('');
  console.log('='.repeat(60));
  console.log('批量检测完成');
  console.log(`处理: ${processedCount}/${records.length - 1}`);
  console.log(`高危患者: ${summary.highRisk}`);
  console.log(`中危患者: ${summary.mediumRisk}`);
  console.log(`低危患者: ${summary.lowRisk}`);
  console.log(`无风险患者: ${summary.noRisk}`);
  console.log(`汇总报告: ${summaryHtmlPath}`);
  console.log('='.repeat(60));
}

// CLI 主程序
function main(): void {
  // 无参数时进入交互模式
  if (shouldEnterInteractiveMode()) {
    startInteractiveMode();
    return;
  }

  const program = new Command();

  program
    .name('fdi')
    .description('膳食-药品相互作用检测系统\n用于检测患者用药与菜单成分之间的禁忌相互作用')
    .version('1.0.0');

  program
    .option('-m, --menu <file>', '菜单文件路径 (支持 CSV/Excel/JSON/TXT)')
    .option('-p, --patient <string>', '患者用药列表 (逗号分隔)')
    .option('-o, --output <file>', '输出文件路径')
    .option('-f, --format <type>', '输出格式: text/json/csv/html', 'text')
    .option('-s, --serve', '启动 REST API 服务')
    .option('--port <number>', 'API 服务端口', '3000')
    .action((options) => {
      if (options.serve) {
        const port = parseInt(String(options.port), 10);
        if (isNaN(port) || port < 1 || port > 65535) {
          console.error('错误: 端口号无效');
          process.exit(1);
        }
        startServer(port);
        return;
      }
      runDetection(options.menu, options.patient, options.output, options.format);
    });

  program
    .command('detect')
    .description('执行检测')
    .requiredOption('-m, --menu <file>', '菜单文件路径')
    .requiredOption('-p, --patient <string>', '患者用药列表')
    .option('-o, --output <file>', '输出文件路径')
    .option('-f, --format <type>', '输出格式: text/json/csv/html', 'text')
    .action((options) => {
      runDetection(options.menu, options.patient, options.output, options.format);
    });

  // 批量检测命令
  program
    .command('batch')
    .description('批量检测模式 - 从 CSV 文件读取多个患者-菜单对')
    .requiredOption('-b, --batch <file>', '批量检测 CSV 文件路径')
    .requiredOption('-o, --output <dir>', '输出目录路径')
    .option('-f, --format <type>', '输出格式: html/csv/json', 'html')
    .action((options) => {
      runBatchDetection(options.batch, options.output, options.format);
    });

  program
    .command('version')
    .description('显示版本信息')
    .action(() => {
      console.log('膳食-药品相互作用检测系统 v1.0.0');
    });

  program.parse(process.argv);
}

// 运行
main();
