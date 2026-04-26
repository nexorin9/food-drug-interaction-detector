/**
 * 患者用药信息加载器
 * 支持 CLI 直接传入、CSV/JSON 文件加载
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse/sync';
import { PatientData } from '../types';

/**
 * 患者用药加载器类
 */
export class PatientMedicationLoader {
  /**
   * 从文件加载患者用药信息
   */
  loadFromFile(filePath: string): PatientData {
    if (!fs.existsSync(filePath)) {
      throw new Error(`患者用药文件不存在: ${filePath}`);
    }

    const ext = path.extname(filePath).toLowerCase();

    switch (ext) {
      case '.csv':
        return this.loadCSV(filePath);
      case '.json':
        return this.loadJSON(filePath);
      default:
        throw new Error(`不支持的患者用药文件格式: ${ext}`);
    }
  }

  /**
   * 从 CSV 加载
   * 格式：patient_id,medications
   * 或：patient_id,medication1,medication2,...
   */
  private loadCSV(filePath: string): PatientData {
    const content = fs.readFileSync(filePath, 'utf-8');
    const records = parse(content, {
      skip_empty_lines: true,
      trim: true,
    });

    // 跳过表头（如果有）
    const firstRecord = records[0];
    const hasHeader = this.isHeaderRow(firstRecord);

    let patientId = 'unknown';
    let medications: string[] = [];

    if (hasHeader && records.length > 1) {
      // 第二行开始是数据
      const row = records[1];
      patientId = row[0] || 'unknown';
      medications = this.extractMedications(row.slice(1));
    } else if (hasHeader) {
      // 只有表头
      return { patientId: 'unknown', medications: [] };
    } else {
      // 无表头，全部是数据
      const row = records[0];
      patientId = row[0] || 'unknown';
      medications = this.extractMedications(row.slice(1));
    }

    return { patientId, medications };
  }

  /**
   * 判断是否为表头行
   */
  private isHeaderRow(row: string[]): boolean {
    if (row.length === 0) return false;
    const firstCell = row[0].toLowerCase();
    return firstCell === 'patient_id' || firstCell === 'patientid' || firstCell === 'patient';
  }

  /**
   * 从数组中提取药品名称
   */
  private extractMedications(arr: string[]): string[] {
    const meds: string[] = [];
    for (const item of arr) {
      if (item && item.trim()) {
        const trimmed = item.trim();
        // 跳过可能残留的表头
        if (
          trimmed.toLowerCase() !== 'medications' &&
          trimmed.toLowerCase() !== 'medication' &&
          trimmed.toLowerCase() !== 'drugs' &&
          trimmed.toLowerCase() !== 'drug'
        ) {
          meds.push(trimmed);
        }
      }
    }
    return meds;
  }

  /**
   * 从 JSON 加载
   * 格式：{ "patientId": "P001", "medications": ["华法林", "阿司匹林"] }
   * 或：{ "patient_id": "P001", "drugs": [...] }
   */
  private loadJSON(filePath: string): PatientData {
    const content = fs.readFileSync(filePath, 'utf-8');
    return this.parseJSONContent(content);
  }

  /**
   * 解析 JSON 内容
   */
  private parseJSONContent(content: string): PatientData {
    const data = JSON.parse(content);

    let patientId = 'unknown';
    let medications: string[] = [];

    // 支持多种 JSON 格式
    if (typeof data === 'string') {
      // 纯字符串，可能是逗号分隔的药品名
      medications = data
        .split(/[,，;；]/)
        .map((m) => m.trim())
        .filter((m) => m);
    } else {
      patientId = data.patientId || data.patient_id || data.id || 'unknown';

      // medications 字段
      if (data.medications && Array.isArray(data.medications)) {
        medications = data.medications.map(
          (m: string | { name?: string; drug?: string; medication?: string }) =>
            typeof m === 'string' ? m : m.name || m.drug || m.medication || ''
        );
      }
      // drugs 字段
      else if (data.drugs && Array.isArray(data.drugs)) {
        medications = data.drugs.map(
          (m: string | { name?: string; drug?: string; medication?: string }) =>
            typeof m === 'string' ? m : m.name || m.drug || m.medication || ''
        );
      }
      // medication 字段（单个字符串）
      else if (data.medication && typeof data.medication === 'string') {
        medications = data.medication
          .split(/[,，;；]/)
          .map((m: string) => m.trim())
          .filter((m: string) => m);
      }
      // drug 字段（单个字符串）
      else if (data.drug && typeof data.drug === 'string') {
        medications = data.drug
          .split(/[,，;；]/)
          .map((m: string) => m.trim())
          .filter((m: string) => m);
      }
      // 直接是数组
      else if (Array.isArray(data)) {
        medications = data.map(
          (m: string | { name?: string; drug?: string; medication?: string }) =>
            typeof m === 'string' ? m : m.name || m.drug || m.medication || ''
        );
      }
    }

    // 过滤空值
    medications = medications.filter((m) => m && m.trim());

    return { patientId, medications };
  }

  /**
   * 从逗号分隔的字符串加载（CLI 直接传入）
   * 输入： "华法林,阿司匹林" 或 "华法林、阿司匹林" 或 "华法林;阿司匹林"
   */
  loadFromString(medString: string): string[] {
    if (!medString || !medString.trim()) {
      return [];
    }

    // 支持多种分隔符
    const medications = medString
      .split(/[,，;；]/) // 逗号、中文逗号、分号、中文分号
      .map((m) => m.trim())
      .filter((m) => m && m.length > 0);

    return medications;
  }

  /**
   * 验证药品列表是否有效
   */
  validateMedications(medications: string[]): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (medications.length === 0) {
      errors.push('用药列表为空');
    }

    for (const med of medications) {
      if (!med || med.trim().length === 0) {
        errors.push('发现空药品名称');
      }
      if (med.length > 100) {
        errors.push(`药品名称过长: ${med}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * 创建模拟患者数据（用于测试）
   */
  createMockPatient(medications: string[]): PatientData {
    return {
      patientId: `MOCK_${Date.now()}`,
      medications,
    };
  }
}

/**
 * 创建患者用药加载器实例
 */
export function createPatientMedicationLoader(): PatientMedicationLoader {
  return new PatientMedicationLoader();
}
