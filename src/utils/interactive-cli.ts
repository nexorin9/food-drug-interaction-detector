/**
 * 交互式 CLI 模块
 * 实现无参数启动时的交互式问答模式
 */

import * as readline from 'readline';
import * as path from 'path';
import * as fs from 'fs';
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
import { DetectionResult } from '../types';

/**
 * 输出样式
 */
const styles = {
  header: '\x1b[36m%s\x1b[0m', // 青色
  success: '\x1b[32m%s\x1b[0m', // 绿色
  warning: '\x1b[33m%s\x1b[0m', // 黄色
  error: '\x1b[31m%s\x1b[0m', // 红色
  info: '\x1b[34m%s\x1b[0m', // 蓝色
  bold: '\x1b[1m%s\x1b[0m', // 粗体
};

/**
 * 交互式 CLI 类
 */
export class InteractiveCLI {
  private rl: readline.Interface;
  private dataDir: string;
  private knowledgeBase: ReturnType<typeof createKnowledgeBase>;
  private foodNutrientDB: ReturnType<typeof createFoodNutrientDB>;
  private menuLoader: ReturnType<typeof createMenuLoader>;
  private medicationLoader: ReturnType<typeof createPatientMedicationLoader>;
  private normalizer: ReturnType<typeof createFoodNameNormalizer>;
  private detector: ReturnType<typeof createInteractionDetector>;

  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    this.dataDir = path.join(__dirname, '../../../data');
    this.knowledgeBase = createKnowledgeBase(this.dataDir);
    this.foodNutrientDB = createFoodNutrientDB(this.dataDir);
    this.menuLoader = createMenuLoader();
    this.medicationLoader = createPatientMedicationLoader();
    this.normalizer = createFoodNameNormalizer(this.foodNutrientDB);
    this.detector = createInteractionDetector(this.knowledgeBase, this.foodNutrientDB);
  }

  /**
   * 显示欢迎信息
   */
  private showWelcome(): void {
    console.log(
      '\n' + styles.header + '╔═══════════════════════════════════════════════════════════════╗'
    );
    console.log(
      styles.header + '║     膳食-药品相互作用检测系统 - 交互式模式                       ║'
    );
    console.log(
      styles.header + '║     Food-Drug Interaction Detector - Interactive Mode           ║'
    );
    console.log(
      styles.header + '╚═══════════════════════════════════════════════════════════════╝\x1b[0m'
    );
    console.log('');
    console.log('本工具用于检测患者用药与菜单成分之间的禁忌相互作用。');
    console.log('按 Ctrl+C 可安全退出。');
    console.log('');
  }

  /**
   * 询问患者用药
   */
  private async askMedications(): Promise<string[]> {
    return new Promise((resolve) => {
      this.rl.question('请输入患者用药（多个药品用逗号分隔）: ', (answer) => {
        if (!answer.trim()) {
          console.log(styles.warning + '警告: 用药列表不能为空，请重新输入\x1b[0m');
          resolve(this.askMedications());
        } else {
          const medications = answer
            .split(',')
            .map((m) => m.trim())
            .filter((m) => m);
          resolve(medications);
        }
      });
    });
  }

  /**
   * 询问是否有菜单文件
   */
  private async askHasMenuFile(): Promise<boolean> {
    return new Promise((resolve) => {
      this.rl.question('是否提供菜单文件？(y/n，默认为 n）: ', (answer) => {
        const hasMenu = answer.trim().toLowerCase() === 'y';
        resolve(hasMenu);
      });
    });
  }

  /**
   * 询问菜单文件路径
   */
  private async askMenuFilePath(): Promise<string | undefined> {
    return new Promise((resolve) => {
      this.rl.question('请输入菜单文件路径: ', async (filePath) => {
        if (!filePath.trim()) {
          console.log(styles.warning + '警告: 文件路径不能为空\x1b[0m');
          resolve(this.askMenuFilePath());
        } else if (!fs.existsSync(filePath.trim())) {
          console.log(styles.error + `错误: 文件不存在 - ${filePath}\x1b[0m`);
          resolve(this.askMenuFilePath());
        } else {
          resolve(filePath.trim());
        }
      });
    });
  }

  /**
   * 询问输出格式
   */
  private async askOutputFormat(): Promise<'html' | 'csv' | 'json' | 'text'> {
    return new Promise((resolve) => {
      this.rl.question('选择输出格式 (html/csv/json/text，默认为 html）: ', (answer) => {
        const format = (answer.trim() || 'html').toLowerCase();
        if (['html', 'csv', 'json', 'text'].includes(format)) {
          resolve(format as 'html' | 'csv' | 'json' | 'text');
        } else {
          console.log(styles.warning + '警告: 无效格式，默认为 html\x1b[0m');
          resolve('html');
        }
      });
    });
  }

  /**
   * 询问输出文件路径
   */
  private async askOutputPath(): Promise<string | undefined> {
    return new Promise((resolve) => {
      this.rl.question('输出文件路径（可选，直接回车则显示到屏幕）: ', (answer) => {
        resolve(answer.trim() || undefined);
      });
    });
  }

  /**
   * 执行检测
   */
  private runDetection(
    medications: string[],
    menuFile: string | undefined,
    outputFormat: string,
    outputPath: string | undefined
  ): DetectionResult {
    // 加载菜单
    let menuIngredients: string[] = [];
    if (menuFile) {
      const menuData = this.menuLoader.loadFromFile(menuFile);
      const parseResult = this.normalizer.parseMenu(menuData.dishes);
      menuIngredients = parseResult.ingredients;

      if (parseResult.warnings.length > 0) {
        console.log(styles.warning + '警告: 部分菜品无法解析\x1b[0m');
        for (const warning of parseResult.warnings) {
          console.log(`  - ${warning}`);
        }
      }
    }

    // 执行检测
    const result = this.detector.detect(medications, menuIngredients);
    return result;
  }

  /**
   * 显示检测结果
   */
  private displayResult(
    result: DetectionResult,
    format: string,
    outputPath: string | undefined
  ): void {
    // 生成输出内容
    let content: string;
    let finalPath = outputPath;

    if (format === 'html' && !outputPath) {
      finalPath = path.join(process.cwd(), `interaction_report_${Date.now()}.html`);
    } else if (format === 'csv' && !outputPath) {
      finalPath = path.join(process.cwd(), `interaction_report_${Date.now()}.csv`);
    } else if (format === 'json' && !outputPath) {
      finalPath = path.join(process.cwd(), `interaction_report_${Date.now()}.json`);
    }

    switch (format) {
      case 'html':
        generateHTMLReport(result, finalPath!);
        content = `HTML 报告已保存到: ${finalPath}`;
        break;
      case 'csv':
        CSVExporter.saveToFile(result, finalPath!);
        content = `CSV 报告已保存到: ${finalPath}`;
        break;
      case 'json':
        JSONExporter.saveToFile(result, finalPath!);
        content = `JSON 报告已保存到: ${finalPath}`;
        break;
      default:
        content = this.formatTextResult(result);
    }

    console.log('');
    console.log(styles.success + '═══════════════════════════════════════════════════════════════');
    console.log(styles.success + '                        检测完成');
    console.log(
      styles.success + '═══════════════════════════════════════════════════════════════\x1b[0m'
    );
    console.log('');

    if (result.detectedInteractions.length === 0) {
      console.log(styles.success + '✓ 未检测到禁忌相互作用\x1b[0m');
      console.log('');
      console.log('患者用药: ' + result.medications.join(', '));
    } else {
      console.log(
        styles.warning + `⚠ 检测到 ${result.detectedInteractions.length} 条禁忌相互作用:\x1b[0m`
      );
      console.log('');
      console.log('患者用药: ' + result.medications.join(', '));
      console.log('');
      console.log('风险摘要:');
      console.log(`  高危: ${result.summary.highRisk} 条`);
      console.log(`  中危: ${result.summary.mediumRisk} 条`);
      console.log(`  低危: ${result.summary.lowRisk} 条`);
    }

    console.log('');
    console.log(content);
  }

  /**
   * 格式化文本结果
   */
  private formatTextResult(result: DetectionResult): string {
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
    return lines.join('\n');
  }

  /**
   * 询问是否继续
   */
  private async askContinue(): Promise<boolean> {
    return new Promise((resolve) => {
      this.rl.question('\n是否继续检测另一位患者？(y/n，默认为 n）: ', (answer) => {
        const shouldContinue = answer.trim().toLowerCase() === 'y';
        resolve(shouldContinue);
      });
    });
  }

  /**
   * 运行交互式会话
   */
  async run(): Promise<void> {
    this.showWelcome();

    let continueSession = true;
    while (continueSession) {
      try {
        // 1. 询问患者用药
        const medications = await this.askMedications();
        console.log('');

        // 2. 询问是否有菜单文件
        const hasMenuFile = await this.askHasMenuFile();
        console.log('');

        let menuFile: string | undefined;
        if (hasMenuFile) {
          menuFile = await this.askMenuFilePath();
          console.log('');
        }

        // 3. 询问输出格式
        const outputFormat = await this.askOutputFormat();
        console.log('');

        // 4. 询问输出路径
        const outputPath = await this.askOutputPath();
        console.log('');

        // 5. 执行检测并显示结果
        const result = this.runDetection(medications, menuFile, outputFormat, outputPath);
        this.displayResult(result, outputFormat, outputPath);

        // 6. 询问是否继续
        continueSession = await this.askContinue();
      } catch (err) {
        if (err instanceof Error && err.message.includes('SIGINT')) {
          console.log('\n' + styles.info + '已安全退出。再见！\x1b[0m');
          break;
        }
        console.log(
          styles.error + `错误: ${err instanceof Error ? err.message : String(err)}\x1b[0m`
        );
        continueSession = await this.askContinue();
      }
    }

    console.log('\n' + styles.info + '感谢使用！再见。\x1b[0m\n');
    this.close();
  }

  /**
   * 安全关闭
   */
  close(): void {
    this.rl.close();
  }
}

/**
 * 启动交互式 CLI
 */
export function startInteractiveMode(): void {
  const cli = new InteractiveCLI();

  // 处理 Ctrl+C
  process.on('SIGINT', () => {
    console.log('\n' + styles.info + '\n检测到中断信号，正在安全退出...\x1b[0m');
    cli.close();
    process.exit(0);
  });

  cli.run();
}

/**
 * 检查是否应该进入交互模式
 */
export function shouldEnterInteractiveMode(): boolean {
  // 无参数时进入交互模式
  return process.argv.length === 2;
}
