'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { area, serverProblems, type ServerProblem } from '@/content/account';
import { addServer, editServer, removeServer } from '@/app/client-area/actions';

const t = area.licences;
const longDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

export type ServerView = { id: string; label: string; ip: string; port: number; lastSeen: string | null };

const problemText = (problem?: ServerProblem) => (problem ? serverProblems[problem] : undefined);

/** One server's inputs: a name, an IP and a port. Shared by the add form and each edit form. */
function Fields({ prefix, server, disabled }: { prefix: string; server?: ServerView; disabled: boolean }) {
  return (
    <div className="server-fields">
      <label>{t.label}<input name="label" defaultValue={server?.label ?? ''} maxLength={40} disabled={disabled} /></label>
      <label>{t.ip}<input name="ip" defaultValue={server?.ip ?? ''} inputMode="text" required disabled={disabled} aria-describedby={`${prefix}-help`} /></label>
      <label>{t.port}<input name="port" type="number" min={1} max={65535} defaultValue={server?.port ?? 25565} required disabled={disabled} /></label>
    </div>
  );
}

const readForm = (form: HTMLFormElement) => {
  const data = new FormData(form);
  return { label: String(data.get('label') ?? ''), ip: String(data.get('ip') ?? ''), port: String(data.get('port') ?? '') };
};

/** Lets a customer add, edit and remove the servers one licence may run on, up to its limit. */
export function LicenceServers({ licenceId, limit, servers }: { licenceId: string; limit: number; servers: ServerView[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [problem, setProblem] = useState<Partial<Record<string, ServerProblem>>>({});
  const [busy, start] = useTransition();
  const full = servers.length >= limit;

  const run = (where: string, action: () => Promise<{ problem?: ServerProblem }>, done?: () => void) =>
    start(async () => {
      const result = await action().catch(() => ({ problem: 'failed' as ServerProblem }));
      setProblem((was) => ({ ...was, [where]: result.problem }));
      if (!result.problem) {
        done?.();
        router.refresh();
      }
    });

  return (
    <div className="servers">
      <ul className="server-list">
        {servers.map((server) => (
          <li key={server.id}>
            {editing === server.id ? (
              <form
                className="server-edit"
                onSubmit={(event) => {
                  event.preventDefault();
                  const fields = readForm(event.currentTarget);
                  run(server.id, () => editServer(server.id, fields), () => setEditing(null));
                }}
              >
                <Fields prefix={`edit-${server.id}`} server={server} disabled={busy} />
                <div className="server-buttons">
                  <button type="submit" className="button small" disabled={busy}>{busy ? t.saving : t.save}</button>
                  <button type="button" className="button quiet small" disabled={busy} onClick={() => { setEditing(null); setProblem((w) => ({ ...w, [server.id]: undefined })); }}>Cancel</button>
                </div>
              </form>
            ) : (
              <div className="server-row">
                <div>
                  {server.label && <strong>{server.label}</strong>}
                  <code>{server.ip}:{server.port}</code>
                  <span className="server-seen">{t.lastSeen}: {server.lastSeen ? longDate.format(new Date(server.lastSeen)) : t.never}</span>
                </div>
                <div className="server-buttons">
                  <button type="button" className="button quiet small" disabled={busy} onClick={() => { setEditing(server.id); setProblem((w) => ({ ...w, [server.id]: undefined })); }}>Edit</button>
                  <button type="button" className="button quiet small" disabled={busy} onClick={() => run(server.id, () => removeServer(server.id))}>{busy ? t.removing : t.remove}</button>
                </div>
              </div>
            )}
            {problemText(problem[server.id]) && <p className="field-error" role="alert">{problemText(problem[server.id])}</p>}
          </li>
        ))}
      </ul>

      {full ? (
        <p className="server-full">{t.full}</p>
      ) : (
        <form
          className="server-add"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const fields = readForm(form);
            run('add', () => addServer(licenceId, fields), () => form.reset());
          }}
        >
          <Fields prefix="add" disabled={busy} />
          <p id="add-help" className="server-help">The port is your Minecraft server port, usually 25565.</p>
          <button type="submit" className="button small" disabled={busy}>{busy ? t.adding : t.add}</button>
          {problemText(problem.add) && <p className="field-error" role="alert">{problemText(problem.add)}</p>}
        </form>
      )}
    </div>
  );
}
