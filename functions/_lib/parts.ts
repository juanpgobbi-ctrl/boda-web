// Which parts of the reply an invitation has sent, and what state each one is in.
import { currentPhase, type Env } from './http';
import { invitedParts, partState, type HouseholdRow, type Part } from './validate';

export async function loadParts(id: number, h: HouseholdRow, env: Env) {
  const [sent, reopened] = await Promise.all([
    env.DB.prepare('SELECT part, sent_at FROM reply_parts WHERE household_id = ?').bind(id).all<{ part: Part; sent_at: string }>(),
    env.DB.prepare('SELECT part FROM reopened_parts WHERE household_id = ?').bind(id).all<{ part: Part }>(),
  ]);
  const sentParts = sent.results.map((r) => r.part);
  const reopenedParts = reopened.results.map((r) => r.part);
  const phase = currentPhase(env);
  return invitedParts(h).map((part) => ({
    part,
    state: partState(part, h, sentParts, reopenedParts, phase),
    sentAt: sent.results.find((r) => r.part === part)?.sent_at ?? null,
  }));
}
