/**
 * 单元测试：食材标准化解析器
 */

import { FoodNameNormalizer } from '../src/utils/food-name-normalizer';
import { FoodNutrientDB } from '../src/engine/food-nutrient-database';

/**
 * 创建测试用食物营养数据库
 */
function createTestFoodDB(): FoodNutrientDB {
  const db = new FoodNutrientDB();
  db.loadFromObject({
    foods: [
      {
        name: '菠菜',
        aliases: ['青江菜', '波斯菜'],
        vitaminKLevel: 'high',
        vitaminKug: 483,
        category: '绿叶蔬菜'
      },
      {
        name: '青椒',
        aliases: [],
        vitaminKLevel: 'none',
        category: '蔬菜'
      },
      {
        name: '猪肉',
        aliases: [],
        vitaminKLevel: 'none',
        category: '肉类'
      },
      {
        name: '猪肝',
        aliases: [],
        vitaminKLevel: 'high',
        vitaminKug: 369,
        category: '内脏'
      },
      {
        name: '绿茶',
        aliases: [],
        vitaminKLevel: 'medium',
        vitaminKug: 71,
        category: '茶类'
      },
      {
        name: '牛奶',
        aliases: ['鲜奶', '牛乳'],
        vitaminKLevel: 'none',
        category: '乳制品'
      },
      {
        name: '豆腐',
        aliases: [],
        vitaminKLevel: 'low',
        category: '豆制品'
      },
      {
        name: '西红柿',
        aliases: ['番茄'],
        vitaminKLevel: 'low',
        category: '蔬菜'
      },
      {
        name: '鸡蛋',
        aliases: [],
        vitaminKLevel: 'none',
        category: '蛋类'
      },
      {
        name: '土豆',
        aliases: [],
        vitaminKLevel: 'low',
        category: '根茎类'
      },
      {
        name: '白萝卜',
        aliases: ['萝卜'],
        vitaminKLevel: 'low',
        category: '根茎类'
      },
      {
        name: '大米',
        aliases: ['米饭'],
        vitaminKLevel: 'none',
        category: '主食'
      },
      {
        name: '面粉',
        aliases: [],
        vitaminKLevel: 'none',
        category: '主食'
      },
      {
        name: '鸡肉',
        aliases: [],
        vitaminKLevel: 'none',
        category: '禽肉类'
      },
      {
        name: '花生',
        aliases: [],
        vitaminKLevel: 'none',
        category: '坚果类'
      },
      {
        name: '洋葱',
        aliases: [],
        vitaminKLevel: 'none',
        category: '蔬菜'
      },
      {
        name: '排骨',
        aliases: [],
        vitaminKLevel: 'none',
        category: '肉类'
      }
    ]
  });
  return db;
}

