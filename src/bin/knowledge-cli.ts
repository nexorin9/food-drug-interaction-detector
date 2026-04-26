/**
 * 知识库管理 CLI
 * 用于查询、添加、删除禁忌规则
 */

import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import { createKnowledgeBase, KnowledgeBase } from '../engine/knowledge-base';
import { createFoodNutrientDB, FoodNutrientDB } from '../engine/food-nutrient-database';
import { DrugInteraction, RiskLevel, FoodNutrient } from '../types';

const DATA_DIR = path.join(__dirname, '../../../data');
const INTERACTIONS_FILE = path.join(DATA_DIR, 'drug-food-interactions.json');
const NUTRIENT_FILE = path.join(DATA_DIR, 'food-nutrient-database.json');

/**
 * 列表模式 - 列出所有禁忌规则
 */
function listRules(kb: KnowledgeBase, verbose: boolean = false): void {
  const interactions = kb.getAllInteractions();

  if (interactions.length === 0) {
    console.log('知识库为空，未找到任何禁忌规则。');
    return;
  }

  console.log(`\n知识库共有 ${interactions.length} 条禁忌规则：\n`);

  if (verbose) {
    // 详细输出
    console.log('='.repeat(80));
    for (const interaction of interactions) {
      console.log(`\n【${interaction.id}】${interaction.drugName}`);
      if (interaction.aliases && interaction.aliases.length > 0) {
        console.log(`  别名: ${interaction.aliases.join(', ')}`);
      }
      console.log(`  禁忌食物分类: ${interaction.foodCategory}`);
      if (interaction.foodExamples) {
        console.log(`  禁忌食物示例: ${interaction.foodExamples.join(', ')}`);
      }
      if (interaction.nutrient) {
        console.log(`  相关营养素: ${interaction.nutrient}`);
      }
      console.log(`  风险等级: ${getRiskLevelText(interaction.riskLevel)}`);
      console.log(`  说明: ${interaction.description}`);
      console.log(`  建议: ${interaction.suggestion}`);
      if (interaction.mechanism) {
        console.log(`  机制: ${interaction.mechanism}`);
      }
      console.log('-'.repeat(80));
    }
  } else {
    // 简洁输出
    console.log('ID  | 药品名称                    | 禁忌食物分类         | 风险等级');
    console.log('-'.repeat(80));
    for (const interaction of interactions) {
      const id = interaction.id.padEnd(6);
      const drugName = interaction.drugName.substring(0, 24).padEnd(24);
      const foodCategory = interaction.foodCategory.substring(0, 20).padEnd(20);
      const riskLevel = getRiskLevelText(interaction.riskLevel);
      console.log(`${id} | ${drugName} | ${foodCategory} | ${riskLevel}`);
    }
  }
  console.log('');
}

/**
 * 搜索模式 - 按药品名搜索禁忌关系
 */
function searchRules(kb: KnowledgeBase, drugName: string): void {
  console.log(`\n搜索药品：「${drugName}」\n`);

  // 精确搜索
  const interaction = kb.findByDrugName(drugName);
  if (interaction) {
    console.log('【精确匹配】');
    printInteraction(interaction);
    console.log('');
    return;
  }

  // 模糊搜索
  const allInteractions = kb.getAllInteractions();
  const fuzzyMatches = allInteractions.filter(
    (i) =>
      i.drugName.includes(drugName) ||
      drugName.includes(i.drugName) ||
      (i.aliases && i.aliases.some((alias) => alias.toLowerCase().includes(drugName.toLowerCase())))
  );

  if (fuzzyMatches.length === 0) {
    console.log(`未找到与「${drugName}」相关的禁忌规则。`);
    console.log('\n提示：可以尝试使用 --add 命令添加新规则。');
    return;
  }

  console.log(`【模糊匹配】找到 ${fuzzyMatches.length} 条相关规则：\n`);
  for (const match of fuzzyMatches) {
    printInteraction(match);
    console.log('-'.repeat(60));
  }
}

/**
 * 添加模式 - 添加新禁忌规则
 */
