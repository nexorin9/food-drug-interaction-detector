/**
 * 数据验证与错误处理模块
 * 提供统一的验证工具和错误响应格式
 */

import { KnowledgeBase } from '../engine/knowledge-base';
import { DrugInteraction, RiskLevel, MenuData } from '../types';

/**
 * 统一错误响应格式
 */
export interface ErrorResponse {
  error: true;
  code: string;
  message: string;
  details?: unknown;
}

/**
 * 验证结果
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * 药品验证结果
 */
export interface MedicationValidationResult extends ValidationResult {
  validMedications: string[];
  invalidMedications: string[];
}

/**
 * 菜单验证结果
 */
export interface MenuValidationResult extends ValidationResult {
  valid: boolean;
  dishCount: number;
}

/**
 * 错误代码枚举
 */
export enum ErrorCode {
  // 通用错误
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',

  // 药品相关错误
  EMPTY_MEDICATIONS = 'EMPTY_MEDICATIONS',
  MEDICATION_NOT_IN_KB = 'MEDICATION_NOT_IN_KB',
  INVALID_MEDICATION_FORMAT = 'INVALID_MEDICATION_FORMAT',

  // 菜单相关错误
  EMPTY_MENU = 'EMPTY_MENU',
  INVALID_MENU_FORMAT = 'INVALID_MENU_FORMAT',
  MENU_FILE_NOT_FOUND = 'MENU_FILE_NOT_FOUND',

  // 知识库相关错误
  KNOWLEDGE_BASE_EMPTY = 'KNOWLEDGE_BASE_EMPTY',
  KNOWLEDGE_BASE_LOAD_ERROR = 'KNOWLEDGE_BASE_LOAD_ERROR',

  // 风险等级错误
  INVALID_RISK_LEVEL = 'INVALID_RISK_LEVEL',

  // 知识库管理错误
  DUPLICATE_INTERACTION_ID = 'DUPLICATE_INTERACTION_ID',
  INTERACTION_NOT_FOUND = 'INTERACTION_NOT_FOUND',
  MISSING_REQUIRED_FIELDS = 'MISSING_REQUIRED_FIELDS',
}

/**
 * 创建错误响应
 */
export function createErrorResponse(
  code: ErrorCode,
  message: string,
  details?: unknown
): ErrorResponse {
  return {
    error: true,
    code,
    message,
    ...(details !== undefined && { details }),
  };
}

/**
 * 药品名称验证器
 */
export class MedicationValidator {
  private knowledgeBase: KnowledgeBase | null = null;

  /**
   * 设置知识库引用（用于白名单校验）
   */
  setKnowledgeBase(kb: KnowledgeBase): void {
    this.knowledgeBase = kb;
  }

  /**
   * 验证药品列表
   * @param medications 药品名称数组
   * @param checkWhiteList 是否检查知识库白名单
   */
  validate(medications: string[], checkWhiteList: boolean = false): MedicationValidationResult {
    const errors: string[] = [];
    const validMedications: string[] = [];
    const invalidMedications: string[] = [];

    // 检查是否为空
    if (!medications || medications.length === 0) {
      errors.push('用药列表为空');
      return {
        valid: false,
        errors,
        validMedications: [],
        invalidMedications: [],
      };
    }

    for (const med of medications) {
      // 检查是否为空或无效格式
      if (!med || typeof med !== 'string' || med.trim().length === 0) {
        errors.push(`发现空药品名称`);
        continue;
      }

      const trimmedMed = med.trim();

      // 检查长度
      if (trimmedMed.length > 100) {
        errors.push(`药品名称过长: ${trimmedMed}`);
        invalidMedications.push(trimmedMed);
        continue;
      }

      // 检查知识库白名单
      if (checkWhiteList && this.knowledgeBase) {
        const found = this.knowledgeBase.findByDrugName(trimmedMed);
        if (!found) {
          errors.push(`药品 "${trimmedMed}" 不在知识库中`);
          invalidMedications.push(trimmedMed);
          continue;
        }
      }

      validMedications.push(trimmedMed);
    }

    return {
      valid: errors.length === 0,
      errors,
      validMedications,
      invalidMedications,
    };
  }

  /**
   * 验证单个药品名称
   */
  validateSingle(medication: string, checkWhiteList: boolean = false): ValidationResult {
    const result = this.validate([medication], checkWhiteList);
    return {
      valid: result.valid,
      errors: result.errors,
    };
  }
}

/**
 * 菜单数据验证器
 */
