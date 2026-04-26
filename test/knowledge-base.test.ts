/**
 * 单元测试：知识库加载与数据模型
 */

import { KnowledgeBase } from '../src/engine/knowledge-base';
import { InteractionKnowledgeBase, DrugInteraction, RiskLevel } from '../src/types';

/**
 * 深拷贝工具函数（避免测试间状态污染）
 */
function cloneKnowledgeBase(data: InteractionKnowledgeBase): InteractionKnowledgeBase {
  return JSON.parse(JSON.stringify(data));
}

/**
 * 创建测试用有效知识库数据（每次调用返回新副本）
 */
function createValidKnowledgeBase(): InteractionKnowledgeBase {
  return {
    interactions: [
      {
        id: 'INT001',
        drugName: '华法林',
        aliases: ['warfarin', '可密定'],
        foodCategory: '高维生素K食物',
        foodExamples: ['菠菜', '猪肝', '绿茶'],
        nutrient: '维生素K',
        riskLevel: RiskLevel.HIGH,
        description: '华法林为维生素K拮抗剂',
        suggestion: '保持稳定的维生素K摄入',
        mechanism: '维生素K是凝血因子的前体物质'
      },
      {
        id: 'INT002',
        drugName: '阿司匹林',
        foodCategory: '酒精',
        foodExamples: ['白酒', '啤酒'],
        riskLevel: RiskLevel.MEDIUM,
        description: '酒精增加阿司匹林对胃黏膜的刺激',
        suggestion: '服药期间避免饮酒'
      }
    ]
  };
}