function addRule(
  kb: KnowledgeBase,
  drugName: string,
  foodCategory: string,
  riskLevel: string
): void {
  // 验证风险等级
  if (!Object.values(RiskLevel).includes(riskLevel as RiskLevel)) {
    console.error(`错误：无效的风险等级「${riskLevel}」。有效值为：high, medium, low`);
    process.exit(1);
  }

  // 检查药品是否已存在
  const existing = kb.findByDrugName(drugName);
  if (existing) {
    console.error(`错误：药品「${drugName}」已在知识库中（ID: ${existing.id}）`);
    console.error('提示：可以使用 --delete 参数删除后重新添加');
    process.exit(1);
  }

  // 生成新ID
  const allInteractions = kb.getAllInteractions();
  const maxId = allInteractions.reduce((max, i) => {
    const num = parseInt(i.id.replace(/^\D+/g, ''), 10);
    return isNaN(num) ? max : Math.max(max, num);
  }, 0);
  const newId = `I${String(maxId + 1).padStart(4, '0')}`;

  // 创建新规则
  const newInteraction: DrugInteraction = {
    id: newId,
    drugName: drugName.trim(),
    foodCategory: foodCategory.trim(),
    riskLevel: riskLevel as RiskLevel,
    description: `人工添加的禁忌规则：${drugName} 与 ${foodCategory} 存在禁忌相互作用`,
    suggestion: `请遵医嘱调整饮食，或咨询医生/药师`,
  };

  // 添加到知识库
  kb.addInteraction(newInteraction);

  // 保存到文件
  saveKnowledgeBase(kb);

  console.log(`\n✓ 已成功添加禁忌规则：`);
  //  console.log(`  ID: ${newId}`);
  console.log(`  药品: ${drugName}`);
  console.log(`  禁忌食物: ${foodCategory}`);
  console.log(`  风险等级: ${getRiskLevelText(riskLevel as RiskLevel)}`);
  console.log('\n知识库已更新。');
}

/**
 * 删除模式 - 删除禁忌规则
 */
function deleteRule(kb: KnowledgeBase, drugName: string): void {
  const interaction = kb.findByDrugName(drugName);

  if (!interaction) {
    console.error(`错误：未找到药品「${drugName}」的禁忌规则`);
    process.exit(1);
  }

  console.log(`\n确定要删除以下禁忌规则吗？\n`);
  printInteraction(interaction);
  console.log('\n此操作不可恢复。');

  // 注意：这里简化了交互，实际使用时可以添加确认提示
  // 由于是CLI工具，我们假设调用者已经确认

  // 从知识库中移除
  const allInteractions = kb.getAllInteractions();
  const updatedInteractions = allInteractions.filter((i) => i.id !== interaction.id);

  // 重建索引
  const data: { interactions: DrugInteraction[] } = { interactions: updatedInteractions };
  fs.writeFileSync(INTERACTIONS_FILE, JSON.stringify(data, null, 2), 'utf-8');

  // 重新加载知识库
  const newKb = createKnowledgeBase(DATA_DIR);

  console.log(`\n✓ 已删除药品「${drugName}」的禁忌规则`);
  console.log(`  删除的规则ID: ${interaction.id}`);
}

/**
 * 导出模式 - 导出知识库为可读格式
 */
function exportRules(kb: KnowledgeBase, outputFile?: string): void {
  const interactions = kb.getAllInteractions();

  let content = '';
  content += '膳食-药品相互作用知识库\n';
  content += '='.repeat(60) + '\n';
  content += `导出时间: ${new Date().toLocaleString('zh-CN')}\n`;
  content += `规则总数: ${interactions.length}\n`;
  content += '='.repeat(60) + '\n\n';

  for (const interaction of interactions) {
    content += `【${interaction.id}】${interaction.drugName}\n`;
    if (interaction.aliases && interaction.aliases.length > 0) {
      content += `别名: ${interaction.aliases.join(', ')}\n`;
    }
    content += `禁忌食物: ${interaction.foodCategory}\n`;
    if (interaction.foodExamples) {
      content += `食物示例: ${interaction.foodExamples.join(', ')}\n`;
    }
    if (interaction.nutrient) {
      content += `相关营养素: ${interaction.nutrient}\n`;
    }
    content += `风险等级: ${getRiskLevelText(interaction.riskLevel)}\n`;
    content += `说明: ${interaction.description}\n`;
    content += `建议: ${interaction.suggestion}\n`;
    if (interaction.mechanism) {
      content += `机制: ${interaction.mechanism}\n`;
    }
    content += '\n' + '-'.repeat(60) + '\n\n';
  }

  if (outputFile) {
    fs.writeFileSync(outputFile, content, 'utf-8');
    console.log(`\n✓ 知识库已导出到: ${outputFile}`);
  } else {
    console.log(content);
  }
}

