// 測試用：在暫存目錄組一份最小的 content/ 樹
import { mkdtemp, mkdir, writeFile, cp } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

export async function makeSite(files) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ac-test-'));
  const base = {
    'content/site.yaml': [
      'title: 測試站',
      'description: 測試用網站',
      'url: https://example.test',
      'categories:',
      '  - id: linux',
      '    name: Linux',
      '    icon: terminal',
      '  - id: net',
      '    name: 網路',
    ].join('\n'),
  };
  for (const [rel, content] of Object.entries({ ...base, ...files })) {
    const f = path.join(root, rel);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  }
  return root;
}

export function course(id, { status = 'published', category = 'linux', units = ['intro'], title = `課程 ${id}` } = {}) {
  return {
    [`content/courses/${id}/course.yaml`]: [
      `title: ${title}`,
      'summary: 一門測試課程',
      `category: ${category}`,
      'level: 入門',
      `status: ${status}`,
      'updated: 2026-12-10',
      'chapters:',
      '  - id: ch1',
      '    title: 第一章',
      `    units: [${units.join(', ')}]`,
    ].join('\n'),
  };
}

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
