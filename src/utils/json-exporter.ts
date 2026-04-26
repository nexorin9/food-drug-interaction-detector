/**
 * JSON 导出模块
 */

import * as fs from 'fs';
import { DetectionResult } from '../types';

/**
 * JSON导出器类
 */
export class JSONExporter {
  /**
   * 导出为格式化的JSON字符串
   */
  static export(result: DetectionResult, pretty: boolean = true): string {
    if (pretty) {
      return JSON.stringify(result, null, 2);
    }
    return JSON.stringify(result);
  }

  /**
   * 保存为JSON文件
   */
  static saveToFile(result: DetectionResult, outputPath: string, pretty: boolean = true): void {
    const json = this.export(result, pretty);
    fs.writeFileSync(outputPath, json, 'utf-8');
  }

  /**
   * 导出为精简版JSON（不含元数据）
   */
  static exportCompact(result: DetectionResult): string {
    const compact = {
      patientId: result.patientId,
      medications: result.medications,
      interactions: result.detectedInteractions.map((i) => ({
        drug: i.drugName,
        food: i.foodExample,
        risk: i.riskLevel,
        description: i.description,
        suggestion: i.suggestion,
      })),
      summary: {
        total: result.summary.totalInteractions,
        high: result.summary.highRisk,
        medium: result.summary.mediumRisk,
        low: result.summary.lowRisk,
      },
      timestamp: result.timestamp,
    };

    return JSON.stringify(compact, null, 2);
  }
}

/**
 * 批量JSON导出
 */
export class BatchJSONExporter {
  /**
   * 导出批量检测结果为JSON数组
   */
  static exportBatch(results: DetectionResult[]): string {
    const batch = results.map((result) => ({
      patientId: result.patientId,
      medications: result.medications,
      detectedInteractions: result.detectedInteractions,
      summary: result.summary,
      timestamp: result.timestamp,
    }));

    return JSON.stringify(batch, null, 2);
  }

  /**
   * 保存批量结果到JSON文件
   */
  static saveBatchToFile(results: DetectionResult[], outputPath: string): void {
    const json = this.exportBatch(results);
    fs.writeFileSync(outputPath, json, 'utf-8');
  }

  /**
   * 导出为汇总格式（每个患者一条记录）
   */
  static exportSummary(results: DetectionResult[]): string {
    const summary = results.map((result) => ({
      patientId: result.patientId || 'unknown',
      medications: result.medications,
      interactionCount: result.summary.totalInteractions,
      highRiskCount: result.summary.highRisk,
      mediumRiskCount: result.summary.mediumRisk,
      lowRiskCount: result.summary.lowRisk,
      hasHighRisk: result.summary.highRisk > 0,
      timestamp: result.timestamp,
    }));

    return JSON.stringify(summary, null, 2);
  }
}
