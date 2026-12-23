'use client';

import { useState, type FormEvent } from 'react';
import { sampleLicences } from '@/content/site';
import { isIPv4, isPort } from '@/lib/address';

type Errors = { ip?: string; port?: string };

/** A working example of the licence screen. It runs on sample data and saves nothing. */
export function LicencePreview() {
  const [licences, setLicences] = useState(sampleLicences);
  const [selected, setSelected] = useState(sampleLicences[0].id);
  const [draft, setDraft] = useState({ ip: sampleLicences[0].ip, port: sampleLicences[0].port });
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState('');
  const current = licences.find((licence) => licence.id === selected) ?? licences[0];

  const choose = (id: string) => {
    const next = licences.find((licence) => licence.id === id);
    if (!next) return;
    setSelected(id);
    setDraft({ ip: next.ip, port: next.port });
    setErrors({});
    setMessage('');
  };

  const edit = (field: 'ip' | 'port', value: string) => {
    setDraft({ ...draft, [field]: value });
    setErrors({ ...errors, [field]: undefined });
    setMessage('');
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    const ip = draft.ip.trim();
    const port = draft.port.trim();
    const found: Errors = {};
    if (!isIPv4(ip)) found.ip = 'Enter an IP like 203.0.113.24';
    if (!isPort(port)) found.port = 'Enter a port from 1 to 65535';
    setErrors(found);
    if (found.ip || found.port) return;
    setLicences(licences.map((licence) => (licence.id === current.id ? { ...licence, ip, port } : licence)));
    setDraft({ ip, port });
    setMessage(`${current.product} now runs on ${ip}:${port}`);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(current.key);
      setMessage('Licence key copied');
    } catch {
      setMessage('Your browser blocked copying. Select the key to copy it.');
    }
  };

  return (
    <div className="panel">
      <div className="panel-list">
        <h3>Your licences</h3>
        <ul>
          {licences.map((licence) => (
            <li key={licence.id}>
              <button type="button" aria-pressed={licence.id === current.id} onClick={() => choose(licence.id)}>
                <strong>{licence.product}</strong>
                <span>{licence.ip ? `${licence.ip}:${licence.port}` : 'No server added'}</span>
              </button>
            </li>
          ))}
        </ul>
        <p>Sample account. Nothing here is saved.</p>
      </div>
      <form className="panel-detail" onSubmit={save} noValidate>
        <div className="panel-title">
          <h3>{current.product}</h3>
          <span>{current.type}</span>
          <span className={current.ip ? 'status on' : 'status'}>{current.ip ? 'Linked to a server' : 'Needs a server'}</span>
        </div>
        <div className="key">
          <span>Licence key</span>
          <code>{current.key}</code>
          <button type="button" className="button quiet" onClick={copy}>Copy key</button>
        </div>
        <div className="fields">
          <div>
            <label htmlFor="server-ip">Server IP</label>
            <input id="server-ip" value={draft.ip} onChange={(e) => edit('ip', e.target.value)} placeholder="203.0.113.24" autoComplete="off" spellCheck={false} aria-invalid={!!errors.ip} aria-describedby="server-ip-error" />
            <p id="server-ip-error" className="error" role="alert">{errors.ip}</p>
          </div>
          <div>
            <label htmlFor="server-port">Port</label>
            <input id="server-port" value={draft.port} onChange={(e) => edit('port', e.target.value)} placeholder="25565" inputMode="numeric" autoComplete="off" aria-invalid={!!errors.port} aria-describedby="server-port-error" />
            <p id="server-port-error" className="error" role="alert">{errors.port}</p>
          </div>
        </div>
        <div className="panel-save">
          <button className="button">Save server</button>
          <p role="status">{message}</p>
        </div>
      </form>
    </div>
  );
}
