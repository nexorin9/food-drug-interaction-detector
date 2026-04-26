/**
 * CSV 导出模块
 */

import * as fs from 'fs';
import { DetectionResult } from '../types';

/**
 * CSV导出器类
 */
export class CSVExporter {
  /**
   * 将检测结果导出为CSV格式字符串
   */
  static export(result: DetectionResult): string {
    const records = this.buildRecords(result);
    return this.stringifyRecords(records);
  }

  /**
   * 保存为CSV文件
   */
  static saveToFile(result: DetectionResult, outputPath: string): void {
    const csv = this.export(result);
    fs.writeFileSync(outputPath, '\ufeff' + csv, 'utf-8'); // BOM for Excel
  }

  /**
   * 构建CSV记录
   */
  private static buildRecords(result: DetectionResult): object[] {
    return result.detectedInteractions.map((interaction, index) => ({
      index: index + 1,
      drugName: interaction.drugName,
      drugAlias: interaction.drugAlias || '',
      foodCategory: interaction.foodCategory,
      foodExample: interaction.foodExample,
      nutrient: interaction.nutrient || '',
      riskLevel: this.formatRiskLevel(interaction.riskLevel),
      description: interaction.description,
      suggestion: interaction.suggestion,
    }));
  }

  /**
   * 将记录数组转换为CSV字符串
   */
  static stringifyRecords(records: object[]): string {
    if (records.length === 0) return '';

    const columns = Object.keys(records[0]);
    const lines: string[] = [];

    // 标题行
    lines.push(columns.map((c) => this.escapeCSV(c)).join(','));

    // 数据行
    for (const record of records) {
      const values = columns.map((col) =>
        this.escapeCSV(String((record as Record<string, unknown>)[col]))
      );
      lines.push(values.join(','));
    }

    return lines.join('\n');
  }

  /**
   * 转义CSV字段
   */
  private static escapeCSV(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return '"' + value.replace(/"/g, '""') + '"';
    }
    return value;
  }

  /**
   * 格式化风险等级为中文
   */
  private static formatRiskLevel(level: string): string {
    switch (level) {
      case 'high':
        return '高危';
      case 'medium':
        return '中危';
      case 'low':
        return '低危';
      default:
        return level;
    }
  }
}

/**
 * 批量CSV导出（用于批量检测）
 */
export class BatchCSVExporter {
  /**
   * 导出批量检测汇总CSV
   */
  static exportBatchResults(results: DetectionResult[]): string {
    const records: object[] = [];

    for (const result of results) {
      for (const interaction of result.detectedInteractions) {
        records.push({
          patientId: result.patientId || 'unknown',
          medications: result.medications.join('; '),
          drugName: interaction.drugName,
          foodExample: interaction.foodExample,
          riskLevel: this.formatRiskLevel(interaction.riskLevel),
          description: interaction.description,
          suggestion: interaction.suggestion,
          timestamp: result.timestamp,
        });
      }
    }

    return CSVExporter.stringifyRecords(records);
  }

  /**
   * 保存批量结果到CSV
   */
  static saveBatchToFile(results: DetectionResult[], outputPath: string): void {
    const csv = this.exportBatchResults(results);
    fs.writeFileSync(outputPath, '\ufeff' + csv, 'utf-8');
  }

  private static formatRiskLevel(level: string): string {
    switch (level) {
      case 'high':
        return '高危';
      case 'medium':
        return '中危';
      case 'low':
        return '低危';
      default:
        return level;
    }
  }
}
