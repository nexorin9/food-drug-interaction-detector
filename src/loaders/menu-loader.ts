/**
 * 菜单数据加载器
 * 支持 CSV/Excel/JSON/纯文本 多种格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse/sync';
import * as XLSX from 'xlsx';
import { MenuData } from '../types';

/**
 * 菜单加载器类
 */
export class MenuLoader {
  /**
   * 从文件加载菜单数据
   * 根据文件扩展名自动识别格式
   */
  loadFromFile(filePath: string): MenuData {
    if (!fs.existsSync(filePath)) {
      throw new Error(`菜单文件不存在: ${filePath}`);
    }

    const ext = path.extname(filePath).toLowerCase();
    let data: MenuData;

    switch (ext) {
      case '.csv':
        data = this.loadCSV(filePath);
        break;
      case '.xlsx':
      case '.xls':
        data = this.loadExcel(filePath);
        break;
      case '.json':
        data = this.loadJSON(filePath);
        break;
      case '.txt':
      case '.text':
        data = this.loadText(filePath);
        break;
      default:
        throw new Error(`不支持的菜单文件格式: ${ext}`);
    }

    data.source = filePath;
    data.timestamp = new Date().toISOString();
    return data;
  }

  /**
   * 从 CSV 加载
   * 格式：菜品名称,食材1,食材2,...
   * 或：菜品名称
   */
  private loadCSV(filePath: string): MenuData {
    const content = fs.readFileSync(filePath, 'utf-8');
    const records = parse(content, {
      skip_empty_lines: true,
      trim: true,
    });

    const dishes: string[] = [];

    for (const record of records) {
      if (record.length === 0) continue;
      // 第一列为菜品名称
      const dishName = record[0];
      if (dishName && dishName.trim()) {
        dishes.push(dishName.trim());
      }
    }

    return { dishes };
  }

  /**
   * 从 Excel 加载
   * 第一列为菜品名称
   */
  private loadExcel(filePath: string): MenuData {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as string[][];

    const dishes: string[] = [];

    for (const row of data) {
      if (row && row.length > 0 && row[0]) {
        const dishName = row[0].toString().trim();
        if (dishName) {
          dishes.push(dishName);
        }
      }
    }

    return { dishes };
  }

  /**
   * 从 JSON 加载
   * 格式：{ "dishes": ["菜品1", "菜品2", ...] }
   * 或：{ "menu": [...], "items": [...] }
   */
  private loadJSON(filePath: string): MenuData {
    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content);

    let dishes: string[] = [];

    // 支持多种 JSON 格式
    if (Array.isArray(data)) {
      dishes = data.map((item) =>
        typeof item === 'string' ? item : item.name || item.dish || item.dishName || ''
      );
    } else if (data.dishes && Array.isArray(data.dishes)) {
      dishes = data.dishes;
    } else if (data.menu && Array.isArray(data.menu)) {
      dishes = data.menu;
    } else if (data.items && Array.isArray(data.items)) {
      dishes = data.items;
    } else if (data.foods && Array.isArray(data.foods)) {
      dishes = data.foods;
    }

    // 过滤空值
    dishes = dishes.filter((d) => d && d.trim());

    return { dishes };
  }

  /**
   * 从纯文本加载
   * 每行一个菜品名称
   */
  private loadText(filePath: string): MenuData {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');

    const dishes: string[] = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        // 忽略注释行
        dishes.push(trimmed);
      }
    }

    return { dishes };
  }

  /**
   * 从字符串加载（用于 CLI 直接传入）
   */
  loadFromString(content: string, format: 'csv' | 'json' | 'text'): MenuData {
    switch (format) {
      case 'csv':
        return this.parseCSVString(content);
      case 'json':
        return this.parseJSONString(content);
      case 'text':
      default:
        return this.parseTextString(content);
    }
  }

  private parseCSVString(content: string): MenuData {
    const records = parse(content, { skip_empty_lines: true, trim: true });
    const dishes: string[] = [];
    for (const record of records) {
      if (record.length > 0 && record[0]) {
        dishes.push(record[0].trim());
      }
    }
    return { dishes };
  }

  private parseJSONString(content: string): MenuData {
    return this.loadJSONFromString(content);
  }

  private parseTextString(content: string): MenuData {
    const lines = content.split('\n');
    const dishes: string[] = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed) {
        dishes.push(trimmed);
      }
    }
    return { dishes };
  }

  private loadJSONFromString(content: string): MenuData {
    const data = JSON.parse(content);
    let dishes: string[] = [];

    if (Array.isArray(data)) {
      dishes = data.map((item) =>
        typeof item === 'string' ? item : item.name || item.dish || item.dishName || ''
      );
    } else if (data.dishes) {
      dishes = Array.isArray(data.dishes) ? data.dishes : [];
    } else if (data.menu) {
      dishes = Array.isArray(data.menu) ? data.menu : [];
    } else if (data.items) {
      dishes = Array.isArray(data.items) ? data.items : [];
    } else if (data.foods) {
      dishes = Array.isArray(data.foods) ? data.foods : [];
    }

    dishes = dishes.filter((d) => d && d.trim());
    return { dishes };
  }

  /**
   * 识别文件格式
   */
  detectFormat(filePath: string): 'csv' | 'excel' | 'json' | 'text' {
    const ext = path.extname(filePath).toLowerCase();
    switch (ext) {
      case '.csv':
        return 'csv';
      case '.xlsx':
      case '.xls':
        return 'excel';
      case '.json':
        return 'json';
      default:
        return 'text';
    }
  }
}

/**
 * 创建菜单加载器实例
 */
export function createMenuLoader(): MenuLoader {
  return new MenuLoader();
}
