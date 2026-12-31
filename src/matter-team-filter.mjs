// The input is already the actor's permitted snapshot. Filtering never grants access.
export function matterTeamLawyers(snapshot) {
  if (snapshot?.actor?.role !== 'leader' && !snapshot?.permissions?.canConfigure) return [];
  return snapshot.users
    .filter((u) => u.role === 'lawyer' && u.active !== false)
    .map((u) => ({ id: u.id, label: u.name.trim().split(/\s+/)[0], name: u.name }))
    .sort((a, b) => a.label.localeCompare(b.label, 'uk'));
}
export function mattersForTeamLawyer(matters, actorId, lawyerId) {
  return lawyerId
    ? matters.filter((m) => m.memberIds.includes(actorId) && m.memberIds.includes(lawyerId))
    : matters;
}
