/**
 * 规则匹配引擎 - 核心模块
 * 将患者用药列表与菜单食材进行匹配，输出风险条目列表
 */

import { KnowledgeBase } from './knowledge-base';
import { FoodNutrientDB } from './food-nutrient-database';
import {
  InteractionMatch,
  DetectionResult,
  DetectionSummary,
  RiskLevel,
  DrugInteraction,
  FoodNutrient,
} from '../types';

/**
 * 规则匹配引擎类
 */
export class InteractionDetector {
  private knowledgeBase: KnowledgeBase;
  private foodNutrientDB: FoodNutrientDB;

  constructor(knowledgeBase: KnowledgeBase, foodNutrientDB: FoodNutrientDB) {
    this.knowledgeBase = knowledgeBase;
    this.foodNutrientDB = foodNutrientDB;
  }

  /**
   * 执行检测
   * @param medications 患者用药列表
   * @param menuIngredients 菜单食材列表
   * @param patientId 患者ID（可选）
   */
  detect(medications: string[], menuIngredients: string[], patientId?: string): DetectionResult {
    const detectedInteractions: InteractionMatch[] = [];
    const checkedDrugs = [...medications];
    const checkedFoods = [...menuIngredients];

    // 对每个药品进行检测
    for (const medication of medications) {
      const interaction = this.knowledgeBase.findByDrugName(medication);

      if (interaction) {
        // 直接匹配：检查食材列表中是否包含禁忌食物
        const matchedFoods = this.matchFoods(interaction, menuIngredients);

        if (matchedFoods.length > 0) {
          for (const food of matchedFoods) {
            detectedInteractions.push(this.createInteractionMatch(interaction, food, medication));
          }
        }

        // 间接匹配：通过营养成分数据库
        if (interaction.nutrient) {
          const nutrientMatches = this.matchByNutrient(interaction, menuIngredients);
          for (const match of nutrientMatches) {
            // 避免重复
            if (
              !detectedInteractions.some(
                (i) => i.drugName === match.drugName && i.foodExample === match.foodExample
              )
            ) {
              detectedInteractions.push(match);
            }
          }
        }
      }
    }

    // 生成摘要
    const summary = this.generateSummary(detectedInteractions, checkedDrugs, checkedFoods);

    return {
      patientId,
      medications,
      detectedInteractions,
      summary,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * 匹配禁忌食物
   */
  private matchFoods(interaction: DrugInteraction, menuIngredients: string[]): string[] {
    const matched: string[] = [];

    // 获取禁忌食物示例
    const forbiddenFoods = interaction.foodExamples || [];

    for (const ingredient of menuIngredients) {
      const normalizedIngredient = ingredient.toLowerCase();

      for (const food of forbiddenFoods) {
        const normalizedFood = food.toLowerCase();

        // 精确匹配
        if (normalizedIngredient === normalizedFood) {
          matched.push(food);
          continue;
        }

        // 包含匹配
        if (
          normalizedIngredient.includes(normalizedFood) ||
          normalizedFood.includes(normalizedIngredient)
        ) {
          matched.push(food);
          continue;
        }

        // 通过食物营养数据库匹配（用于维生素K等营养素）
        if (interaction.nutrient === '维生素K') {
          const vkLevel = this.foodNutrientDB.getVitaminKLevel(ingredient);
          if (
            vkLevel === 'high' &&
            (interaction.foodCategory.includes('维生素K') || interaction.foodCategory.includes('K'))
          ) {
            // 检查是否已在禁忌列表中
            const foodData = this.foodNutrientDB.findByName(ingredient);
            if (foodData && foodData.vitaminKLevel === 'high') {
              matched.push(foodData.name);
            }
          }
        }
      }
    }

    // 去重
    return [...new Set(matched)];
  }

  /**
   * 通过营养成分间接匹配
   */
  private matchByNutrient(
    interaction: DrugInteraction,
    menuIngredients: string[]
  ): InteractionMatch[] {
    const matches: InteractionMatch[] = [];

    if (!interaction.nutrient) return matches;

    for (const ingredient of menuIngredients) {
      const foodData = this.foodNutrientDB.findByName(ingredient);

      if (!foodData) continue;

      // 维生素K匹配
      if (interaction.nutrient === '维生素K') {
        if (foodData.vitaminKLevel === 'high') {
          matches.push({
            drugName: interaction.drugName,
            drugAlias: interaction.aliases?.[0],
            foodCategory: interaction.foodCategory,
            foodExample: foodData.name,
            riskLevel: interaction.riskLevel,
            description: interaction.description,
            suggestion: interaction.suggestion,
            nutrient: '维生素K',
            matchedDrug: interaction.drugName,
          });
        }
      }

      // 酪胺匹配
      if (interaction.nutrient === '酪胺') {
        // 检查是否属于发酵、腌制食品
        const tyramineFoods = ['奶酪', '葡萄酒', '啤酒', '腌肉', '酱油', '发酵食品', '陈年食品'];
        for (const tf of tyramineFoods) {
          if (
            foodData.name.includes(tf) ||
            (foodData.aliases && foodData.aliases.some((a) => a.includes(tf)))
          ) {
            matches.push({
              drugName: interaction.drugName,
              drugAlias: interaction.aliases?.[0],
              foodCategory: interaction.foodCategory,
              foodExample: foodData.name,
              riskLevel: interaction.riskLevel,
              description: interaction.description,
              suggestion: interaction.suggestion,
              nutrient: '酪胺',
              matchedDrug: interaction.drugName,
            });
            break;
          }
        }
      }

      // 钙离子匹配（环丙沙星、多西环素等）
      if (interaction.nutrient === '钙离子') {
        if (
          foodData.category === '乳制品' ||
          foodData.name.includes('牛奶') ||
          foodData.name.includes('奶酪') ||
          foodData.name.includes('酸奶') ||
          foodData.name.includes('豆腐') ||
          foodData.name.includes('钙')
        ) {
          matches.push({
            drugName: interaction.drugName,
            drugAlias: interaction.aliases?.[0],
            foodCategory: interaction.foodCategory,
            foodExample: foodData.name,
            riskLevel: interaction.riskLevel,
            description: interaction.description,
            suggestion: interaction.suggestion,
            nutrient: '钙离子',
            matchedDrug: interaction.drugName,
          });
        }
      }

      // 钾离子匹配（卡托普利、螺内酯）
      if (interaction.nutrient === '钾') {
        if (
          foodData.name.includes('香蕉') ||
          foodData.name.includes('橙子') ||
          foodData.name.includes('土豆') ||
          foodData.name.includes('菠菜') ||
          foodData.name.includes('番茄')
        ) {
          matches.push({
            drugName: interaction.drugName,
            drugAlias: interaction.aliases?.[0],
            foodCategory: interaction.foodCategory,
            foodExample: foodData.name,
            riskLevel: interaction.riskLevel,
            description: interaction.description,
            suggestion: interaction.suggestion,
            nutrient: '钾',
            matchedDrug: interaction.drugName,
          });
        }
      }

      // 呋喃香豆素匹配（西柚）
      if (interaction.nutrient === '呋喃香豆素') {
        if (foodData.name.includes('西柚') || foodData.name.includes('葡萄柚')) {
          matches.push({
            drugName: interaction.drugName,
            drugAlias: interaction.aliases?.[0],
            foodCategory: interaction.foodCategory,
            foodExample: foodData.name,
            riskLevel: interaction.riskLevel,
            description: interaction.description,
            suggestion: interaction.suggestion,
            nutrient: '呋喃香豆素',
            matchedDrug: interaction.drugName,
          });
        }
      }
    }

    return matches;
  }

  /**
   * 创建匹配结果
   */
  private createInteractionMatch(
    interaction: DrugInteraction,
    matchedFood: string,
    originalMed: string
  ): InteractionMatch {
    return {
      drugName: interaction.drugName,
      drugAlias: interaction.aliases?.find((a) => a.toLowerCase() === originalMed.toLowerCase()),
      foodCategory: interaction.foodCategory,
      foodExample: matchedFood,
      riskLevel: interaction.riskLevel,
      description: interaction.description,
      suggestion: interaction.suggestion,
      nutrient: interaction.nutrient,
      matchedDrug: originalMed,
    };
  }

  /**
   * 生成检测摘要
   */
  private generateSummary(
    interactions: InteractionMatch[],
    checkedDrugs: string[],
    checkedFoods: string[]
  ): DetectionSummary {
    const highRisk = interactions.filter((i) => i.riskLevel === 'high').length;
    const mediumRisk = interactions.filter((i) => i.riskLevel === 'medium').length;
    const lowRisk = interactions.filter((i) => i.riskLevel === 'low').length;

    return {
      totalInteractions: interactions.length,
      highRisk,
      mediumRisk,
      lowRisk,
      checkedDrugs,
      checkedFoods,
    };
  }

  /**
   * 计算风险等级
   * high: 3分, medium: 2分, low: 1分
   */
  calculateRiskScore(result: DetectionResult): number {
    let score = 0;
    for (const interaction of result.detectedInteractions) {
      switch (interaction.riskLevel) {
        case 'high':
          score += 3;
          break;
        case 'medium':
          score += 2;
          break;
        case 'low':
          score += 1;
          break;
      }
    }
    return score;
  }

  /**
   * 获取风险等级描述
   */
  getRiskLevelDescription(level: RiskLevel): string {
    switch (level) {
      case 'high':
        return '高危 - 需立即关注';
      case 'medium':
        return '中危 - 需注意';
      case 'low':
        return '低危 - 一般关注';
      default:
        return '未知风险';
    }
  }

  /**
   * 按风险等级过滤结果
   */
  filterByRiskLevel(result: DetectionResult, level: RiskLevel): DetectionResult {
    return {
      ...result,
      detectedInteractions: result.detectedInteractions.filter((i) => i.riskLevel === level),
      summary: {
        ...result.summary,
        totalInteractions: result.detectedInteractions.filter((i) => i.riskLevel === level).length,
        highRisk: level === 'high' ? result.summary.highRisk : 0,
        mediumRisk: level === 'medium' ? result.summary.mediumRisk : 0,
        lowRisk: level === 'low' ? result.summary.lowRisk : 0,
      },
    };
  }
}

/**
 * 创建检测器实例
 */
export function createInteractionDetector(
  knowledgeBase: KnowledgeBase,
  foodNutrientDB: FoodNutrientDB
): InteractionDetector {
  return new InteractionDetector(knowledgeBase, foodNutrientDB);
}
