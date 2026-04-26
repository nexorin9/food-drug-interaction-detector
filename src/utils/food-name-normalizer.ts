/**
 * 菜单食材标准化解析器
 * 将菜品名称解析为标准食材成分
 */

import { FoodNutrientDB } from '../engine/food-nutrient-database';

interface ParsedDish {
  dishName: string;
  ingredients: string[];
  warnings: string[];
}

/**
 * 菜品→食材映射表
 */
const DISH_INGREDIENT_MAP: Record<string, string[]> = {
  // 绿叶蔬菜类
  菠菜: ['菠菜'],
  炒菠菜: ['菠菜', '蒜'],
  凉拌菠菜: ['菠菜', '花生', '芝麻'],

  // 肉类
  青椒炒肉片: ['青椒', '猪肉'],
  青椒炒肉: ['青椒', '猪肉'],
  青椒肉片: ['青椒', '猪肉'],
  洋葱炒肉: ['洋葱', '猪肉'],
  洋葱肉片: ['洋葱', '猪肉'],
  土豆烧肉: ['土豆', '猪肉'],
  红烧肉: ['猪肉'],
  糖醋排骨: ['排骨', '醋'],
  排骨汤: ['排骨'],
  猪肝: ['猪肝'],
  爆炒猪肝: ['猪肝', '洋葱'],
  猪肝汤: ['猪肝'],
  猪肚: ['猪肚'],
  猪心: ['猪心'],
  猪肾: ['猪肾'],

  // 禽肉类
  宫保鸡丁: ['鸡肉', '花生', '干辣椒'],
  鸡丁: ['鸡肉'],
  鸡胸肉: ['鸡肉'],
  鸡腿肉: ['鸡肉'],
  鸡汤: ['鸡肉'],
  老母鸡汤: ['鸡肉'],
  鸭肉: ['鸭肉'],
  烤鸭: ['鸭肉'],

  // 水产类
  清蒸鱼: ['鱼肉'],
  红烧鱼: ['鱼肉'],
  鱼香肉丝: ['猪肉', '木耳', '笋'],
  糖醋鱼: ['鱼肉', '醋'],
  水煮鱼: ['鱼肉', '豆芽'],
  酸菜鱼: ['鱼肉', '酸菜'],
  虾: ['虾'],
  白灼虾: ['虾'],
  油焖大虾: ['虾'],
  蟹: ['蟹'],
  螃蟹: ['蟹'],

  // 豆制品
  豆腐: ['豆腐'],
  红烧豆腐: ['豆腐'],
  麻婆豆腐: ['豆腐', '猪肉', '花椒'],
  家常豆腐: ['豆腐', '猪肉'],
  豆腐汤: ['豆腐'],
  豆浆: ['豆浆', '黄豆'],
  豆花: ['黄豆'],

  // 奶制品
  牛奶: ['牛奶'],
  酸奶: ['酸奶'],
  奶酪: ['奶酪'],
  芝士: ['奶酪'],
  奶油: ['奶油'],

  // 蔬菜类
  西红柿炒蛋: ['西红柿', '鸡蛋'],
  番茄炒蛋: ['西红柿', '鸡蛋'],
  西红柿鸡蛋: ['西红柿', '鸡蛋'],
  西红柿蛋汤: ['西红柿', '鸡蛋'],
  番茄蛋汤: ['西红柿', '鸡蛋'],
  紫菜蛋汤: ['紫菜', '鸡蛋'],
  紫菜汤: ['紫菜'],
  黄瓜: ['黄瓜'],
  凉拌黄瓜: ['黄瓜', '蒜', '醋'],
  拍黄瓜: ['黄瓜', '蒜', '醋'],
  炒黄瓜: ['黄瓜'],
  凉拌西红柿: ['西红柿', '白糖'],
  糖拌西红柿: ['西红柿', '白糖'],

  // 根茎类
  土豆丝: ['土豆'],
  炒土豆丝: ['土豆'],
  土豆片: ['土豆'],
  炖土豆: ['土豆'],
  烤土豆: ['土豆'],
  胡萝卜: ['胡萝卜'],
  炒胡萝卜: ['胡萝卜'],
  胡萝卜丝: ['胡萝卜'],
  萝卜: ['白萝卜'],
  白萝卜: ['白萝卜'],
  萝卜汤: ['白萝卜'],
  莲藕: ['莲藕'],
  凉拌藕: ['莲藕'],

  // 菌菇类
  香菇: ['香菇'],
  炒香菇: ['香菇'],
  香菇鸡汤: ['香菇', '鸡肉'],
  金针菇: ['金针菇'],
  金针菇汤: ['金针菇'],
  木耳: ['木耳'],
  凉拌木耳: ['木耳'],

  // 汤类
  紫菜蛋花汤: ['紫菜', '鸡蛋'],
  西红柿鸡蛋汤: ['西红柿', '鸡蛋'],
  菠菜汤: ['菠菜'],
  骨头汤: ['排骨'],
  莲藕排骨汤: ['莲藕', '排骨'],
  玉米排骨汤: ['玉米', '排骨'],

  // 主食类
  米饭: ['大米'],
  白米饭: ['大米'],
  馒头: ['面粉'],
  面条: ['面粉'],
  包子: ['面粉', '猪肉'],
  饺子: ['面粉', '猪肉'],
  馄饨: ['面粉', '猪肉'],
  烧饼: ['面粉'],

  // 饮品
  咖啡: ['咖啡'],
  浓茶: ['茶'],
  绿茶: ['绿茶'],
  红茶: ['茶'],
  普洱: ['茶'],
  奶茶: ['牛奶', '茶'],
  自制豆浆: ['豆浆', '黄豆'],

  // 酒类
  白酒: ['白酒'],
  啤酒: ['啤酒'],
  葡萄酒: ['葡萄酒'],
  红酒: ['葡萄酒'],
  黄酒: ['黄酒'],

  // 调料类（通常不是主菜）
  酱油: ['酱油'],
  醋: ['醋'],
  盐: ['盐'],
  糖: ['糖'],
  味精: ['味精'],
};