export class MenuValidator {
  /**
   * 验证菜单数据
   * @param menu 菜单数据
   * @param requireAtLeastOne 是否要求至少包含一个菜品
   */
  validate(
    menu: MenuData | { dishes?: string[] },
    requireAtLeastOne: boolean = true
  ): MenuValidationResult {
    const errors: string[] = [];
    let dishCount = 0;

    // 检查菜单是否存在
    if (!menu) {
      errors.push('菜单数据为空');
      return { valid: false, errors, dishCount: 0 };
    }

    // 获取菜品数组
    let dishes: string[] = [];
    if ('dishes' in menu && Array.isArray(menu.dishes)) {
      dishes = menu.dishes;
    } else if (Array.isArray(menu)) {
      dishes = menu;
    }

    dishCount = dishes.length;

    // 检查是否包含菜品
    if (requireAtLeastOne && dishes.length === 0) {
      errors.push('菜单不包含任何菜品');
    }

    // 检查每个菜品名称
    for (let i = 0; i < dishes.length; i++) {
      const dish = dishes[i];
      if (!dish || typeof dish !== 'string' || dish.trim().length === 0) {
        errors.push(`第 ${i + 1} 个菜品名称无效`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      dishCount,
    };
  }

  /**
   * 验证菜品名称列表
   */
  validateDishes(dishes: string[]): ValidationResult {
    const errors: string[] = [];

    if (!dishes || dishes.length === 0) {
      errors.push('菜品列表为空');
      return { valid: false, errors };
    }

    for (let i = 0; i < dishes.length; i++) {
      if (!dishes[i] || typeof dishes[i] !== 'string' || dishes[i].trim().length === 0) {
        errors.push(`第 ${i + 1} 个菜品名称无效`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

/**
 * 风险等级验证器
 */
export class RiskLevelValidator {
  private static validLevels: RiskLevel[] = [RiskLevel.HIGH, RiskLevel.MEDIUM, RiskLevel.LOW];

  /**
   * 验证风险等级
   */
  static validate(level: string): ValidationResult {
    if (!level || typeof level !== 'string') {
      return { valid: false, errors: ['风险等级不能为空'] };
    }

    const normalizedLevel = level.toLowerCase().trim();

    if (!this.validLevels.includes(normalizedLevel as RiskLevel)) {
      return {
        valid: false,
        errors: [`无效的风险等级: ${level}，必须是 high/medium/low 之一`],
      };
    }

    return { valid: true, errors: [] };
  }

  /**
   * 验证相互作用记录的风险等级
   */
  static validateInteraction(interaction: { riskLevel?: string | RiskLevel }): ValidationResult {
    if (!interaction.riskLevel) {
      return { valid: false, errors: ['风险等级不能为空'] };
    }
    return this.validate(String(interaction.riskLevel));
  }
}

/**
 * 知识库记录验证器
 */
export class InteractionValidator {
  private static requiredFields = [
    'id',
    'drugName',
    'foodCategory',
    'riskLevel',
    'description',
    'suggestion',
  ];

  /**
   * 验证相互作用记录
   */
  static validate(interaction: unknown): ValidationResult {
    const errors: string[] = [];

    if (!interaction || typeof interaction !== 'object') {
      return { valid: false, errors: ['相互作用记录必须是对象'] };
    }

    const record = interaction as Record<string, unknown>;

    // 检查必填字段
    for (const field of this.requiredFields) {
      if (!(field in record) || record[field] === undefined || record[field] === null) {
        errors.push(`缺少必填字段: ${field}`);
      }
    }

    // 验证风险等级
    if (record.riskLevel) {
      const riskResult = RiskLevelValidator.validate(String(record.riskLevel));
      if (!riskResult.valid) {
        errors.push(...riskResult.errors);
      }
    }

    // 验证 ID 格式（如果是字符串，应该是非空字符串）
    if (
      record.id !== undefined &&
      (typeof record.id !== 'string' || record.id.trim().length === 0)
    ) {
      errors.push('ID 必须是非空字符串');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * 批量验证相互作用记录
   */
  static validateBatch(interactions: unknown[]): ValidationResult {
    const errors: string[] = [];

    if (!Array.isArray(interactions)) {
      return { valid: false, errors: ['相互作用记录数组无效'] };
    }

    for (let i = 0; i < interactions.length; i++) {
      const result = this.validate(interactions[i]);
      if (!result.valid) {
        for (const err of result.errors) {
          errors.push(`记录 ${i + 1}: ${err}`);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

/**
 * 创建默认的验证器实例
 */
export function createMedicationValidator(kb?: KnowledgeBase): MedicationValidator {
  const validator = new MedicationValidator();
  if (kb) {
    validator.setKnowledgeBase(kb);
  }
  return validator;
}

export function createMenuValidator(): MenuValidator {
  return new MenuValidator();
}
