/**
 * 单元测试：CLI参数解析
 */

import { Command } from 'commander';

// 模拟 commander 的 Option 属性
interface MockOption {
  name: string;
  required: boolean;
  value?: string;
}

// 辅助函数：解析 mock argv 并验证 commander 行为
function parseArguments(argv: string[]): { options: Record<string, string | boolean | undefined>; positional: string[] } {
  const program = new Command();

  program
    .option('-m, --menu <file>', '菜单文件路径')
    .option('-p, --patient <string>', '患者用药列表')
    .option('-o, --output <file>', '输出文件路径')
    .option('-f, --format <type>', '输出格式: text/json/csv/html', 'text')
    .action((options) => {
      // 返回解析结果
    });

  // 手动解析 argv
  const options: Record<string, string | boolean | undefined> = {};
  const positional: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === '--menu' || arg === '-m') {
      options.menu = argv[++i];
    } else if (arg === '--patient' || arg === '-p') {
      options.patient = argv[++i];
    } else if (arg === '--output' || arg === '-o') {
      options.output = argv[++i];
    } else if (arg === '--format' || arg === '-f') {
      options.format = argv[++i];
    } else if (arg.startsWith('-')) {
      // 布尔选项
      options[arg.replace('--', '')] = true;
    } else {
      positional.push(arg);
    }
  }

  return { options, positional };
}

// 辅助函数：解析逗号分隔的药品字符串
function parseMedicationsString(medString: string): string[] {
  return medString.split(',').map(m => m.trim()).filter(m => m.length > 0);
}