/**
 * 成分提取正则模式
 */
const INGREDIENT_PATTERNS = [
  // X炒Y, X炒Y Z, X煮Y, X炖Y, X蒸Y, X煎Y, X炸Y, X烤Y
  /^(.+?)[炒煮炖蒸煎炸烤溜爆呛腌拌卤熏](.+?)(?:[加和与带配]|$)/,
  // X+Y+Z (多个食材用+连接)
  /^(.+?)\+(.+?)\+(.+)/,
  // X和Y (X和Y)
  /^(.+?)[和与和](.+)/,
];

/**
 * 食材标准化解析器类
 */
export class FoodNameNormalizer {
  private foodDB: FoodNutrientDB;
  private unknownIngredients: Set<string> = new Set();

  constructor(foodDB: FoodNutrientDB) {
    this.foodDB = foodDB;
  }

  /**
   * 解析单个菜品名称为食材列表
   */
  parseDish(dishName: string): ParsedDish {
    const normalized = dishName.trim();
    const ingredients: string[] = [];
    const warnings: string[] = [];

    // 1. 查表匹配
    if (DISH_INGREDIENT_MAP[normalized]) {
      return {
        dishName: normalized,
        ingredients: [...DISH_INGREDIENT_MAP[normalized]],
        warnings: [],
      };
    }

    // 2. 部分匹配（模糊匹配）
    for (const [dish, ings] of Object.entries(DISH_INGREDIENT_MAP)) {
      if (normalized.includes(dish) || dish.includes(normalized)) {
        return {
          dishName: normalized,
          ingredients: [...ings],
          warnings: [],
        };
      }
    }

    // 3. 正则模式匹配
    for (const pattern of INGREDIENT_PATTERNS) {
      const match = normalized.match(pattern);
      if (match) {
        // 提取各部分作为食材
        for (let i = 1; i < match.length; i++) {
          const part = match[i].trim();
          if (part && part.length > 0 && part.length < 20) {
            // 进一步分析这个部分
            const subIngredients = this.extractFromPart(part);
            ingredients.push(...subIngredients);
          }
        }

        if (ingredients.length > 0) {
          return {
            dishName: normalized,
            ingredients: [...new Set(ingredients)],
            warnings: [],
          };
        }
      }
    }

    // 4. 无法解析
    warnings.push(`无法解析食材成分: "${normalized}"`);
    this.unknownIngredients.add(normalized);

    return {
      dishName: normalized,
      ingredients: [],
      warnings,
    };
  }

