/** Visual harness: the real TodoPort over an in-memory service. Query: ?w=340&dark&lang=zh-Hans&open=<task>&aiFail */
import { createRoot } from 'react-dom/client';
import { pluginApi, setTestScope } from '../test-host-sdk/client';
import { preview, record } from './http';
import TodoPort from '../../src/TodoPort';
import type { Task } from '../../src/types';

const params = new URLSearchParams(location.search);
localStorage.setItem('pipedreams.displayLanguage', params.get('lang') || 'en');
setTestScope('preview');
const today = (() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; })();
const zh = params.get('lang')?.startsWith('zh');
const t = (en: string, cn: string) => zh ? cn : en;
const task = (id: string, text: string, extra: Partial<Task> = {}): Task => ({ id, text, status: 'todo', subtasks: [], ...extra });
const tasks: Task[] = [
  task('pricing', t('Ship the pricing page', '上线定价页面'), { finish: { doneWhen: t('Live on the site and linked from the header.', '页面已上线，并可从页眉进入。'), brief: {
    outcome: t('Visitors can compare plans without contacting sales.', '访客无需联系销售即可比较方案。'),
    deliverable: t('A published pricing page with three plans, a comparison table and an FAQ that answers the questions sales hears most often', '已发布的定价页面，包含三个方案、对比表，以及回答销售最常听到问题的常见问题解答'),
    inputs: [{ id: 'i1', text: t('Final plan prices', '最终方案价格'), done: true }, { id: 'i2', text: t('Legal copy for refunds', '退款的法律文案'), done: true }],
    dependsOn: ['feedback'] } } }),
  task('launch', t('Write the launch announcement', '撰写发布公告'), { finish: { doneWhen: t('Approved by marketing.', '市场部已批准。'), brief: {
    deliverable: t('Blog post draft', '博客文章草稿'),
    inputs: [{ id: 'l1', text: t('Screenshots of the new plans', '新方案的截图'), done: true }, { id: 'l2', text: t('Customer quote', '客户引言'), done: false }] } } }),
  task('demo', t('Record the demo video', '录制演示视频'), { finish: { doneWhen: t('Uploaded and embedded on the page.', '已上传并嵌入页面。'), brief: {
    deliverable: t('Two-minute walkthrough', '两分钟演示'), dependsOn: ['launch', 'feedback', 'missing-task'] } } }),
  task('hiring', t('Draft the Q1 hiring plan', '起草第一季度招聘计划')),
  task('docs', t('Update the docs site', '更新文档网站'), { finish: { doneWhen: t('Docs build passes.', '文档构建通过。'), brief: { deliverable: t('Updated guides', '更新后的指南') } } }),
  task('feedback', t('Collect pricing feedback', '收集定价反馈'), { status: 'done' }),
];
preview.days.set(today, { date: today, tasks, revision: 1 });
for (const item of tasks) preview.revisions.set(item.id, 1);
preview.ai.fail = params.has('aiFail');
for (const id of ['pricing', 'launch', 'demo', 'hiring']) localStorage.setItem(`diane:todo-workspace:v1:preview:${id}`, JSON.stringify({ project_id: 'site', root: '/work/site' }));

Object.assign(pluginApi, {
  settings: async () => ({ enabled: true }),
  projects: async () => ({ projects: [{ id: 'site', name: t('Website', '网站'), root: '/work/site' }], active_project_id: 'site' }),
  workflows: async () => ({ items: [] }),
  refreshPreparations: async () => ({ queued: 0, scope: 'preview' }),
  preparation: async (id: string) => ({ state: 'ready', task_revision: record(id).revision, project_id: 'none', workspace_root: '/nowhere', fingerprint: 'f', _scope: 'preview' }),
  run: async () => { throw new Error('Preview does not run tasks'); },
  todoAction: async () => ({}),
});

const host = document.createElement('div');
host.className = 'preview-host';
if (params.has('dark')) host.dataset.dark = '';
const pane = document.createElement('div');
pane.className = 'preview-pane';
pane.style.width = (params.get('w') || '460') + 'px';
host.append(pane); document.getElementById('root')!.append(host);
document.documentElement.lang = params.get('lang') || 'en';
createRoot(pane).render(<TodoPort active />);