/**
 * 打印单条交互规则
 */
function printInteraction(interaction: DrugInteraction): void {
  console.log(`  ID: ${interaction.id}`);
  console.log(`  药品: ${interaction.drugName}`);
  if (interaction.aliases && interaction.aliases.length > 0) {
    console.log(`  别名: ${interaction.aliases.join(', ')}`);
  }
  console.log(`  禁忌食物分类: ${interaction.foodCategory}`);
  if (interaction.foodExamples) {
    console.log(`  禁忌食物示例: ${interaction.foodExamples.join(', ')}`);
  }
  if (interaction.nutrient) {
    console.log(`  相关营养素: ${interaction.nutrient}`);
  }
  console.log(`  风险等级: ${getRiskLevelText(interaction.riskLevel)}`);
  console.log(`  说明: ${interaction.description}`);
  console.log(`  建议: ${interaction.suggestion}`);
  if (interaction.mechanism) {
    console.log(`  机制: ${interaction.mechanism}`);
  }
}

/**
 * 获取风险等级中文描述
 */
function getRiskLevelText(level: RiskLevel): string {
  switch (level) {
    case RiskLevel.HIGH:
      return '高危 🔴';
    case RiskLevel.MEDIUM:
      return '中危 🟡';
    case RiskLevel.LOW:
      return '低危 🟢';
    default:
      return '未知';
  }
}

/**
 * 保存知识库到文件
 */
