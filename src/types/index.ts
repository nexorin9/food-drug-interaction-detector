/**
 * 膳食-药品相互作用检测系统 - 类型定义
 */

/**
 * 风险等级枚举
 */
export enum RiskLevel {
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

/**
 * 药品-食物相互作用接口
 */
export interface DrugInteraction {
  id: string;
  drugName: string;
  aliases?: string[];
  foodCategory: string;
  foodExamples?: string[];
  nutrient?: string;
  riskLevel: RiskLevel;
  description: string;
  suggestion: string;
  mechanism?: string;
}

/**
 * 知识库结构
 */
export interface InteractionKnowledgeBase {
  interactions: DrugInteraction[];
}

/**
 * 匹配结果接口
 */
export interface InteractionMatch {
  drugName: string;
  drugAlias?: string;
  foodCategory: string;
  foodExample: string;
  riskLevel: RiskLevel;
  description: string;
  suggestion: string;
  nutrient?: string;
  matchedDrug: string; // 实际匹配的药品名（可能是别名）
}

/**
 * 检测结果摘要
 */
export interface DetectionSummary {
  totalInteractions: number;
  highRisk: number;
  mediumRisk: number;
  lowRisk: number;
  checkedDrugs: string[];
  checkedFoods: string[];
}

/**
 * 完整检测结果
 */
export interface DetectionResult {
  patientId?: string;
  medications: string[];
  detectedInteractions: InteractionMatch[];
  summary: DetectionSummary;
  timestamp: string;
}

/**
 * 食物营养成分数据
 */
export interface FoodNutrient {
  name: string;
  aliases?: string[];
  vitaminKLevel: 'high' | 'medium' | 'low' | 'none';
  vitaminKug?: number;
  otherNutrients?: Record<string, string>;
  category: string;
}

/**
 * 菜单数据结构
 */
export interface MenuData {
  dishes: string[];
  source?: string;
  timestamp?: string;
}

/**
 * 患者用药数据结构
 */
export interface PatientData {
  patientId?: string;
  medications: string[];
}