describe('KnowledgeBase 知识库加载与数据模型', () => {

  describe('知识库 JSON 加载正确性', () => {
    test('loadFromObject 应正确加载知识库数据', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      expect(kb.getSize()).toBe(2);
      expect(kb.getAllDrugNames()).toContain('华法林');
      expect(kb.getAllDrugNames()).toContain('阿司匹林');
    });

    test('loadFromObject 应正确构建药品名索引', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      const interaction = kb.findByDrugName('华法林');
      expect(interaction).toBeDefined();
      expect(interaction?.id).toBe('INT001');
      expect(interaction?.foodCategory).toBe('高维生素K食物');
    });

    test('loadFromObject 应支持别名索引查找', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      // 通过别名查找（不区分大小写）
      const interaction = kb.findByDrugName('warfarin');
      expect(interaction).toBeDefined();
      expect(interaction?.drugName).toBe('华法林');

      // 大小写测试
      const interactionUpper = kb.findByDrugName('WARFARIN');
      expect(interactionUpper?.drugName).toBe('华法林');
    });

    test('getAllInteractions 应返回所有相互作用记录', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      const allInteractions = kb.getAllInteractions();
      expect(allInteractions).toHaveLength(2);
      expect(allInteractions[0].drugName).toBe('华法林');
      expect(allInteractions[1].drugName).toBe('阿司匹林');
    });
  });

  describe('Schema 校验：缺失字段时应报错', () => {
    test('缺少 interactions 数组应抛出错误', () => {
      const kb = new KnowledgeBase();
      const invalidData = { interactions: 'not-an-array' } as unknown as InteractionKnowledgeBase;

      expect(() => kb.loadFromObject(invalidData)).toThrow('知识库必须包含 interactions 数组');
    });

    test('缺少必填字段 id 应抛出错误', () => {
      const kb = new KnowledgeBase();
      const invalidData: InteractionKnowledgeBase = {
        interactions: [
          {
            // id: 'INT001', // 缺少 id
            drugName: '华法林',
            foodCategory: '高维生素K食物',
            riskLevel: RiskLevel.HIGH,
            description: '华法林为维生素K拮抗剂',
            suggestion: '保持稳定的维生素K摄入'
          } as DrugInteraction
        ]
      };

      expect(() => kb.loadFromObject(invalidData)).toThrow('相互作用记录缺少必填字段: id');
    });

    test('缺少必填字段 drugName 应抛出错误', () => {
      const kb = new KnowledgeBase();
      const invalidData: InteractionKnowledgeBase = {
        interactions: [
          {
            id: 'INT001',
            // drugName: '华法林', // 缺少 drugName
            foodCategory: '高维生素K食物',
            riskLevel: RiskLevel.HIGH,
            description: '华法林为维生素K拮抗剂',
            suggestion: '保持稳定的维生素K摄入'
          } as DrugInteraction
        ]
      };

      expect(() => kb.loadFromObject(invalidData)).toThrow('相互作用记录缺少必填字段: drugName');
    });

    test('缺少必填字段 foodCategory 应抛出错误', () => {
      const kb = new KnowledgeBase();
      const invalidData: InteractionKnowledgeBase = {
        interactions: [
          {
            id: 'INT001',
            drugName: '华法林',
            // foodCategory: '高维生素K食物', // 缺少 foodCategory
            riskLevel: RiskLevel.HIGH,
            description: '华法林为维生素K拮抗剂',
            suggestion: '保持稳定的维生素K摄入'
          } as DrugInteraction
        ]
      };

      expect(() => kb.loadFromObject(invalidData)).toThrow('相互作用记录缺少必填字段: foodCategory');
    });

    test('缺少必填字段 riskLevel 应抛出错误', () => {
      const kb = new KnowledgeBase();
      const invalidData: InteractionKnowledgeBase = {
        interactions: [
          {
            id: 'INT001',
            drugName: '华法林',
            foodCategory: '高维生素K食物',
            // riskLevel: RiskLevel.HIGH, // 缺少 riskLevel
            description: '华法林为维生素K拮抗剂',
            suggestion: '保持稳定的维生素K摄入'
          } as DrugInteraction
        ]
      };

      expect(() => kb.loadFromObject(invalidData)).toThrow('相互作用记录缺少必填字段: riskLevel');
    });

    test('缺少必填字段 description 应抛出错误', () => {
      const kb = new KnowledgeBase();
      const invalidData: InteractionKnowledgeBase = {
        interactions: [
          {
            id: 'INT001',
            drugName: '华法林',
            foodCategory: '高维生素K食物',
            riskLevel: RiskLevel.HIGH,
            suggestion: '保持稳定的维生素K摄入'
            // description: '华法林为维生素K拮抗剂' // 缺少 description
          } as DrugInteraction
        ]
      };

      expect(() => kb.loadFromObject(invalidData)).toThrow('相互作用记录缺少必填字段: description');
    });

    test('无效的风险等级应抛出错误', () => {
      const kb = new KnowledgeBase();
      const invalidData: InteractionKnowledgeBase = {
        interactions: [
          {
            id: 'INT001',
            drugName: '华法林',
            foodCategory: '高维生素K食物',
            riskLevel: 'invalid-risk' as RiskLevel,
            description: '华法林为维生素K拮抗剂',
            suggestion: '保持稳定维生素K摄入'
          }
        ]
      };

      expect(() => kb.loadFromObject(invalidData)).toThrow('无效的风险等级: invalid-risk');
    });
  });

  describe('双知识库合并逻辑', () => {
    test('加载中药知识库后 getTotalSize 应包含中药记录', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      // 初始大小
      expect(kb.getSize()).toBe(2);
      expect(kb.getTotalSize()).toBe(2);

      // 添加中药相互作用记录（通过 addInteraction）
      kb.addInteraction({
        id: 'HERB001',
        drugName: '人参',
        foodCategory: '萝卜',
        riskLevel: RiskLevel.LOW,
        description: '人参忌萝卜',
        suggestion: '服用人参时避免食用萝卜'
      });

      expect(kb.getSize()).toBe(3);
      expect(kb.getTotalSize()).toBe(3);
    });

    test('getChineseHerbInteractions 应返回中药知识库直接加载的记录', () => {
      // 此测试验证 addInteraction 不会添加到 chineseHerbInteractions
      // （addInteraction 只添加到主 interactions 列表）
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      kb.addInteraction({
        id: 'HERB001',
        drugName: '人参',
        foodCategory: '萝卜',
        riskLevel: RiskLevel.LOW,
        description: '人参忌萝卜',
        suggestion: '服用人参时避免食用萝卜'
      });

      // addInteraction 只添加到主列表，不添加到 chineseHerbInteractions
      const herbInteractions = kb.getChineseHerbInteractions();
      expect(herbInteractions).toHaveLength(0);
    });

    test('addInteraction 应将新记录加入主索引', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      kb.addInteraction({
        id: 'HERB001',
        drugName: '人参',
        foodCategory: '萝卜',
        riskLevel: RiskLevel.LOW,
        description: '人参忌萝卜',
        suggestion: '服用人参时避免食用萝卜'
      });

      // 通过药品名查找
      const found = kb.findByDrugName('人参');
      expect(found).toBeDefined();
      expect(found?.id).toBe('HERB001');
    });
  });

  describe('风险等级筛选', () => {
    test('filterByRiskLevel 应正确筛选高风险记录', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      const highRisk = kb.filterByRiskLevel(RiskLevel.HIGH);
      expect(highRisk).toHaveLength(1);
      expect(highRisk[0].drugName).toBe('华法林');
    });

    test('filterByRiskLevel 应正确筛选中等风险记录', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      const mediumRisk = kb.filterByRiskLevel(RiskLevel.MEDIUM);
      expect(mediumRisk).toHaveLength(1);
      expect(mediumRisk[0].drugName).toBe('阿司匹林');
    });

    test('filterByRiskLevel 应正确筛选低风险记录', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      const lowRisk = kb.filterByRiskLevel(RiskLevel.LOW);
      expect(lowRisk).toHaveLength(0);
    });
  });

  describe('模糊匹配', () => {
    test('findByDrugName 应支持部分匹配', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      // 部分匹配
      const found = kb.findByDrugName('华法');
      expect(found).toBeDefined();
      expect(found?.drugName).toBe('华法林');
    });

    test('findByDrugName 应在找不到精确或别名匹配时使用模糊匹配', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      // 找不到精确匹配，但包含关系匹配
      const found = kb.findByDrugName('阿司');
      expect(found).toBeDefined();
      expect(found?.drugName).toBe('阿司匹林');
    });

    test('findByDrugName 对不存在的药品应返回 undefined', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      const found = kb.findByDrugName('不存在的药品XYZ');
      expect(found).toBeUndefined();
    });
  });

  describe('知识库持久化', () => {
    test('saveToFile 和重新加载后数据应一致', () => {
      const kb1 = new KnowledgeBase();
      kb1.loadFromObject(createValidKnowledgeBase());

      const tmpFile = '/tmp/test-kb.json';
      kb1.saveToFile(tmpFile);

      const kb2 = new KnowledgeBase();
      kb2.loadFromFile(tmpFile);

      expect(kb2.getSize()).toBe(kb1.getSize());
      expect(kb2.getAllDrugNames()).toEqual(kb1.getAllDrugNames());
    });
  });
});
