/**
 * 单元测试：数据验证与错误处理
 */

import {
  MedicationValidator,
  MenuValidator,
  RiskLevelValidator,
  InteractionValidator,
  createErrorResponse,
  ErrorCode,
  createMedicationValidator,
  createMenuValidator,
} from '../src/utils/validator';
import { KnowledgeBase } from '../src/engine/knowledge-base';
import { InteractionKnowledgeBase, RiskLevel, DrugInteraction, MenuData } from '../src/types';

/**
 * 创建测试用有效知识库数据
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
      },
      {
        id: 'INT003',
        drugName: '多西环素',
        foodCategory: '钙离子',
        foodExamples: ['牛奶', '奶酪'],
        nutrient: '钙离子',
        riskLevel: RiskLevel.MEDIUM,
        description: '钙离子与四环素类形成不吸收络合物',
        suggestion: '避免与含钙食品同服'
      }
    ]
  };
}

describe('MedicationValidator 药品验证器', () => {

  describe('validate 药品列表验证', () => {
    test('应正确验证有效的药品列表', () => {
      const validator = new MedicationValidator();
      const result = validator.validate(['华法林', '阿司匹林']);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.validMedications).toEqual(['华法林', '阿司匹林']);
      expect(result.invalidMedications).toHaveLength(0);
    });

    test('应拒绝空药品列表', () => {
      const validator = new MedicationValidator();
      const result = validator.validate([]);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('用药列表为空');
    });

    test('应拒绝空药品名称', () => {
      const validator = new MedicationValidator();
      const result = validator.validate(['华法林', '', '  ']);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('发现空药品名称');
    });

    test('应拒绝过长的药品名称', () => {
      const validator = new MedicationValidator();
      const longName = 'a'.repeat(101);
      const result = validator.validate([longName]);

      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('药品名称过长');
    });

    test('知识库白名单验证时应拒绝不存在的药品', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      const validator = createMedicationValidator(kb);
      const result = validator.validate(['华法林', '不存在的药品'], true);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('药品 "不存在的药品" 不在知识库中');
      expect(result.validMedications).toEqual(['华法林']);
      expect(result.invalidMedications).toContain('不存在的药品');
    });

    test('知识库白名单验证时应接受存在的药品', () => {
      const kb = new KnowledgeBase();
      kb.loadFromObject(createValidKnowledgeBase());

      const validator = createMedicationValidator(kb);
      const result = validator.validate(['华法林', 'warfarin'], true);

      expect(result.valid).toBe(true);
      expect(result.validMedications).toContain('华法林');
      expect(result.validMedications).toContain('warfarin');
    });
  });

  describe('validateSingle 单个药品验证', () => {
    test('应正确验证单个有效药品', () => {
      const validator = new MedicationValidator();
      const result = validator.validateSingle('华法林');

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('应拒绝空药品名称', () => {
      const validator = new MedicationValidator();
      const result = validator.validateSingle('');

      expect(result.valid).toBe(false);
    });
  });
});

describe('MenuValidator 菜单验证器', () => {

  describe('validate 菜单数据验证', () => {
    test('应正确验证有效的菜单', () => {
      const validator = new MenuValidator();
      const menu: MenuData = { dishes: ['菠菜炒蛋', '米饭'] };

      const result = validator.validate(menu);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.dishCount).toBe(2);
    });

    test('应拒绝空菜单', () => {
      const validator = new MenuValidator();
      const result = validator.validate({ dishes: [] });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('菜单不包含任何菜品');
    });

    test('应接受空菜单（当 requireAtLeastOne=false）', () => {
      const validator = new MenuValidator();
      const result = validator.validate({ dishes: [] }, false);

      expect(result.valid).toBe(true);
    });

    test('应拒绝无效的菜品名称', () => {
      const validator = new MenuValidator();
      const menu = { dishes: ['菠菜炒蛋', '', '  '] };

      const result = validator.validate(menu);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('第 2 个菜品名称无效');
      expect(result.errors).toContain('第 3 个菜品名称无效');
    });

                test('应处理数组格式的菜单', () => {
          const validator = new MenuValidator();
          const menu = { dishes: ['菠菜炒蛋', '米饭'] };

          const result = validator.validate(menu);

          expect(result.valid).toBe(true);
          expect(result.dishCount).toBe(2);
        });
      });

  describe('validateDishes 菜品列表验证', () => {
    test('应正确验证有效的菜品列表', () => {
      const validator = new MenuValidator();
      const result = validator.validateDishes(['菠菜炒蛋', '米饭']);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('应拒绝空菜品列表', () => {
      const validator = new MenuValidator();
      const result = validator.validateDishes([]);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('菜品列表为空');
    });
  });
});

describe('RiskLevelValidator 风险等级验证器', () => {

  describe('validate 风险等级验证', () => {
    test('应接受有效的风险等级', () => {
      expect(RiskLevelValidator.validate('high').valid).toBe(true);
      expect(RiskLevelValidator.validate('medium').valid).toBe(true);
      expect(RiskLevelValidator.validate('low').valid).toBe(true);
    });

    test('应拒绝无效的风险等级', () => {
      const result = RiskLevelValidator.validate('invalid');

      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('无效的风险等级');
    });

    test('应拒绝空风险等级', () => {
      const result = RiskLevelValidator.validate('');

      expect(result.valid).toBe(false);
    });
  });

  describe('validateInteraction 相互作用风险等级验证', () => {
    test('应正确验证包含风险等级的相互作用记录', () => {
      const interaction = { riskLevel: 'high' };
      const result = RiskLevelValidator.validateInteraction(interaction);

      expect(result.valid).toBe(true);
    });

    test('应拒绝缺少风险等级的记录', () => {
      const interaction = { drugName: '华法林', riskLevel: undefined };
      const result = RiskLevelValidator.validateInteraction(interaction);

      expect(result.valid).toBe(false);
    });
  });
});

describe('InteractionValidator 相互作用记录验证器', () => {

  describe('validate 单条记录验证', () => {
    test('应正确验证有效的相互作用记录', () => {
      const interaction = {
        id: 'INT001',
        drugName: '华法林',
        foodCategory: '高维生素K食物',
        riskLevel: 'high',
        description: '维生素K影响华法林效果',
        suggestion: '保持稳定的维生素K摄入'
      };

      const result = InteractionValidator.validate(interaction);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('应拒绝缺少必填字段的记录', () => {
      const interaction = {
        id: 'INT001',
        drugName: '华法林'
      };

      const result = InteractionValidator.validate(interaction);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.some(e => e.includes('缺少必填字段'))).toBe(true);
    });

    test('应拒绝无效的风险等级', () => {
      const interaction = {
        id: 'INT001',
        drugName: '华法林',
        foodCategory: '高维生素K食物',
        riskLevel: 'invalid',
        description: '描述',
        suggestion: '建议'
      };

      const result = InteractionValidator.validate(interaction);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('无效的风险等级'))).toBe(true);
    });

    test('应拒绝空 ID', () => {
      const interaction = {
        id: '',
        drugName: '华法林',
        foodCategory: '高维生素K食物',
        riskLevel: 'high',
        description: '描述',
        suggestion: '建议'
      };

      const result = InteractionValidator.validate(interaction);

      expect(result.valid).toBe(false);
    });
  });

  describe('validateBatch 批量记录验证', () => {
    test('应正确验证批量记录', () => {
      const interactions = [
        {
          id: 'INT001',
          drugName: '华法林',
          foodCategory: '高维生素K食物',
          riskLevel: 'high',
          description: '描述1',
          suggestion: '建议1'
        },
        {
          id: 'INT002',
          drugName: '阿司匹林',
          foodCategory: '酒精',
          riskLevel: 'medium',
          description: '描述2',
          suggestion: '建议2'
        }
      ];

      const result = InteractionValidator.validateBatch(interactions);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('应识别批量记录中的错误', () => {
      const interactions = [
        {
          id: 'INT001',
          drugName: '华法林',
          foodCategory: '高维生素K食物',
          riskLevel: 'high',
          description: '描述1',
          suggestion: '建议1'
        },
        {
          id: 'INT002',
          drugName: '阿司匹林'
          // 缺少必填字段
        }
      ];

      const result = InteractionValidator.validateBatch(interactions);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('记录 2'))).toBe(true);
    });

    test('应拒绝无效的数组输入', () => {
      const result = InteractionValidator.validateBatch('not an array' as any);

      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('数组无效');
    });
  });
});

describe('createErrorResponse 错误响应创建', () => {

  test('应创建正确的错误响应格式', () => {
    const response = createErrorResponse(ErrorCode.EMPTY_MEDICATIONS, '用药列表为空');

    expect(response.error).toBe(true);
    expect(response.code).toBe('EMPTY_MEDICATIONS');
    expect(response.message).toBe('用药列表为空');
    expect(response.details).toBeUndefined();
  });

  test('应正确包含详情信息', () => {
    const response = createErrorResponse(
      ErrorCode.MEDICATION_NOT_IN_KB,
      '药品不在知识库中',
      { medication: '不存在的药品' }
    );

    expect(response.error).toBe(true);
    expect(response.code).toBe('MEDICATION_NOT_IN_KB');
    expect(response.message).toBe('药品不在知识库中');
    expect(response.details).toEqual({ medication: '不存在的药品' });
  });
});

describe('边界情况测试', () => {

  test('MedicationValidator 应处理 null 输入', () => {
    const validator = new MedicationValidator();
    const result = validator.validate(null as any);

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('用药列表为空');
  });

  test('MedicationValidator 应处理 undefined 输入', () => {
    const validator = new MedicationValidator();
    const result = validator.validate(undefined as any);

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('用药列表为空');
  });

  test('MenuValidator 应处理 null 菜单', () => {
    const validator = new MenuValidator();
    const result = validator.validate(null as any);

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('菜单数据为空');
  });

  test('InteractionValidator 应处理非对象输入', () => {
    const result = InteractionValidator.validate('string' as any);

    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('必须是对象');
  });

  test('RiskLevelValidator 应处理非字符串输入', () => {
    const result = RiskLevelValidator.validate(123 as any);

    expect(result.valid).toBe(false);
  });
});
