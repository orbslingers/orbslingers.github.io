import { useRef, useState } from 'react';
import { useT } from '../i18n';

interface Props {
  id: string;
  label: string;
  hint?: string;
  accept?: string;
  multiple?: boolean;
  maxSize?: number;      // bytes per file
  maxFiles?: number;
  previewImages?: boolean;
  required?: boolean;
  onFiles: (files: File[]) => void;
  onError?: (msg: string) => void;
}

function fmtSize(n: number): string {
  if (n >= 1 << 20) return `${(n / (1 << 20)).toFixed(1)} MB`;
  if (n >= 1 << 10) return `${(n / (1 << 10)).toFixed(0)} KB`;
  return `${n} B`;
}

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp)$/i;

/** Custom drag & drop file picker — replaces the native file input. */
export function FileDrop({ id, label, hint, accept, multiple = true, maxSize, maxFiles, previewImages, required, onFiles, onError }: Props) {
  const { t } = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  const apply = (list: File[]) => {
    let next = list;
    if (maxFiles && next.length > maxFiles) {
      onError?.(t('upload.tooManyFiles').replace('{max}', String(maxFiles)));
      next = next.slice(0, maxFiles);
    }
    if (maxSize) {
      const big = next.find((f) => f.size > maxSize);
      if (big) {
        onError?.(t('upload.fileTooBig')
          .replace('{name}', big.name)
          .replace('{size}', fmtSize(big.size))
          .replace('{max}', fmtSize(maxSize)));
        next = next.filter((f) => f.size <= maxSize);
      }
    }
    setFiles(next);
    onFiles(next);
    // Thumbnails for image previews.
    if (previewImages) {
      const map: Record<string, string> = {};
      next.forEach((f, i) => {
        if (IMAGE_EXT.test(f.name)) map[`${f.name}-${i}`] = URL.createObjectURL(f);
      });
      setThumbs(map);
    }
  };

  const remove = (idx: number) => {
    const next = files.filter((_, i) => i !== idx);
    setFiles(next);
    onFiles(next);
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}{required ? ' *' : ''}</label>
      <div
        className={`dropzone ${drag ? 'drag' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={label}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault(); setDrag(false);
          apply(Array.from(e.dataTransfer.files));
        }}
      >
        <div className="dz-icon">📥</div>
        <div className="dz-text">{t('upload.dropHint')}</div>
        {hint && <div className="dz-hint">{hint}</div>}
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          className="dz-input"
          onChange={(e) => { apply(Array.from(e.target.files ?? [])); e.target.value = ''; }}
        />
      </div>
      {files.length > 0 && (
        <ul className="dz-list">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="dz-item">
              {previewImages && thumbs[`${f.name}-${i}`] && (
                <img src={thumbs[`${f.name}-${i}`]} alt="" className="dz-thumb" />
              )}
              <span className="dz-name">{f.name}</span>
              <span className="dz-size">{fmtSize(f.size)}</span>
              <button type="button" className="btn btn-sm btn-danger" onClick={(e) => { e.stopPropagation(); remove(i); }} aria-label={t('common.delete')}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