  /**
   * 从部分提取食材
   */
  private extractFromPart(part: string): string[] {
    const ingredients: string[] = [];

    // 检查是否在食物数据库中
    const foodData = this.foodDB.findByName(part);
    if (foodData) {
      ingredients.push(foodData.name);
      return ingredients;
    }

    // 检查是否在已知食材列表中
    const knownIngredients = [
      '猪肉',
      '牛肉',
      '羊肉',
      '鸡肉',
      '鸭肉',
      '鱼肉',
      '虾',
      '蟹',
      '菠菜',
      '白菜',
      '青菜',
      '芹菜',
      '韭菜',
      '葱',
      '蒜',
      '姜',
      '胡萝卜',
      '土豆',
      '白萝卜',
      '西红柿',
      '黄瓜',
      '茄子',
      '青椒',
      '红椒',
      '洋葱',
      '木耳',
      '香菇',
      '金针菇',
      '豆腐',
      '豆芽',
      '豆浆',
      '鸡蛋',
      '牛奶',
      '奶酪',
      '大米',
      '面粉',
      '面条',
      '馒头',
      '面包',
      '盐',
      '糖',
      '酱油',
      '醋',
      '料酒',
      '花椒',
      '辣椒',
    ];

    for (const ing of knownIngredients) {
      if (part.includes(ing) || ing.includes(part)) {
        ingredients.push(ing);
      }
    }

    return ingredients;
  }

  /**
   * 解析菜单列表
   */
  parseMenu(dishes: string[]): { ingredients: string[]; warnings: string[]; unparsed: string[] } {
    const allIngredients: string[] = [];
    const allWarnings: string[] = [];
    const unparsed: string[] = [];

    for (const dish of dishes) {
      const result = this.parseDish(dish);

      if (result.ingredients.length > 0) {
        allIngredients.push(...result.ingredients);
      } else {
        unparsed.push(dish);
      }

      allWarnings.push(...result.warnings);
    }

    // 去重
    return {
      ingredients: [...new Set(allIngredients)],
      warnings: [...new Set(allWarnings)],
      unparsed: [...new Set(unparsed)],
    };
  }

  /**
   * 解析菜单列表（批量并行，当菜品数量 > 50 时启用）
   * 使用 setImmediate 让出事件循环，避免阻塞
   */
  async parseMenuBatch(dishes: string[]): Promise<{ ingredients: string[]; warnings: string[]; unparsed: string[] }> {
    const allIngredients: string[] = [];
    const allWarnings: string[] = [];
    const unparsed: string[] = [];

    const BATCH_THRESHOLD = 50;

    if (dishes.length <= BATCH_THRESHOLD) {
      return this.parseMenu(dishes);
    }

    // 批量并行解析：每批处理一定数量，用 setImmediate 让出事件循环
    const BATCH_SIZE = 20;
    const parseDish = this.parseDish.bind(this);
    for (let i = 0; i < dishes.length; i += BATCH_SIZE) {
      const batch = dishes.slice(i, i + BATCH_SIZE);

      // 并行处理当前批次
      const results = await Promise.all(
        batch.map(
          (dish) =>
            new Promise<{ result: ReturnType<FoodNameNormalizer['parseDish']>; dish: string }>((resolve) => {
              setImmediate(() => {
                resolve({ result: parseDish(dish), dish });
              });
            })
        )
      );

      for (const { result, dish } of results) {
        if (result.ingredients.length > 0) {
          allIngredients.push(...result.ingredients);
        } else {
          unparsed.push(dish);
        }
        allWarnings.push(...result.warnings);
      }

      // 让出事件循环，防止长时间阻塞
      await new Promise((resolve) => setImmediate(resolve));
    }

    return {
      ingredients: [...new Set(allIngredients)],
      warnings: [...new Set(allWarnings)],
      unparsed: [...new Set(unparsed)],
    };
  }

  /**
   * 获取无法解析的菜品列表
   */
  getUnknownIngredients(): string[] {
    return [...this.unknownIngredients];
  }

  /**
   * 添加自定义菜品映射
   */
  addDishMapping(dish: string, ingredients: string[]): void {
    DISH_INGREDIENT_MAP[dish] = ingredients;
  }

  /**
   * 清除未知记录（用于测试）
   */
  clearUnknown(): void {
    this.unknownIngredients.clear();
  }
}

/**
 * 创建食材标准化解析器实例
 */
export function createFoodNameNormalizer(foodDB: FoodNutrientDB): FoodNameNormalizer {
  return new FoodNameNormalizer(foodDB);
}
