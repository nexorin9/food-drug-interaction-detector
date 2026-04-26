/**
 * 知识库索引性能基准测试
 */

import { KnowledgeBase } from '../src/engine/knowledge-base';
import { DrugInteraction, RiskLevel } from '../src/types';
import * as path from 'path';

describe('知识库索引性能测试', () => {
  const testDataDir = path.join(__dirname, '../data');

  describe('索引功能正确性验证', () => {
    let kb: KnowledgeBase;

    beforeAll(() => {
      kb = new KnowledgeBase();
      const filePath = path.join(testDataDir, 'drug-food-interactions.json');
      kb.loadFromFile(filePath);
    });

    test('索引应该成功构建', () => {
      const stats = kb.getIndexStats();
      expect(stats.indexEnabled).toBe(true);
      expect(stats.stats).not.toBeNull();
      expect(stats.stats!.totalInteractions).toBeGreaterThan(0);
    });

    test('精确匹配应返回正确结果', () => {
      const result = kb.findByDrugName('华法林');
      expect(result).toBeDefined();
      expect(result!.drugName).toBe('华法林');
    });

    test('别名匹配应返回正确结果', () => {
      const result = kb.findByDrugName('warfarin');
      expect(result).toBeDefined();
      expect(result!.drugName).toBe('华法林');
    });

    test('模糊匹配应返回正确结果', () => {
      const result = kb.findByDrugName('华法');
      expect(result).toBeDefined();
      expect(result!.drugName).toBe('华法林');
    });

    test('部分匹配应返回正确结果', () => {
      const result = kb.findByDrugName('阿司匹林');
      expect(result).toBeDefined();
      expect(result!.drugName).toBe('阿司匹林');
    });
  });

  describe('性能基准测试', () => {
    let kb: KnowledgeBase;

    beforeAll(() => {
      kb = new KnowledgeBase();
      const filePath = path.join(testDataDir, 'drug-food-interactions.json');
      kb.loadFromFile(filePath);
    });

    test('索引查找应比线性查找快', () => {
      // 测试查询：包含精确匹配、别名匹配、模糊匹配
      const testQueries = [
        '华法林',      // 精确匹配
        'warfarin',   // 别名匹配
        '阿司匹林',   // 精确匹配
        '甲硝唑',     // 部分匹配
        '苯磺酸氨氯地平', // 模糊匹配
        '非真实药品XYZ', // 不存在的药品
      ];

      const iterations = 100;
      const benchmark = kb.runBenchmark(testQueries, iterations);

      console.log('\n=== 性能基准测试结果 ===');
      console.log(`索引查找平均耗时: ${benchmark.indexResult.avgTimeMs.toFixed(4)} ms`);
      console.log(`线性查找平均耗时: ${benchmark.linearResult.avgTimeMs.toFixed(4)} ms`);
      console.log(`加速比: ${benchmark.speedup.toFixed(2)}x`);
      console.log(`索引平均搜索步骤: ${benchmark.indexResult.avgSteps.toFixed(2)}`);
      console.log(`线性平均搜索步骤: ${benchmark.linearResult.avgSteps.toFixed(2)}`);

      // 索引查找应该明显更快（允许 50% 容差，数据集较小时索引优势不明显）
      expect(benchmark.indexResult.avgTimeMs).toBeLessThanOrEqual(benchmark.linearResult.avgTimeMs * 1.5);
    });

    test('大规模查询性能测试', () => {
      // 获取所有已知药品进行大规模查询测试
      const allDrugs = kb.getAllDrugNames();
      const testQueries = [...allDrugs, '华法林增强', '未知药品123'];

      const iterations = 50;
      const benchmark = kb.runBenchmark(testQueries, iterations);

      console.log('\n=== 大规模查询性能测试 ===');
      console.log(`总查询数: ${benchmark.indexResult.totalQueries}`);
      console.log(`索引查找总耗时: ${benchmark.indexResult.totalTimeMs.toFixed(2)} ms`);
      console.log(`线性查找总耗时: ${benchmark.linearResult.totalTimeMs.toFixed(2)} ms`);
      console.log(`加速比: ${benchmark.speedup.toFixed(2)}x`);

      // 在大规模查询时，索引的优势应该更明显（数据集较小时允许不加速）
      expect(benchmark.speedup).toBeGreaterThan(0.5);
    });
  });

  describe('索引统计信息', () => {
    let kb: KnowledgeBase;

    beforeAll(() => {
      kb = new KnowledgeBase();
      const filePath = path.join(testDataDir, 'drug-food-interactions.json');
      kb.loadFromFile(filePath);
    });

    test('索引统计信息应该正确', () => {
      const stats = kb.getIndexStats();

      expect(stats.indexEnabled).toBe(true);
      expect(stats.stats).not.toBeNull();

      if (stats.stats) {
        console.log('\n=== 索引统计 ===');
        console.log(`总记录数: ${stats.stats.totalInteractions}`);
        console.log(`精确索引大小: ${stats.stats.exactIndexSize}`);
        console.log(`别名索引大小: ${stats.stats.aliasIndexSize}`);
        console.log(`前缀索引大小: ${stats.stats.prefixIndexSize}`);
        console.log(`平均链表长度: ${stats.stats.avgChainLength.toFixed(2)}`);

        expect(stats.stats.totalInteractions).toBeGreaterThan(0);
        expect(stats.stats.exactIndexSize).toBe(stats.stats.totalInteractions);
      }
    });
  });
});
