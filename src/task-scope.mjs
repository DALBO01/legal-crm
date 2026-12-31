// The input is an ACL-filtered snapshot. Team views additionally stay inside
// matters shared with this advocate and never include a lawyer's personal tasks.
export function tasksForScope(snapshot, scope = 'mine') {
  const actor = snapshot.actor.id,
    tasks = snapshot.tasks || [];
  if (scope === 'mine') return tasks.filter((t) => t.assigneeId === actor);
  if (scope === 'all') return tasks;
  const leader = snapshot.actor.role === 'leader' || snapshot.permissions?.canConfigure === true;
  if (!leader) return tasks.filter((t) => t.assigneeId === actor);
  const lawyers = new Set(
    snapshot.users
      .filter((u) => u.active !== false && u.role === 'lawyer' && u.id !== actor)
      .map((u) => u.id),
  );
  if (scope !== 'team' && !lawyers.has(scope)) return [];
  const matters = new Map(
    snapshot.matters.filter((m) => m.memberIds.includes(actor)).map((m) => [m.id, m]),
  );
  return tasks.filter((t) => {
    const m = matters.get(t.matterId);
    return (
      m &&
      lawyers.has(t.assigneeId) &&
      m.memberIds.includes(t.assigneeId) &&
      (scope === 'team' || t.assigneeId === scope)
    );
  });
}
