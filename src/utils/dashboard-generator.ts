/**
 * 批量检测汇总仪表盘生成器
 */

import * as fs from 'fs';
import * as path from 'path';
import ejs from 'ejs';
import { DetectionResult } from '../types';

/**
 * 患者仪表盘数据结构
 */
export interface PatientDashboardData {
  patientId: string;
  medications: string[];
  totalInteractions: number;
  riskLevel: 'high' | 'medium' | 'low' | 'none';
  reportPath: string;
}

/**
 * 仪表盘汇总数据结构
 */
export interface DashboardSummary {
  total: number;
  highRisk: number;
  mediumRisk: number;
  lowRisk: number;
  noRisk: number;
}

/**
 * 仪表盘生成器类
 */
export class DashboardGenerator {
  private templatePath: string;

  constructor(templatePath: string) {
    this.templatePath = templatePath;
  }

  /**
   * 生成仪表盘HTML
   */
  generate(patients: PatientDashboardData[], currentFilter: string = 'all'): string {
    // 计算汇总数据
    const summary: DashboardSummary = {
      total: patients.length,
      highRisk: patients.filter((p) => p.riskLevel === 'high').length,
      mediumRisk: patients.filter((p) => p.riskLevel === 'medium').length,
      lowRisk: patients.filter((p) => p.riskLevel === 'low').length,
      noRisk: patients.filter((p) => p.riskLevel === 'none').length,
    };

    // EJS 模板参数
    const data = {
      summary,
      patients,
      currentFilter,
      timestamp: new Date().toLocaleString('zh-CN', {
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
   * 保存仪表盘HTML到文件
   */
  saveToFile(
    patients: PatientDashboardData[],
    outputPath: string,
    currentFilter: string = 'all'
  ): void {
    const html = this.generate(patients, currentFilter);
    fs.writeFileSync(outputPath, html, 'utf-8');
  }

  /**
   * 从检测结果列表创建仪表盘数据
   */
  static createPatientDataFromResults(
    results: { patientId: string; medications: string[]; result: DetectionResult }[],
    reportBaseDir: string
  ): PatientDashboardData[] {
    return results.map((r) => {
      let riskLevel: 'high' | 'medium' | 'low' | 'none' = 'none';

      if (r.result.summary.highRisk > 0) {
        riskLevel = 'high';
      } else if (r.result.summary.mediumRisk > 0) {
        riskLevel = 'medium';
      } else if (r.result.summary.lowRisk > 0) {
        riskLevel = 'low';
      } else {
        riskLevel = 'none';
      }

      return {
        patientId: r.patientId,
        medications: r.medications,
        totalInteractions: r.result.summary.totalInteractions,
        riskLevel,
        reportPath: path.join(r.patientId, `${r.patientId}_report.html`),
      };
    });
  }

  /**
   * 创建默认生成器实例
   */
  static createDefault(): DashboardGenerator {
    const templatePath = path.join(__dirname, '../../templates/dashboard.ejs');
    return new DashboardGenerator(templatePath);
  }
}

/**
 * 生成并保存仪表盘
 */
export function generateDashboard(
  patients: PatientDashboardData[],
  outputPath: string,
  currentFilter: string = 'all'
): void {
  const generator = DashboardGenerator.createDefault();
  generator.saveToFile(patients, outputPath, currentFilter);
}
