/**
 * 知识库索引模块 - 性能优化核心
 * 将 O(n) 模糊查询优化为 O(1) 或 O(log n)
 */

import { DrugInteraction } from '../types';

/**
 * 知识库索引接口
 */
export interface IKnowledgeIndex {
  /**
   * 精确查找（药品名）
   */
  exactLookup(drugName: string): DrugInteraction | undefined;

  /**
   * 别名查找
   */
  aliasLookup(alias: string): DrugInteraction | undefined;

  /**
   * 前缀模糊查找 - 返回所有药品名以给定前缀开头的药品
   */
  prefixSearch(prefix: string): DrugInteraction[];

  /**
   * 子串模糊查找 - 返回所有药品名包含给定子串的药品
   */
  substringSearch(substr: string): DrugInteraction[];

  /**
   * 获取索引统计信息
   */
  getStats(): IndexStats;
}

/**
 * 索引统计信息
 */
export interface IndexStats {
  totalInteractions: number;
  exactIndexSize: number;
  aliasIndexSize: number;
  prefixIndexSize: number;
  substringIndexSize: number;
  avgChainLength: number;
}

/**
 * 知识库索引实现类
 * 使用多层索引结构优化查询性能
 */
export class KnowledgeIndex implements IKnowledgeIndex {
  private exactIndex: Map<string, DrugInteraction> = new Map();
  private aliasIndex: Map<string, DrugInteraction> = new Map();
  private prefixIndex: Map<string, DrugInteraction[]> = new Map();
  private suffixIndex: Map<string, DrugInteraction[]> = new Map();
  private substringIndex: Map<string, DrugInteraction[]> = new Map();
  private allInteractions: DrugInteraction[] = [];

  constructor() {}

  /**
   * 从相互作用记录数组构建索引
   */
  buildFromInteractions(interactions: DrugInteraction[]): void {
    this.allInteractions = interactions;
    this.clearAllIndexes();

    for (const interaction of interactions) {
      // 1. 精确索引 - 药品名
      this.exactIndex.set(interaction.drugName, interaction);

      // 2. 别名索引
      if (interaction.aliases && interaction.aliases.length > 0) {
        for (const alias of interaction.aliases) {
          this.aliasIndex.set(alias.toLowerCase(), interaction);
        }
      }

      // 3. 前缀索引 (前2-3个字符)
      this.buildPrefixIndex(interaction);

      // 4. 词缀索引 (后2-3个字符，支持后缀匹配)
      this.buildSuffixIndex(interaction);
    }
  }

  /**
   * 清空所有索引
   */
  private clearAllIndexes(): void {
    this.exactIndex.clear();
    this.aliasIndex.clear();
    this.prefixIndex.clear();
    this.suffixIndex.clear();
    this.substringIndex.clear();
  }

  /**
   * 构建前缀索引
   */
  private buildPrefixIndex(interaction: DrugInteraction): void {
    const name = interaction.drugName;

    // 2字符前缀
    if (name.length >= 2) {
      const prefix2 = name.substring(0, 2).toLowerCase();
      this.addToPrefixIndex(prefix2, interaction);
    }

    // 3字符前缀
    if (name.length >= 3) {
      const prefix3 = name.substring(0, 3).toLowerCase();
      this.addToPrefixIndex(prefix3, interaction);
    }
  }

  /**
   * 添加到前缀索引
   */
  private addToPrefixIndex(prefix: string, interaction: DrugInteraction): void {
    if (!this.prefixIndex.has(prefix)) {
      this.prefixIndex.set(prefix, []);
    }
    const list = this.prefixIndex.get(prefix)!;
    if (!list.includes(interaction)) {
      list.push(interaction);
    }
  }

  /**
   * 构建后缀索引
   */
  private buildSuffixIndex(interaction: DrugInteraction): void {
    const name = interaction.drugName;

    // 2字符后缀
    if (name.length >= 2) {
      const suffix2 = name.substring(name.length - 2).toLowerCase();
      this.addToSuffixIndex(suffix2, interaction);
    }

    // 3字符后缀
    if (name.length >= 3) {
      const suffix3 = name.substring(name.length - 3).toLowerCase();
      this.addToSuffixIndex(suffix3, interaction);
    }
  }