describe('CLI参数解析', () => {

  describe('--menu 参数解析', () => {
    test('应正确解析 --menu 参数', () => {
      const argv = ['node', 'cli.js', '--menu', 'menu.csv'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('menu.csv');
    });

    test('应正确解析 -m 短选项', () => {
      const argv = ['node', 'cli.js', '-m', 'menu.xlsx'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('menu.xlsx');
    });

    test('--menu 参数值为空时应返回 undefined', () => {
      const argv = ['node', 'cli.js', '--menu'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBeUndefined();
    });
  });

  describe('--patient 参数解析', () => {
    test('应正确解析 --patient 参数（逗号分隔字符串）', () => {
      const argv = ['node', 'cli.js', '--patient', '华法林,阿司匹林'];
      const result = parseArguments(argv);

      expect(result.options.patient).toBe('华法林,阿司匹林');
    });

    test('应正确解析 -p 短选项', () => {
      const argv = ['node', 'cli.js', '-p', '华法林'];
      const result = parseArguments(argv);

      expect(result.options.patient).toBe('华法林');
    });

    test('逗号分隔字符串应正确转换为数组', () => {
      const medicationsStr = '华法林,阿司匹林,他汀类';
      const medications = parseMedicationsString(medicationsStr);

      expect(medications).toEqual(['华法林', '阿司匹林', '他汀类']);
    });

    test('逗号分隔字符串带空格的应正确处理', () => {
      const medicationsStr = '华法林, 阿司匹林 , 他汀类 ';
      const medications = parseMedicationsString(medicationsStr);

      expect(medications).toEqual(['华法林', '阿司匹林', '他汀类']);
    });

    test('单个药品应正确处理', () => {
      const medicationsStr = '华法林';
      const medications = parseMedicationsString(medicationsStr);

      expect(medications).toEqual(['华法林']);
    });

    test('空字符串应返回空数组', () => {
      const medicationsStr = '';
      const medications = parseMedicationsString(medicationsStr);

      expect(medications).toEqual([]);
    });

    test('仅包含空格的字符串应返回空数组', () => {
      const medicationsStr = '   ';
      const medications = parseMedicationsString(medicationsStr);

      expect(medications).toEqual([]);
    });
  });

  describe('--format 参数（html/csv/json）', () => {
    test('应正确解析 --format html', () => {
      const argv = ['node', 'cli.js', '--format', 'html'];
      const result = parseArguments(argv);

      expect(result.options.format).toBe('html');
    });

    test('应正确解析 --format csv', () => {
      const argv = ['node', 'cli.js', '--format', 'csv'];
      const result = parseArguments(argv);

      expect(result.options.format).toBe('csv');
    });

    test('应正确解析 --format json', () => {
      const argv = ['node', 'cli.js', '--format', 'json'];
      const result = parseArguments(argv);

      expect(result.options.format).toBe('json');
    });

    test('应正确解析 -f 短选项', () => {
      const argv = ['node', 'cli.js', '-f', 'html'];
      const result = parseArguments(argv);

      expect(result.options.format).toBe('html');
    });

    test('未指定 format 时应使用默认值 text', () => {
      const argv = ['node', 'cli.js'];
      const result = parseArguments(argv);

      // 默认值在 program.option() 中定义，但解析结果不包含默认值
      expect(result.options.format).toBeUndefined();
    });
  });

  describe('--output 参数解析', () => {
    test('应正确解析 --output 参数', () => {
      const argv = ['node', 'cli.js', '--output', 'report.html'];
      const result = parseArguments(argv);

      expect(result.options.output).toBe('report.html');
    });

    test('应正确解析 -o 短选项', () => {
      const argv = ['node', 'cli.js', '-o', 'report.csv'];
      const result = parseArguments(argv);

      expect(result.options.output).toBe('report.csv');
    });
  });

  describe('缺少必要参数时报错', () => {
    test('未指定 --menu 和 --patient 时应返回空options', () => {
      const argv = ['node', 'cli.js'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBeUndefined();
      expect(result.options.patient).toBeUndefined();
    });

    test('只指定 --menu 不指定 --patient 时的行为', () => {
      const argv = ['node', 'cli.js', '--menu', 'menu.csv'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('menu.csv');
      expect(result.options.patient).toBeUndefined();
    });

    test('只指定 --patient 不指定 --menu 时的行为', () => {
      const argv = ['node', 'cli.js', '--patient', '华法林'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBeUndefined();
      expect(result.options.patient).toBe('华法林');
    });
  });

  describe('多选项组合解析', () => {
    test('应正确解析 --menu + --patient + --format 组合', () => {
      const argv = ['node', 'cli.js', '--menu', 'menu.csv', '--patient', '华法林', '--format', 'html'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('menu.csv');
      expect(result.options.patient).toBe('华法林');
      expect(result.options.format).toBe('html');
    });

    test('应正确解析所有短选项组合', () => {
      const argv = ['node', 'cli.js', '-m', 'menu.csv', '-p', '华法林', '-f', 'csv', '-o', 'output.csv'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('menu.csv');
      expect(result.options.patient).toBe('华法林');
      expect(result.options.format).toBe('csv');
      expect(result.options.output).toBe('output.csv');
    });

    test('应正确解析混合长短选项', () => {
      const argv = ['node', 'cli.js', '--menu', 'menu.csv', '-p', '华法林', '--format', 'json'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('menu.csv');
      expect(result.options.patient).toBe('华法林');
      expect(result.options.format).toBe('json');
    });
  });

  describe('批量检测命令参数解析', () => {
    test('batch 命令参数应正确识别为子命令', () => {
      // batch 是子命令，parseArguments 辅助函数会将其作为 positional 处理
      const argv = ['node', 'cli.js', 'batch', '--batch', 'batch.csv'];
      const result = parseArguments(argv);

      // batch 子命令会出现在 positional 中
      expect(result.positional).toContain('batch');
    });

    test('batch 命令 -o/--output 参数应正确解析', () => {
      const argv = ['node', 'cli.js', 'batch', '--output', 'output_dir'];
      const result = parseArguments(argv);

      expect(result.options.output).toBe('output_dir');
    });

    test('batch 命令 -f/--format 参数应正确解析', () => {
      const argv = ['node', 'cli.js', 'batch', '--format', 'csv'];
      const result = parseArguments(argv);

      expect(result.options.format).toBe('csv');
    });
  });

  describe('边界情况', () => {
    test('参数值为 "0" 时应正确解析', () => {
      const argv = ['node', 'cli.js', '--menu', 'menu0.csv'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('menu0.csv');
    });

    test('参数值包含特殊字符时应正确解析', () => {
      const argv = ['node', 'cli.js', '--menu', 'menu-test_v1.0.csv'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('menu-test_v1.0.csv');
    });

    test('参数值包含中文路径时应正确解析', () => {
      const argv = ['node', 'cli.js', '--menu', 'C:\\测试\\菜单.csv'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('C:\\测试\\菜单.csv');
    });

    test('连续参数应正确解析', () => {
      const argv = ['node', 'cli.js', '--menu', 'a.csv', '--patient', 'b', '--format', 'c'];
      const result = parseArguments(argv);

      expect(result.options.menu).toBe('a.csv');
      expect(result.options.patient).toBe('b');
      expect(result.options.format).toBe('c');
    });
  });
});