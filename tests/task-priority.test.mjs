import { initialize } from './fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execute, snapshot } from '../src/core.mjs';
const data = {
  title: 'Перевірити матеріали',
  matterId: 'matter-1',
  assigneeId: 'lawyer-1',
  due: '2026-10-05',
};
const save = (s, actor, data, id) => execute(s, actor, { type: 'save', table: 'tasks', data, id });
test('new tasks start planned automatically; lawyers set own priority and leaders set assigned priority', () => {
  const original = initialize(true);
  let s = save(original, 'lawyer-1', { ...data, status: 'Виконано' });
  const own = s.tasks.at(-1);
  assert.equal(own.status, 'Заплановано');
  assert.equal(own.priority, 'Звичайний');
  const urgent = save(original, 'lawyer-1', { ...data, priority: 'Терміновий' });
  assert.equal(urgent.tasks.at(-1).priority, 'Терміновий');
  assert.equal(
    save(urgent, 'lawyer-1', { priority: 'Високий' }, urgent.tasks.at(-1).id).tasks.at(-1).priority,
    'Високий',
  );
  assert.throws(() => save(original, 'lawyer-1', { ...data, assigneeId: 'lead-1' }), /лише для себе/);
  s = save(s, 'lead-1', { ...data, priority: 'Терміновий' });
  const assigned = s.tasks.at(-1);
  assert.equal(assigned.status, 'Заплановано');
  assert.equal(snapshot(s, 'lawyer-1').tasks.find((t) => t.id === assigned.id).priority, 'Терміновий');
  assert.throws(() => save(s, 'lawyer-1', { priority: 'Звичайний' }, assigned.id), /керівник/);
  s = save(s, 'lawyer-1', { title: 'Оновлений опис' }, assigned.id);
  assert.equal(s.tasks.at(-1).priority, 'Терміновий');
  assert.equal(s.tasks.at(-1).status, 'Заплановано');
  s = save(s, 'lawyer-1', { status: 'Виконано' }, assigned.id);
  assert.equal(s.tasks.at(-1).status, 'Виконано');
  assert.equal(s.tasks.at(-1).priority, 'Терміновий');
  s = save(s, 'lead-1', { priority: 'Високий' }, assigned.id);
  assert.equal(s.tasks.at(-1).priority, 'Високий');
  assert.equal(s.tasks.at(-1).status, 'Виконано');
  assert.throws(() => save(s, 'lead-1', { priority: 'Невідомий' }, assigned.id), /Оберіть пріоритет/);
  assert.throws(
    () => save(s, 'reception', { priority: 'Високий' }, assigned.id),
    (e) => e.code === 'ACCESS',
  );
});
test('legacy tasks keep their progress and acquire the ordinary priority on edit', () => {
  const original = initialize(true),
    old = original.tasks.find((t) => t.id === 'task-1');
  assert.equal(old.priority, undefined);
  assert.equal(old.status, 'У роботі');
  const s = save(original, 'lawyer-1', { title: 'Перевірити старе завдання' }, old.id);
  assert.equal(s.tasks.find((t) => t.id === old.id).status, 'У роботі');
  assert.equal(s.tasks.find((t) => t.id === old.id).priority, 'Звичайний');
  assert.equal(original.tasks[0].priority, undefined);
});
test('templates use the same priority rules and plan every created task', () => {
  const original = initialize(true),
    command = {
      type: 'applyTemplate',
      data: {
        matterId: 'matter-1',
        templateId: 'template-1',
        assigneeId: 'lawyer-1',
        date: '2026-10-05',
        priority: 'Високий',
      },
    };
  assert.ok(
    execute(original, 'lawyer-1', command)
      .tasks.slice(original.tasks.length)
      .every((t) => t.priority === 'Високий'),
  );
  assert.throws(
    () => execute(original, 'lawyer-1', { ...command, data: { ...command.data, assigneeId: 'lead-1' } }),
    /лише для себе/,
  );
  let s = execute(original, 'lead-1', command);
  assert.ok(
    s.tasks
      .slice(original.tasks.length)
      .every((t) => t.priority === 'Високий' && t.status === 'Заплановано'),
  );
  s = execute(original, 'lawyer-1', { ...command, data: { ...command.data, priority: undefined } });
  assert.ok(s.tasks.slice(original.tasks.length).every((t) => t.priority === 'Звичайний'));
  assert.throws(
    () => execute(original, 'lead-1', { ...command, data: { ...command.data, priority: 'Хибний' } }),
    /Оберіть пріоритет/,
  );
});

test('completed bulk deletion is atomic, permission checked and recoverable', () => {
  let s = save(initialize(true), 'lawyer-1', data);
  const first = s.tasks.at(-1).id;
  s = save(s, 'lawyer-1', { ...data, title: 'Second' });
  const second = s.tasks.at(-1).id;
  s = save(s, 'lawyer-1', { status: 'Виконано' }, first);
  assert.throws(
    () => execute(s, 'lawyer-1', { type: 'removeCompletedTasks', data: { ids: [first, second] } }),
    /лише виконані/,
  );
  assert.ok(s.tasks.some((t) => t.id === first));
  assert.throws(
    () => execute(s, 'lawyer-2', { type: 'removeCompletedTasks', data: { ids: [first] } }),
    (e) => e.code === 'ACCESS',
  );
  assert.throws(
    () => execute(s, 'reception', { type: 'removeCompletedTasks', data: { ids: [first] } }),
    (e) => e.code === 'ACCESS',
  );
  assert.throws(() =>
    execute(s, 'lawyer-1', { type: 'removeCompletedTasks', data: { ids: [first, first] } }),
  );
  s = save(s, 'lawyer-1', { status: 'Виконано' }, second);
  s = execute(s, 'lawyer-1', { type: 'removeCompletedTasks', data: { ids: [first, second] } });
  assert.equal(
    s.tasks.some((t) => [first, second].includes(t.id)),
    false,
  );
  assert.equal(s.trash.filter((t) => [first, second].includes(t.record.id)).length, 2);
  s = execute(s, 'lawyer-1', { type: 'restore', id: s.trash.find((t) => t.record.id === first).id });
  assert.equal(s.tasks.find((t) => t.id === first).status, 'Виконано');
});
