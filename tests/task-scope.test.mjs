import { initialize } from './fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { snapshot } from '../src/core.mjs';
import { tasksForScope } from '../src/task-scope.mjs';

test('advocate starts with own tasks and team filters never mix other advocates or personal tasks', () => {
  const state = initialize(true);
  state.tasks.push(
    { id: 'mine', assigneeId: 'lead-1', creatorId: 'lead-1', title: 'Власне', status: 'Заплановано' },
    {
      id: 'private',
      assigneeId: 'lawyer-1',
      creatorId: 'lawyer-1',
      title: 'Особисте',
      status: 'Заплановано',
    },
    {
      id: 'shared',
      assigneeId: 'lawyer-2',
      creatorId: 'lead-1',
      matterId: 'matter-1',
      title: 'Спільна команда',
      status: 'Заплановано',
    },
  );
  state.matters[0].memberIds.push('lawyer-2');
  const view = snapshot(state, 'lead-1');
  assert.deepEqual(
    tasksForScope(view).map((t) => t.id),
    ['mine'],
  );
  assert.deepEqual(
    tasksForScope(view, 'team').map((t) => t.id),
    ['task-1', 'task-2', 'shared'],
  );
  assert.deepEqual(
    tasksForScope(view, 'lawyer-1').map((t) => t.id),
    ['task-1', 'task-2'],
  );
  assert.deepEqual(
    tasksForScope(view, 'lawyer-2').map((t) => t.id),
    ['shared'],
  );
  assert.deepEqual(tasksForScope(view, 'not-a-user'), []);
  // A lawyer removed from a matter cannot stay visible as a member of that team.
  view.matters[0].memberIds = view.matters[0].memberIds.filter((id) => id !== 'lawyer-2');
  assert.deepEqual(tasksForScope(view, 'lawyer-2'), []);
});

test('lawyer filters operate on the permitted snapshot and cannot enable leadership mode', () => {
  const view = snapshot(initialize(true), 'lawyer-1');
  assert.deepEqual(
    tasksForScope(view, 'mine').map((t) => t.id),
    ['task-1', 'task-2'],
  );
  assert.deepEqual(tasksForScope(view, 'team'), tasksForScope(view, 'mine'));
  assert.equal(tasksForScope(view, 'all'), view.tasks);
});
