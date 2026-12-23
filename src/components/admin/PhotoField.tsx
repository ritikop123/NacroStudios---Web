'use client';

import { useId, useState } from 'react';
import { Photo } from '@/components/Photo';
import type { Photo as Source } from '@/content/blocks';
import { upload } from './upload';

/** Choose, see and replace one picture. */
export function PhotoField({ label, image, onChange }: { label: string; image: Source | null; onChange: (image: Source) => void }) {
  const id = useId();
  const [state, setState] = useState<{ busy?: boolean; problem?: string }>({});
  const choose = async (file?: File) => {
    if (!file) return;
    setState({ busy: true });
    try {
      onChange(await upload(file));
      setState({});
    } catch (error) {
      setState({ problem: (error as Error).message });
    }
  };
  return (
    <div className="photo-field">
      <div className="photo-frame">{image ? <Photo image={image} alt="" sizes="220px" /> : <span>No picture yet</span>}</div>
      <div>
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp" disabled={state.busy} onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = ''; }} />
        <label className="button quiet small" htmlFor={id}>{state.busy ? 'Uploading…' : `${image ? 'Replace' : 'Choose'} ${label}`}</label>
        {state.problem && <p className="field-error" role="alert">{state.problem}</p>}
      </div>
    </div>
  );
}
