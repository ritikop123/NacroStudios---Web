'use server';

import { isIP } from 'node:net';
import { revalidatePath } from 'next/cache';
import type { ServerProblem } from '@/content/account';
import { query } from '@/lib/db';
import { requireUser } from '@/lib/session';

export type ServerResult = { problem?: ServerProblem };

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const code = (error: unknown) => (error as { code?: string } | null)?.code;
const constraintOf = (error: unknown) => (error as { constraint?: string } | null)?.constraint;

/** A licence is only editable when it belongs to this account and is active. Returns its id, or null. */
async function ownActiveLicence(userId: string, licenceId: string): Promise<string | null> {
  if (!/^[1-9]\d{0,17}$/.test(licenceId)) return null;
  const [row] = await query<{ id: string; status: string }>(
    'select id::text, status from licences where id = $1 and user_id = $2', [licenceId, userId]);
  if (!row) return null;
  return row.status === 'active' ? row.id : '';
}

/** Adds one server (IP + port) to a licence the customer holds. */
export async function addServer(licenceId: string, typed: { label?: string; ip: string; port: string }): Promise<ServerResult> {
  const user = await requireUser();
  const label = text(typed?.label).trim();
  const ip = text(typed?.ip).trim();
  const port = Number.parseInt(text(typed?.port).trim(), 10);
  if (label.length > 40) return { problem: 'longLabel' };
  if (!isIP(ip)) return { problem: 'badIp' };
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { problem: 'badPort' };

  const id = await ownActiveLicence(user.id, licenceId);
  if (id === null) return { problem: 'notYours' };
  if (id === '') return { problem: 'locked' };
  try {
    await query('insert into licence_servers (licence_id, label, ip, port) values ($1, $2, $3::inet, $4)', [id, label, ip, port]);
  } catch (error) {
    if (constraintOf(error) === 'licence_server_limit') return { problem: 'full' };
    if (code(error) === '23505') return { problem: 'duplicate' };
    console.error('Add server failed:', error);
    return { problem: 'failed' };
  }
  revalidatePath('/client-area');
  return {};
}

/** Changes the name, IP or port of a server already on a licence. */
export async function editServer(serverId: string, typed: { label?: string; ip: string; port: string }): Promise<ServerResult> {
  const user = await requireUser();
  if (!/^[1-9]\d{0,17}$/.test(serverId)) return { problem: 'gone' };
  const label = text(typed?.label).trim();
  const ip = text(typed?.ip).trim();
  const port = Number.parseInt(text(typed?.port).trim(), 10);
  if (label.length > 40) return { problem: 'longLabel' };
  if (!isIP(ip)) return { problem: 'badIp' };
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { problem: 'badPort' };

  try {
    // One statement checks the owner and the licence's state, so a server can't be edited on
    // someone else's or a paused licence.
    const changed = await query(
      `update licence_servers s set label = $3, ip = $4::inet, port = $5
       from licences l where s.id = $1 and s.licence_id = l.id and l.user_id = $2 and l.status = 'active' returning s.id`,
      [serverId, user.id, label, ip, port]);
    if (!changed.length) {
      const [exists] = await query<{ status: string }>(
        'select l.status from licence_servers s join licences l on l.id = s.licence_id where s.id = $1 and l.user_id = $2', [serverId, user.id]);
      return { problem: exists ? 'locked' : 'gone' };
    }
  } catch (error) {
    if (code(error) === '23505') return { problem: 'duplicate' };
    console.error('Edit server failed:', error);
    return { problem: 'failed' };
  }
  revalidatePath('/client-area');
  return {};
}

/** Removes a server from a licence the customer holds. */
export async function removeServer(serverId: string): Promise<ServerResult> {
  const user = await requireUser();
  if (!/^[1-9]\d{0,17}$/.test(serverId)) return { problem: 'gone' };
  try {
    await query(
      `delete from licence_servers s using licences l
       where s.id = $1 and s.licence_id = l.id and l.user_id = $2 and l.status = 'active'`,
      [serverId, user.id]);
  } catch (error) {
    console.error('Remove server failed:', error);
    return { problem: 'failed' };
  }
  revalidatePath('/client-area');
  return {};
}