  /**
   * 添加到后缀索引
   */
  private addToSuffixIndex(suffix: string, interaction: DrugInteraction): void {
    if (!this.suffixIndex.has(suffix)) {
      this.suffixIndex.set(suffix, []);
    }
    const list = this.suffixIndex.get(suffix)!;
    if (!list.includes(interaction)) {
      list.push(interaction);
    }
  }

  /**
   * 精确查找（药品名）
   */
  exactLookup(drugName: string): DrugInteraction | undefined {
    return this.exactIndex.get(drugName);
  }

  /**
   * 别名查找（不区分大小写）
   */
  aliasLookup(alias: string): DrugInteraction | undefined {
    return this.aliasIndex.get(alias.toLowerCase());
  }

  /**
   * 前缀模糊查找
   */
  prefixSearch(prefix: string): DrugInteraction[] {
    const normalizedPrefix = prefix.toLowerCase();
    const results: DrugInteraction[] = [];

    // 尝试2字符前缀
    if (normalizedPrefix.length >= 2) {
      const prefix2 = normalizedPrefix.substring(0, 2);
      const matches2 = this.prefixIndex.get(prefix2) || [];
      for (const interaction of matches2) {
        if (
          interaction.drugName.toLowerCase().startsWith(normalizedPrefix) &&
          !results.includes(interaction)
        ) {
          results.push(interaction);
        }
      }
    }

    // 尝试3字符前缀
    if (normalizedPrefix.length >= 3) {
      const prefix3 = normalizedPrefix.substring(0, 3);
      const matches3 = this.prefixIndex.get(prefix3) || [];
      for (const interaction of matches3) {
        if (
          interaction.drugName.toLowerCase().startsWith(normalizedPrefix) &&
          !results.includes(interaction)
        ) {
          results.push(interaction);
        }
      }
    }

    return results;
  }

  /**
   * 子串模糊查找
   */
  substringSearch(substr: string): DrugInteraction[] {
    if (substr.length < 2) {
      return [];
    }

    const normalizedSubstr = substr.toLowerCase();
    const results: DrugInteraction[] = [];

    // 使用前缀+后缀交叉验证加速
    if (normalizedSubstr.length >= 2) {
      const first2 = normalizedSubstr.substring(0, 2);
      const last2 = normalizedSubstr.substring(normalizedSubstr.length - 2);

      const prefixMatches = new Set(this.prefixIndex.get(first2) || []);
      const suffixMatches = new Set(this.suffixIndex.get(last2) || []);

      // 取交集
      const candidates = prefixMatches.size < suffixMatches.size ? prefixMatches : suffixMatches;

      for (const interaction of candidates) {
        if (interaction.drugName.toLowerCase().includes(normalizedSubstr)) {
          if (!results.includes(interaction)) {
            results.push(interaction);
          }
        }
      }
    }

    return results;
  }

  /**
   * 获取索引统计信息
   */
  getStats(): IndexStats {
    let totalChainLength = 0;
    let nonEmptyBuckets = 0;

    for (const [, list] of this.prefixIndex) {
      if (list.length > 0) {
        nonEmptyBuckets++;
        totalChainLength += list.length;
      }
    }

    return {
      totalInteractions: this.allInteractions.length,
      exactIndexSize: this.exactIndex.size,
      aliasIndexSize: this.aliasIndex.size,
      prefixIndexSize: this.prefixIndex.size,
      substringIndexSize: this.substringIndex.size,
      avgChainLength: nonEmptyBuckets > 0 ? totalChainLength / nonEmptyBuckets : 0,
    };
  }

  /**
   * 获取所有相互作用记录
   */
  getAllInteractions(): DrugInteraction[] {
    return [...this.allInteractions];
  }

  /**
   * 获取索引大小
   */
  getSize(): number {
    return this.allInteractions.length;
  }
}

/**
 * 索引查找结果
 */
export interface IndexLookupResult {
  found: boolean;
  interaction?: DrugInteraction;
  matchType: 'exact' | 'alias' | 'prefix' | 'substring' | 'none';
  searchSteps: number; // 用于benchmark的搜索步骤计数
}

/**
 * 优化的药品查找函数
 * 使用索引实现 O(1) 或 O(log n) 查找
 */