function saveKnowledgeBase(kb: KnowledgeBase): void {
  const interactions = kb.getAllInteractions();
  const data = { interactions };
  fs.writeFileSync(INTERACTIONS_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

/**
 * 统计信息
 */
function showStats(kb: KnowledgeBase): void {
  const interactions = kb.getAllInteractions();
  const highRisk = interactions.filter((i) => i.riskLevel === RiskLevel.HIGH).length;
  const mediumRisk = interactions.filter((i) => i.riskLevel === RiskLevel.MEDIUM).length;
  const lowRisk = interactions.filter((i) => i.riskLevel === RiskLevel.LOW).length;

  console.log('\n📊 知识库统计信息');
  console.log('='.repeat(40));
  console.log(`  规则总数: ${interactions.length}`);
  console.log(`  高危规则: ${highRisk}`);
  console.log(`  中危规则: ${mediumRisk}`);
  console.log(`  低危规则: ${lowRisk}`);
  console.log('='.repeat(40) + '\n');
}

// ==================== 食物营养成分数据库管理 ====================

/**
 * 获取食物维生素K等级中文描述
 */
function getVitaminKLevelText(level: 'high' | 'medium' | 'low' | 'none' | undefined): string {
  switch (level) {
    case 'high':
      return '高 🟢';
    case 'medium':
      return '中 🟡';
    case 'low':
      return '低 🔵';
    case 'none':
      return '无 ⚪';
    default:
      return '未知';
  }
}

/**
 * 列出所有食物营养数据
 */
function listNutrients(db: FoodNutrientDB, verbose: boolean = false): void {
  const foods = db.getAllFoods();

  if (foods.length === 0) {
    console.log('营养数据库为空，未找到任何食物数据。');
    return;
  }

  console.log(`\n营养数据库共有 ${foods.length} 条食物记录：\n`);

  if (verbose) {
    // 详细输出
    console.log('='.repeat(80));
    for (const food of foods) {
      console.log(`\n【${food.name}】`);
      if (food.aliases && food.aliases.length > 0) {
        console.log(`  别名: ${food.aliases.join(', ')}`);
      }
      console.log(`  分类: ${food.category}`);
      console.log(`  维生素K等级: ${getVitaminKLevelText(food.vitaminKLevel)}`);
      if (food.vitaminKug !== undefined) {
        console.log(`  维生素K含量: ${food.vitaminKug}μg/100g`);
      }
      if (food.otherNutrients) {
        const nutrients = Object.entries(food.otherNutrients)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
        console.log(`  其他营养素: ${nutrients}`);
      }
      if ((food as any).specialNote) {
        console.log(`  特别提示: ${(food as any).specialNote}`);
      }
      console.log('-'.repeat(80));
    }
  } else {
    // 简洁输出
    console.log('食物名称                    | 分类              | 维生素K等级');
    console.log('-'.repeat(80));
    for (const food of foods) {
      const name = food.name.substring(0, 24).padEnd(24);
      const category = food.category.substring(0, 16).padEnd(16);
      const vkLevel = getVitaminKLevelText(food.vitaminKLevel);
      console.log(`${name} | ${category} | ${vkLevel}`);
    }
  }
  console.log('');
}

/**
 * 搜索食物营养数据
 */
function searchNutrients(db: FoodNutrientDB, keyword: string): void {
  console.log(`\n搜索食物：「${keyword}」\n`);

  const results = db.search(keyword);

  if (results.length === 0) {
    console.log(`未找到与「${keyword}」相关的食物数据。`);
    console.log('\n提示：可以尝试使用 --nutrient add 命令添加新数据。');
    return;
  }

  console.log(`找到 ${results.length} 条相关食物数据：\n`);
  for (const food of results) {
    console.log(`【${food.name}】`);
    if (food.aliases && food.aliases.length > 0) {
      console.log(`  别名: ${food.aliases.join(', ')}`);
    }
    console.log(`  分类: ${food.category}`);
    console.log(`  维生素K等级: ${getVitaminKLevelText(food.vitaminKLevel)}`);
    if (food.vitaminKug !== undefined) {
      console.log(`  维生素K含量: ${food.vitaminKug}μg/100g`);
    }
    if (food.otherNutrients) {
      const nutrients = Object.entries(food.otherNutrients)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      console.log(`  其他营养素: ${nutrients}`);
    }
    console.log('-'.repeat(60));
  }
}

/**
 * 添加食物营养数据
 */
function addNutrient(
  db: FoodNutrientDB,
  name: string,
  vitaminKLevel: string,
  category: string,
  vitaminKug?: string,
  aliases?: string
): void {
  // 验证维生素K等级
  const validLevels = ['high', 'medium', 'low', 'none'];
  if (!validLevels.includes(vitaminKLevel)) {
    console.error(
      `错误：无效的维生素K等级「${vitaminKLevel}」。有效值为：${validLevels.join(', ')}`
    );
    process.exit(1);
  }

  // 检查食物是否已存在
  const existing = db.findByName(name);
  if (existing) {
    console.error(`错误：食物「${name}」已在营养数据库中`);
    console.error(`提示：可以使用 --nutrient update 命令更新现有数据`);
    process.exit(1);
  }

  // 创建新食物数据
  const newFood: FoodNutrient = {
    name: name.trim(),
    vitaminKLevel: vitaminKLevel as 'high' | 'medium' | 'low' | 'none',
    category: category.trim(),
  };

  if (vitaminKug) {
    newFood.vitaminKug = parseFloat(vitaminKug);
  }

  if (aliases) {
    newFood.aliases = aliases.split(',').map((s) => s.trim());
  }

  // 添加到数据库
  db.addFood(newFood);

  // 保存到文件
  db.saveToFile(NUTRIENT_FILE);

  console.log(`\n✓ 已成功添加食物营养数据：`);
  console.log(`  食物名称: ${name}`);
  console.log(`  分类: ${category}`);
  console.log(`  维生素K等级: ${getVitaminKLevelText(vitaminKLevel as any)}`);
  if (vitaminKug) {
    console.log(`  维生素K含量: ${vitaminKug}μg/100g`);
  }
  console.log('\n营养数据库已更新。');
}

/**
 * 更新食物营养数据
 */
function updateNutrient(
  db: FoodNutrientDB,
  name: string,
  vitaminKLevel?: string,
  category?: string,
  vitaminKug?: string,
  aliases?: string
): void {
  const existing = db.findByName(name);
  if (!existing) {
    console.error(`错误：未找到食物「${name}」的营养数据`);
    console.error('提示：可以使用 --nutrient add 命令添加新数据');
    process.exit(1);
  }

  // 更新字段
  if (vitaminKLevel) {
    const validLevels = ['high', 'medium', 'low', 'none'];
    if (!validLevels.includes(vitaminKLevel)) {
      console.error(
        `错误：无效的维生素K等级「${vitaminKLevel}」。有效值为：${validLevels.join(', ')}`
      );
      process.exit(1);
    }
    existing.vitaminKLevel = vitaminKLevel as any;
  }

  if (category) {
    existing.category = category.trim();
  }

  if (vitaminKug !== undefined) {
    existing.vitaminKug = parseFloat(vitaminKug);
  }

  if (aliases !== undefined) {
    existing.aliases = aliases.split(',').map((s) => s.trim());
  }

  // 重新添加到索引（更新引用）
  db.addFood(existing);

  // 保存到文件
  db.saveToFile(NUTRIENT_FILE);

  console.log(`\n✓ 已成功更新食物营养数据：`);
  console.log(`  食物名称: ${existing.name}`);
  console.log(`  分类: ${existing.category}`);
  console.log(`  维生素K等级: ${getVitaminKLevelText(existing.vitaminKLevel)}`);
  if (existing.vitaminKug !== undefined) {
    console.log(`  维生素K含量: ${existing.vitaminKug}μg/100g`);
  }
  console.log('\n营养数据库已更新。');
}

/**
 * 删除食物营养数据
 */
function deleteNutrient(db: FoodNutrientDB, name: string): void {
  const existing = db.findByName(name);

  if (!existing) {
    console.error(`错误：未找到食物「${name}」的营养数据`);
    process.exit(1);
  }

  console.log(`\n确定要删除以下食物营养数据吗？\n`);
  console.log(`  食物名称: ${existing.name}`);
  console.log(`  分类: ${existing.category}`);
  console.log(`  维生素K等级: ${getVitaminKLevelText(existing.vitaminKLevel)}`);
  console.log('\n此操作不可恢复。');

  // 使用 removeFood 方法删除
  db.removeFood(name);

  // 保存到文件
  db.saveToFile(NUTRIENT_FILE);

  console.log(`\n✓ 已删除食物「${name}」的营养数据`);
}

/**
 * 显示营养数据库统计信息
 */
function showNutrientStats(db: FoodNutrientDB): void {
  const foods = db.getAllFoods();
  const highVK = foods.filter((f) => f.vitaminKLevel === 'high').length;
  const mediumVK = foods.filter((f) => f.vitaminKLevel === 'medium').length;
  const lowVK = foods.filter((f) => f.vitaminKLevel === 'low').length;
  const noneVK = foods.filter((f) => f.vitaminKLevel === 'none').length;
  const categories = db.getAllCategories();

  console.log('\n📊 营养数据库统计信息');
  console.log('='.repeat(40));
  console.log(`  食物总数: ${foods.length}`);
  console.log(`  高维生素K: ${highVK}`);
  console.log(`  中维生素K: ${mediumVK}`);
  console.log(`  低维生素K: ${lowVK}`);
  console.log(`  无维生素K: ${noneVK}`);
  console.log(`  分类数: ${categories.length}`);
  console.log(`  分类列表: ${categories.join(', ')}`);
  console.log('='.repeat(40) + '\n');
}

/**
 * 导出营养数据库为可读格式
 */
function exportNutrients(db: FoodNutrientDB, outputFile?: string): void {
  const foods = db.getAllFoods();

  let content = '';
  content += '食物营养成分数据库\n';
  content += '='.repeat(60) + '\n';
  content += `导出时间: ${new Date().toLocaleString('zh-CN')}\n`;
  content += `食物总数: ${foods.length}\n`;
  content += '='.repeat(60) + '\n\n';

  for (const food of foods) {
    content += `【${food.name}】\n`;
    if (food.aliases && food.aliases.length > 0) {
      content += `别名: ${food.aliases.join(', ')}\n`;
    }
    content += `分类: ${food.category}\n`;
    content += `维生素K等级: ${getVitaminKLevelText(food.vitaminKLevel)}\n`;
    if (food.vitaminKug !== undefined) {
      content += `维生素K含量: ${food.vitaminKug}μg/100g\n`;
    }
    if (food.otherNutrients) {
      const nutrients = Object.entries(food.otherNutrients)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      content += `其他营养素: ${nutrients}\n`;
    }
    content += '\n' + '-'.repeat(60) + '\n\n';
  }

  if (outputFile) {
    fs.writeFileSync(outputFile, content, 'utf-8');
    console.log(`\n✓ 营养数据库已导出到: ${outputFile}`);
  } else {
    console.log(content);
  }
}

/**
 * 主程序
 */
function main(): void {
  const program = new Command();

  program
    .name('fdi knowledge')
    .description('知识库管理工具 - 查询、添加、删除禁忌规则')
    .version('1.0.0');

  // 列出所有规则
  program
    .command('list')
    .description('列出所有禁忌规则')
    .option('-v, --verbose', '详细输出模式')
    .action((options) => {
      const kb = createKnowledgeBase(DATA_DIR);
      listRules(kb, options.verbose);
    });

  // 搜索规则
  program
    .command('search <drugName>')
    .description('搜索特定药品的禁忌关系')
    .action((drugName) => {
      const kb = createKnowledgeBase(DATA_DIR);
      searchRules(kb, drugName);
    });

  // 添加规则
  program
    .command('add')
    .description('添加新禁忌规则')
    .requiredOption('-d, --drug <name>', '药品通用名')
    .requiredOption('-f, --food <category>', '禁忌食物分类')
    .requiredOption('-r, --risk <level>', '风险等级 (high/medium/low)')
    .action((options) => {
      const kb = createKnowledgeBase(DATA_DIR);
      addRule(kb, options.drug, options.food, options.risk);
    });

  // 删除规则
  program
    .command('delete <drugName>')
    .description('删除指定药品的禁忌规则')
    .action((drugName) => {
      const kb = createKnowledgeBase(DATA_DIR);
      deleteRule(kb, drugName);
    });

  // 导出规则
  program
    .command('export [outputFile]')
    .description('将知识库导出为可读格式（可选：指定输出文件）')
    .action((outputFile) => {
      const kb = createKnowledgeBase(DATA_DIR);
      exportRules(kb, outputFile);
    });

  // 统计信息
  program
    .command('stats')
    .description('显示知识库统计信息')
    .action(() => {
      const kb = createKnowledgeBase(DATA_DIR);
      showStats(kb);
    });

  // 默认命令 - 显示帮助
  program.action(() => {
    program.help();
  });

  // ==================== 食物营养成分数据库管理子命令 ====================
  const nutrientProgram = program
    .command('nutrient')
    .description('食物营养成分数据库管理 - 查询、添加、更新、删除食物营养数据');

  // 列出所有食物营养数据
  nutrientProgram
    .command('list')
    .description('列出所有食物营养数据')
    .option('-v, --verbose', '详细输出模式')
    .action((options) => {
      const db = createFoodNutrientDB(DATA_DIR);
      listNutrients(db, options.verbose);
    });

  // 搜索食物营养数据
  nutrientProgram
    .command('search <keyword>')
    .description('搜索食物营养数据')
    .action((keyword) => {
      const db = createFoodNutrientDB(DATA_DIR);
      searchNutrients(db, keyword);
    });

  // 添加食物营养数据
  nutrientProgram
    .command('add')
    .description('添加新食物营养数据')
    .requiredOption('-n, --name <name>', '食物名称')
    .requiredOption('-l, --level <level>', '维生素K等级 (high/medium/low/none)')
    .requiredOption('-c, --category <category>', '食物分类')
    .option('-k, --vitamin-k <ug>', '维生素K含量(μg/100g)')
    .option('-a, --aliases <aliases>', '别名(逗号分隔)')
    .action((options) => {
      const db = createFoodNutrientDB(DATA_DIR);
      addNutrient(
        db,
        options.name,
        options.level,
        options.category,
        options.vitaminK,
        options.aliases
      );
    });

  // 更新食物营养数据
  nutrientProgram
    .command('update')
    .description('更新现有食物营养数据')
    .requiredOption('-n, --name <name>', '食物名称')
    .option('-l, --level <level>', '维生素K等级 (high/medium/low/none)')
    .option('-c, --category <category>', '食物分类')
    .option('-k, --vitamin-k <ug>', '维生素K含量(μg/100g)')
    .option('-a, --aliases <aliases>', '别名(逗号分隔)')
    .action((options) => {
      const db = createFoodNutrientDB(DATA_DIR);
      updateNutrient(
        db,
        options.name,
        options.level,
        options.category,
        options.vitaminK,
        options.aliases
      );
    });

  // 删除食物营养数据
  nutrientProgram
    .command('delete <name>')
    .description('删除食物营养数据')
    .action((name) => {
      const db = createFoodNutrientDB(DATA_DIR);
      deleteNutrient(db, name);
    });

  // 营养数据库统计
  nutrientProgram
    .command('stats')
    .description('显示营养数据库统计信息')
    .action(() => {
      const db = createFoodNutrientDB(DATA_DIR);
      showNutrientStats(db);
    });

  // 导出营养数据库
  nutrientProgram
    .command('export [outputFile]')
    .description('将营养数据库导出为可读格式（可选：指定输出文件）')
    .action((outputFile) => {
      const db = createFoodNutrientDB(DATA_DIR);
      exportNutrients(db, outputFile);
    });

  program.parse(process.argv);
}

// 运行
main();
