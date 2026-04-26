/**
 * 知识库加载与验证模块
 */

import * as fs from 'fs';
import * as path from 'path';
import { DrugInteraction, InteractionKnowledgeBase, RiskLevel } from '../types';
import {
  KnowledgeIndex,
  createKnowledgeIndex,
  optimizedDrugLookup,
  BenchmarkResult,
} from './knowledge-index';

/**
 * 知识库类 - 负责加载和管理药品-食物相互作用知识库
 */
export class KnowledgeBase {
  private interactions: DrugInteraction[] = [];
  private drugNameIndex: Map<string, DrugInteraction> = new Map();
  private aliasIndex: Map<string, DrugInteraction> = new Map();
  private chineseHerbInteractions: DrugInteraction[] = [];
  private knowledgeIndex: KnowledgeIndex | null = null;
  private indexEnabled: boolean = true;

  constructor() {}

  /**
   * 加载知识库JSON文件
   */
  loadFromFile(filePath: string): void {
    if (!fs.existsSync(filePath)) {
      throw new Error(`知识库文件不存在: ${filePath}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content) as InteractionKnowledgeBase;

    this.validateSchema(data);
    this.buildIndexes(data.interactions);
  }

  /**
   * 从对象加载知识库（用于测试）
   */
  loadFromObject(data: InteractionKnowledgeBase): void {
    this.validateSchema(data);
    this.buildIndexes(data.interactions);
  }

  /**
   * 验证知识库Schema
   */
  private validateSchema(data: InteractionKnowledgeBase): void {
    if (!data.interactions || !Array.isArray(data.interactions)) {
      throw new Error('知识库必须包含 interactions 数组');
    }

    for (const interaction of data.interactions) {
      this.validateInteraction(interaction);
    }
  }

  /**
   * 验证单条相互作用记录
   */
  private validateInteraction(interaction: DrugInteraction): void {
    const required = ['id', 'drugName', 'foodCategory', 'riskLevel', 'description'];
    for (const field of required) {
      if (!(field in interaction)) {
        throw new Error(`相互作用记录缺少必填字段: ${field}`);
      }
    }

    if (!Object.values(RiskLevel).includes(interaction.riskLevel)) {
      throw new Error(`无效的风险等级: ${interaction.riskLevel}`);
    }
  }

  /**
   * 构建索引以加速查询
   */
  private buildIndexes(interactions: DrugInteraction[]): void {
    this.interactions = interactions;
    this.drugNameIndex.clear();
    this.aliasIndex.clear();

    for (const interaction of interactions) {
      // 按药品名建立索引
      this.drugNameIndex.set(interaction.drugName, interaction);

      // 按别名建立索引
      if (interaction.aliases && interaction.aliases.length > 0) {
        for (const alias of interaction.aliases) {
          this.aliasIndex.set(alias.toLowerCase(), interaction);
        }
      }
    }

    // 构建高性能知识索引（用于模糊查询优化）
    if (this.indexEnabled) {
      this.knowledgeIndex = createKnowledgeIndex(interactions);
    }
  }

  /**
   * 根据药品名查找相互作用记录
   * 使用优化的索引查找，将 O(n) 模糊查询优化为 O(1) 或 O(log n)
   */
  findByDrugName(drugName: string): DrugInteraction | undefined {
    // 首先精确匹配
    let interaction = this.drugNameIndex.get(drugName);
    if (interaction) return interaction;

    // 尝试别名匹配（不区分大小写）
    interaction = this.aliasIndex.get(drugName.toLowerCase());
    if (interaction) return interaction;

    // 使用优化的索引进行模糊查找
    if (this.knowledgeIndex) {
      const result = optimizedDrugLookup(this.knowledgeIndex, drugName);
      return result.interaction;
    }

    // 降级：使用原有线性模糊匹配
    for (const [, value] of this.drugNameIndex) {
      if (value.drugName.includes(drugName) || drugName.includes(value.drugName)) {
        return value;
      }
    }

    return undefined;
  }

  /**
   * 获取所有药品名列表
   */
  getAllDrugNames(): string[] {
    return Array.from(this.drugNameIndex.keys());
  }

  /**
   * 获取所有相互作用记录
   */
  getAllInteractions(): DrugInteraction[] {
    return [...this.interactions];
  }

  /**
   * 获取知识库中的记录数量
   */
  getSize(): number {
    return this.interactions.length;
  }

  /**
   * 根据风险等级筛选
   */
  filterByRiskLevel(riskLevel: RiskLevel): DrugInteraction[] {
    return this.interactions.filter((i) => i.riskLevel === riskLevel);
  }

  /**
   * 添加新的相互作用记录
   */
  addInteraction(interaction: DrugInteraction): void {
    this.validateInteraction(interaction);
    this.interactions.push(interaction);
    this.drugNameIndex.set(interaction.drugName, interaction);
    if (interaction.aliases) {
      for (const alias of interaction.aliases) {
        this.aliasIndex.set(alias.toLowerCase(), interaction);
      }
    }
    // 重建知识索引以包含新记录
    if (this.indexEnabled) {
      this.knowledgeIndex = createKnowledgeIndex(this.interactions);
    }
  }

  /**
   * 将知识库保存到文件
   */
  saveToFile(filePath: string): void {
    const data: InteractionKnowledgeBase = {
      interactions: this.interactions,
    };
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  /**
   * 加载中药-食物禁忌知识库
   */
  loadChineseHerbInteractions(filePath: string): void {
    if (!fs.existsSync(filePath)) {
      throw new Error(`中药知识库文件不存在: ${filePath}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content) as InteractionKnowledgeBase;

    if (!data.interactions || !Array.isArray(data.interactions)) {
      throw new Error('中药知识库必须包含 interactions 数组');
    }

    for (const interaction of data.interactions) {
      this.validateInteraction(interaction);
      this.chineseHerbInteractions.push(interaction);
    }
  }

  /**
   * 加载并合并中药知识库
   */
  loadAndMergeChineseHerb(filePath: string): void {
    this.loadChineseHerbInteractions(filePath);
    // 将中药相互作用也加入主索引
    for (const interaction of this.chineseHerbInteractions) {
      this.drugNameIndex.set(interaction.drugName, interaction);
      if (interaction.aliases && interaction.aliases.length > 0) {
        for (const alias of interaction.aliases) {
          this.aliasIndex.set(alias.toLowerCase(), interaction);
        }
      }
    }
    // 重建知识索引以包含中药记录
    if (this.indexEnabled) {
      this.knowledgeIndex = createKnowledgeIndex(this.interactions);
    }
  }

  /**
   * 获取中药相互作用记录
   */
  getChineseHerbInteractions(): DrugInteraction[] {
    return [...this.chineseHerbInteractions];
  }

  /**
   * 获取总记录数（含中药）
   */
  getTotalSize(): number {
    return this.interactions.length + this.chineseHerbInteractions.length;
  }

  /**
   * 获取索引统计信息
   */
  getIndexStats(): { indexEnabled: boolean; stats: ReturnType<KnowledgeIndex['getStats']> | null } {
    return {
      indexEnabled: this.indexEnabled,
      stats: this.knowledgeIndex?.getStats() || null,
    };
  }

  /**
   * 运行性能基准测试
   */
  runBenchmark(testQueries: string[], iterations: number = 1000): {
    indexResult: BenchmarkResult;
    linearResult: BenchmarkResult;
    speedup: number;
  } {
    if (!this.knowledgeIndex) {
      throw new Error('索引未初始化，请先加载知识库');
    }

    const { benchmarkLookup } = require('./knowledge-index');
    const results = benchmarkLookup(this.knowledgeIndex, this.interactions, testQueries, iterations);

    return {
      ...results,
      speedup: results.linearResult.avgTimeMs / results.indexResult.avgTimeMs,
    };
  }
}

/**
 * 创建默认知识库实例
 */
export function createKnowledgeBase(dataDir?: string): KnowledgeBase {
  const kb = new KnowledgeBase();
  if (dataDir) {
    const filePath = path.join(dataDir, 'drug-food-interactions.json');
    kb.loadFromFile(filePath);

    // 同时尝试加载中药知识库
    const chineseHerbPath = path.join(dataDir, 'chinese-herb-interactions.json');
    if (fs.existsSync(chineseHerbPath)) {
      kb.loadAndMergeChineseHerb(chineseHerbPath);
    }
  }
  return kb;
}