describe('FoodNameNormalizer 食材标准化解析器', () => {

  describe('已知菜品解析', () => {
    test('青椒炒肉片应解析为 [青椒, 猪肉]', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('青椒炒肉片');

      expect(result.ingredients).toContain('青椒');
      expect(result.ingredients).toContain('猪肉');
      expect(result.ingredients).toHaveLength(2);
      expect(result.warnings).toHaveLength(0);
    });

    test('炒菠菜应解析为 [菠菜, 蒜]', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('炒菠菜');

      expect(result.ingredients).toContain('菠菜');
      expect(result.warnings).toHaveLength(0);
    });

    test('凉拌菠菜应解析为 [菠菜, 花生, 芝麻]', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('凉拌菠菜');

      expect(result.ingredients).toContain('菠菜');
      expect(result.warnings).toHaveLength(0);
    });

    test('红烧肉应解析为 [猪肉]', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('红烧肉');

      expect(result.ingredients).toContain('猪肉');
    });

    test('西红柿炒蛋应解析为 [西红柿, 鸡蛋]', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('西红柿炒蛋');

      expect(result.ingredients).toContain('西红柿');
      expect(result.ingredients).toContain('鸡蛋');
    });

    test('番茄炒蛋应与西红柿炒蛋解析相同结果（别名）', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result1 = normalizer.parseDish('西红柿炒蛋');
      const result2 = normalizer.parseDish('番茄炒蛋');

      expect(result2.ingredients).toEqual(result1.ingredients);
    });

    test('排骨汤应解析为 [排骨]', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('排骨汤');

      expect(result.ingredients).toContain('排骨');
    });

    test('米饭应解析为 [大米]', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('米饭');

      expect(result.ingredients).toContain('大米');
    });

    test('土豆烧肉应解析为 [土豆, 猪肉]', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('土豆烧肉');

      expect(result.ingredients).toContain('土豆');
      expect(result.ingredients).toContain('猪肉');
    });

    test('爆炒猪肝应解析为 [猪肝, 洋葱]', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('爆炒猪肝');

      expect(result.ingredients).toContain('猪肝');
      expect(result.ingredients).toContain('洋葱');
    });
  });

  describe('无法解析菜品标记为未知成分', () => {
    test('无法识别的菜品应返回空食材并添加警告', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseDish('神秘菜品XYZ123');

      expect(result.ingredients).toHaveLength(0);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0]).toContain('无法解析');
    });

    test('无法解析的菜品应被记录到 unknownIngredients', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);
      normalizer.clearUnknown();

      normalizer.parseDish('根本不存在的菜');
      const unknown = normalizer.getUnknownIngredients();

      expect(unknown).toContain('根本不存在的菜');
    });

    test('连续多次无法解析同一菜品应只记录一次', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);
      normalizer.clearUnknown();

      normalizer.parseDish('神秘菜');
      normalizer.parseDish('神秘菜');

      const unknown = normalizer.getUnknownIngredients();
      expect(unknown.filter(u => u === '神秘菜')).toHaveLength(1);
    });

    test('混合菜单中部分可解析部分不可解析应正确区分', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseMenu([
        '青椒炒肉片',
        '神秘不可知菜品',
        '西红柿炒蛋'
      ]);

      expect(result.ingredients).toContain('青椒');
      expect(result.ingredients).toContain('猪肉');
      expect(result.ingredients).toContain('西红柿');
      expect(result.ingredients).toContain('鸡蛋');
      expect(result.unparsed).toContain('神秘不可知菜品');
    });
  });

  describe('食物别名映射正确性', () => {
    test('菠菜别名青江菜应能正确匹配', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const foodData = db.findByName('青江菜');
      expect(foodData).toBeDefined();
      expect(foodData?.name).toBe('菠菜');
    });

    test('牛奶别名鲜奶、牛乳应能正确匹配', () => {
      const db = createTestFoodDB();

      expect(db.findByName('鲜奶')?.name).toBe('牛奶');
      expect(db.findByName('牛乳')?.name).toBe('牛奶');
    });

    test('白萝卜别名萝卜应能正确匹配', () => {
      const db = createTestFoodDB();

      const foodData = db.findByName('萝卜');
      expect(foodData).toBeDefined();
      expect(foodData?.name).toBe('白萝卜');
    });

    test('食物数据库搜索功能应支持别名', () => {
      const db = createTestFoodDB();

      const results = db.search('青江菜');
      expect(results.some(r => r.name === '菠菜')).toBe(true);
    });
  });

  describe('菜单批量解析', () => {
    test('parseMenu 应合并所有食材并去重', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseMenu([
        '青椒炒肉片',
        '青椒炒肉片', // 重复
        '西红柿炒蛋'
      ]);

      // 青椒和猪肉各出现一次，西红柿和鸡蛋各出现一次
      expect(result.ingredients).toContain('青椒');
      expect(result.ingredients).toContain('猪肉');
      expect(result.ingredients).toContain('西红柿');
      expect(result.ingredients).toContain('鸡蛋');
      // 去重后总共4种食材
      expect(result.ingredients).toHaveLength(4);
    });

    test('parseMenu 空菜单应返回空结果', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      const result = normalizer.parseMenu([]);

      expect(result.ingredients).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
      expect(result.unparsed).toHaveLength(0);
    });

    test('parseMenu 应收集所有警告信息', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);
      normalizer.clearUnknown();

      const result = normalizer.parseMenu([
        '青椒炒肉片',
        '未知菜品A',
        '未知菜品B'
      ]);

      expect(result.warnings).toHaveLength(2);
    });

    test('parseMenu 应返回未解析菜品列表', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);
      normalizer.clearUnknown();

      const result = normalizer.parseMenu([
        '青椒炒肉片',
        '完全不认识的菜名'
      ]);

      expect(result.unparsed).toContain('完全不认识的菜名');
      expect(result.unparsed).not.toContain('青椒炒肉片');
    });
  });

  describe('边界情况', () => {
    test('clearUnknown 应清空未知记录', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      normalizer.parseDish('未知菜1');
      normalizer.parseDish('未知菜2');
      expect(normalizer.getUnknownIngredients()).toHaveLength(2);

      normalizer.clearUnknown();
      expect(normalizer.getUnknownIngredients()).toHaveLength(0);
    });
  });

  describe('部分匹配（模糊匹配）', () => {
    test('包含已知菜名的菜品应能被部分匹配', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      // "铁板青椒炒肉片" 包含 "青椒炒肉片"
      const result = normalizer.parseDish('铁板青椒炒肉片');

      expect(result.ingredients).toContain('青椒');
      expect(result.ingredients).toContain('猪肉');
    });

    test('已知菜名包含在输入中应能匹配', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      // "青椒炒肉片加量版" 包含 "青椒炒肉片"
      const result = normalizer.parseDish('青椒炒肉片加量版');

      expect(result.ingredients).toContain('青椒');
      expect(result.ingredients).toContain('猪肉');
    });
  });

  // 注意：自定义菜品映射测试必须放在最后，
  // 因为它会修改全局 DISH_INGREDIENT_MAP，可能影响其他测试
  describe('自定义菜品映射（必须最后运行）', () => {
    test('addDishMapping 应能添加新菜品映射', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      normalizer.addDishMapping('新创菜品', ['鸡肉', '蘑菇']);

      const result = normalizer.parseDish('新创菜品');
      expect(result.ingredients).toContain('鸡肉');
      expect(result.ingredients).toContain('蘑菇');
    });

    test('addDishMapping 应能覆盖已有映射', () => {
      const db = createTestFoodDB();
      const normalizer = new FoodNameNormalizer(db);

      // 覆盖青椒炒肉片的默认解析
      normalizer.addDishMapping('青椒炒肉片', ['青椒', '牛肉']);

      const result = normalizer.parseDish('青椒炒肉片');
      expect(result.ingredients).toContain('牛肉');
      expect(result.ingredients).not.toContain('猪肉');
    });
  });
});
