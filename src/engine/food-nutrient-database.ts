/**
 * 食物营养成分数据库
 */

import * as fs from 'fs';
import * as path from 'path';
import { FoodNutrient } from '../types';

/**
 * 食物营养成分数据库接口
 */
interface FoodNutrientDatabase {
  foods: FoodNutrient[];
}

/**
 * 食物营养成分数据库类
 */
export class FoodNutrientDB {
  private foods: FoodNutrient[] = [];
  private nameIndex: Map<string, FoodNutrient> = new Map();
  private aliasIndex: Map<string, FoodNutrient> = new Map();
  private categoryIndex: Map<string, FoodNutrient[]> = new Map();

  constructor() {}

  /**
   * 从文件加载食物营养数据库
   */
  loadFromFile(filePath: string): void {
    if (!fs.existsSync(filePath)) {
      throw new Error(`食物营养数据库文件不存在: ${filePath}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content) as FoodNutrientDatabase;

    if (!data.foods || !Array.isArray(data.foods)) {
      throw new Error('食物营养数据库必须包含 foods 数组');
    }

    this.buildIndexes(data.foods);
  }

  /**
   * 从对象加载数据
   */
  loadFromObject(data: FoodNutrientDatabase): void {
    this.buildIndexes(data.foods);
  }

  /**
   * 构建索引
   */
  private buildIndexes(foods: FoodNutrient[]): void {
    this.foods = foods;
    this.nameIndex.clear();
    this.aliasIndex.clear();
    this.categoryIndex.clear();

    for (const food of foods) {
      // 主名索引
      this.nameIndex.set(food.name, food);

      // 别名索引
      if (food.aliases && food.aliases.length > 0) {
        for (const alias of food.aliases) {
          this.aliasIndex.set(alias, food);
        }
      }

      // 分类索引
      if (!this.categoryIndex.has(food.category)) {
        this.categoryIndex.set(food.category, []);
      }
      this.categoryIndex.get(food.category)!.push(food);
    }
  }

  /**
   * 根据食物名称查找（支持别名模糊匹配）
   */
  findByName(name: string): FoodNutrient | undefined {
    // 精确匹配
    let food = this.nameIndex.get(name);
    if (food) return food;

    // 别名匹配
    food = this.aliasIndex.get(name);
    if (food) return food;

    // 模糊匹配
    const lowerName = name.toLowerCase();
    for (const [foodName, foodData] of this.nameIndex) {
      if (foodName.includes(lowerName) || lowerName.includes(foodName)) {
        return foodData;
      }
    }

    // 别名模糊匹配
    for (const [alias, foodData] of this.aliasIndex) {
      if (alias.includes(lowerName) || lowerName.includes(alias)) {
        return foodData;
      }
    }

    return undefined;
  }

  /**
   * 获取食物维生素K等级
   */
  getVitaminKLevel(name: string): 'high' | 'medium' | 'low' | 'none' | undefined {
    const food = this.findByName(name);
    return food?.vitaminKLevel;
  }

  /**
   * 获取所有高维生素K食物
   */
  getHighVitaminKFoods(): FoodNutrient[] {
    return this.foods.filter((f) => f.vitaminKLevel === 'high');
  }

  /**
   * 按分类获取食物
   */
  getByCategory(category: string): FoodNutrient[] {
    return this.categoryIndex.get(category) || [];
  }

  /**
   * 获取所有食物名称
   */
  getAllFoodNames(): string[] {
    return Array.from(this.nameIndex.keys());
  }

  /**
   * 获取所有分类
   */
  getAllCategories(): string[] {
    return Array.from(this.categoryIndex.keys());
  }

  /**
   * 获取数据库大小
   */
  getSize(): number {
    return this.foods.length;
  }

  /**
   * 获取所有食物
   */
  getAllFoods(): FoodNutrient[] {
    return [...this.foods];
  }

  /**
   * 搜索食物（支持模糊搜索）
   */
  search(keyword: string): FoodNutrient[] {
    const lowerKeyword = keyword.toLowerCase();
    return this.foods.filter((food) => {
      if (food.name.toLowerCase().includes(lowerKeyword)) return true;
      if (food.aliases && food.aliases.some((a) => a.toLowerCase().includes(lowerKeyword)))
        return true;
      if (food.category.toLowerCase().includes(lowerKeyword)) return true;
      return false;
    });
  }

  /**
   * 添加新食物
   */
  addFood(food: FoodNutrient): void {
    // 检查是否已存在，存在则更新
    const existingIndex = this.foods.findIndex((f) => f.name === food.name);
    if (existingIndex >= 0) {
      this.foods[existingIndex] = food;
    } else {
      this.foods.push(food);
    }
    this.nameIndex.set(food.name, food);
    if (food.aliases) {
      for (const alias of food.aliases) {
        this.aliasIndex.set(alias, food);
      }
    }
    if (!this.categoryIndex.has(food.category)) {
      this.categoryIndex.set(food.category, []);
    }
    this.categoryIndex.get(food.category)!.push(food);
  }

  /**
   * 删除食物
   */
  removeFood(name: string): boolean {
    const food = this.nameIndex.get(name);
    if (!food) return false;

    // 从数组中移除
    this.foods = this.foods.filter((f) => f.name !== name);

    // 从索引中移除
    this.nameIndex.delete(name);
    if (food.aliases) {
      for (const alias of food.aliases) {
        this.aliasIndex.delete(alias);
      }
    }

    // 从分类索引中移除
    const categoryFoods = this.categoryIndex.get(food.category);
    if (categoryFoods) {
      this.categoryIndex.set(
        food.category,
        categoryFoods.filter((f) => f.name !== name)
      );
    }

    return true;
  }

  /**
   * 保存到文件
   */
  saveToFile(filePath: string): void {
    const data: FoodNutrientDatabase = { foods: this.foods };
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }
}

/**
 * 创建食物营养数据库实例
 */
export function createFoodNutrientDB(dataDir?: string): FoodNutrientDB {
  const db = new FoodNutrientDB();
  if (dataDir) {
    const filePath = path.join(dataDir, 'food-nutrient-database.json');
    db.loadFromFile(filePath);
  }
  return db;
}