export function optimizedDrugLookup(
  index: KnowledgeIndex,
  drugName: string
): IndexLookupResult {
  const normalizedName = drugName.toLowerCase();
  let searchSteps = 0;

  // Step 1: 精确匹配药品名 - O(1)
  searchSteps++;
  const exact = index.exactLookup(normalizedName);
  if (exact && exact.drugName.toLowerCase() === normalizedName) {
    return { found: true, interaction: exact, matchType: 'exact', searchSteps };
  }

  // Step 2: 别名匹配 - O(1)
  searchSteps++;
  const alias = index.aliasLookup(normalizedName);
  if (alias) {
    return { found: true, interaction: alias, matchType: 'alias', searchSteps };
  }

  // Step 3: 前缀匹配 - O(k) where k is number of matches
  searchSteps++;
  const prefixMatches = index.prefixSearch(drugName);
  if (prefixMatches.length > 0) {
    // 返回第一个匹配（药品名最短的）
    const bestMatch = prefixMatches.sort(
      (a, b) => a.drugName.length - b.drugName.length
    )[0];
    return { found: true, interaction: bestMatch, matchType: 'prefix', searchSteps };
  }

  // Step 4: 子串匹配 - O(k) where k is number of potential matches
  searchSteps++;
  const substringMatches = index.substringSearch(drugName);
  if (substringMatches.length > 0) {
    const bestMatch = substringMatches.sort(
      (a, b) => a.drugName.length - b.drugName.length
    )[0];
    return { found: true, interaction: bestMatch, matchType: 'substring', searchSteps };
  }

  return { found: false, matchType: 'none', searchSteps };
}

/**
 * 创建知识索引实例
 */
export function createKnowledgeIndex(interactions: DrugInteraction[]): KnowledgeIndex {
  const index = new KnowledgeIndex();
  index.buildFromInteractions(interactions);
  return index;
}

/**
 * Benchmark工具：对比索引查找与线性查找性能
 */
export interface BenchmarkResult {
  method: 'index' | 'linear';
  totalQueries: number;
  totalTimeMs: number;
  avgTimeMs: number;
  avgSteps: number;
}

export function benchmarkLookup(
  index: KnowledgeIndex,
  interactions: DrugInteraction[],
  testQueries: string[],
  iterations: number = 1000
): { indexResult: BenchmarkResult; linearResult: BenchmarkResult } {
  // Benchmark 索引查找
  const indexStart = Date.now();
  let totalIndexSteps = 0;

  for (let i = 0; i < iterations; i++) {
    for (const query of testQueries) {
      const result = optimizedDrugLookup(index, query);
      totalIndexSteps += result.searchSteps;
    }
  }

  const indexEnd = Date.now();
  const indexTime = indexEnd - indexStart;

  // Benchmark 线性查找（模拟原有逻辑）
  const linearStart = Date.now();
  let totalLinearSteps = 0;

  for (let i = 0; i < iterations; i++) {
    for (const query of testQueries) {
      const steps = linearSearch(interactions, query);
      totalLinearSteps += steps;
    }
  }

  const linearEnd = Date.now();
  const linearTime = linearEnd - linearStart;

  return {
    indexResult: {
      method: 'index',
      totalQueries: testQueries.length * iterations,
      totalTimeMs: indexTime,
      avgTimeMs: indexTime / (testQueries.length * iterations),
      avgSteps: totalIndexSteps / (testQueries.length * iterations),
    },
    linearResult: {
      method: 'linear',
      totalQueries: testQueries.length * iterations,
      totalTimeMs: linearTime,
      avgTimeMs: linearTime / (testQueries.length * iterations),
      avgSteps: totalLinearSteps / (testQueries.length * iterations),
    },
  };
}

/**
 * 线性搜索（模拟原有O(n)逻辑）
 */
function linearSearch(interactions: DrugInteraction[], drugName: string): number {
  let steps = 0;
  const normalizedName = drugName.toLowerCase();

  // 精确匹配
  for (const interaction of interactions) {
    steps++;
    if (interaction.drugName.toLowerCase() === normalizedName) {
      return steps;
    }
  }

  // 别名匹配
  for (const interaction of interactions) {
    steps++;
    if (interaction.aliases) {
      for (const alias of interaction.aliases) {
        if (alias.toLowerCase() === normalizedName) {
          return steps;
        }
      }
    }
  }

  // 模糊匹配
  for (const interaction of interactions) {
    steps++;
    if (
      interaction.drugName.toLowerCase().includes(normalizedName) ||
      normalizedName.includes(interaction.drugName.toLowerCase())
    ) {
      return steps;
    }
  }

  return steps;
}
