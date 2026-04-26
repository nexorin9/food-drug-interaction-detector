/**
 * HTML报告生成器
 */

import * as fs from 'fs';
import * as path from 'path';
import ejs from 'ejs';
import { DetectionResult } from '../types';
import { getProjectRoot } from '../config';

/**
 * HTML报告生成器类
 */
export class HTMLReportGenerator {
  private templatePath: string;

  constructor(templatePath: string) {
    this.templatePath = templatePath;
  }

  /**
   * 生成HTML报告
   */
  generate(result: DetectionResult): string {
    // EJS 模板参数
    const data = {
      patientId: result.patientId || '未指定',
      medications: result.medications,
      detectedInteractions: result.detectedInteractions,
      summary: result.summary,
      timestamp: new Date(result.timestamp).toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };

    // 渲染模板
    const template = fs.readFileSync(this.templatePath, 'utf-8');
    return ejs.render(template, data, {
      rmWhitespace: false,
      debug: false,
    });
  }

  /**
   * 保存HTML报告到文件
   */
  saveToFile(result: DetectionResult, outputPath: string): void {
    const html = this.generate(result);
    fs.writeFileSync(outputPath, html, 'utf-8');
  }

  /**
   * 创建默认生成器实例
   */
  static createDefault(): HTMLReportGenerator {
    // templates/ 在 food-drug-interaction-detector/ 下
    // 使用 __filename 而非 __dirname（ts-node/ts-jest 中 __dirname 可能为虚拟路径）
    // src/utils/*.ts → __filename = .../src/utils/hTML-report-generator.ts
    // dist/src/utils/*.js → __filename = .../dist/src/utils/hTML-report-generator.js
    // 需要向上2层到达 food-drug-interaction-detector/ 再进入 templates/
    const templatePath = path.resolve(path.dirname(__filename), '../../templates', 'warning-report.ejs');
    return new HTMLReportGenerator(templatePath);
  }
}

/**
 * 生成并保存HTML报告
 */
export function generateHTMLReport(result: DetectionResult, outputPath: string): void {
  const generator = HTMLReportGenerator.createDefault();
  generator.saveToFile(result, outputPath);
}
