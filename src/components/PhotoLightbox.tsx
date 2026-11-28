import { X } from 'lucide-react';
import { useEffect } from 'react';

interface PhotoLightboxProps {
  src: string | null;
  caption?: string;
  onClose: () => void;
}

export function PhotoLightbox({ src, caption, onClose }: PhotoLightboxProps) {
  useEffect(() => {
    if (!src) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="flex w-full max-w-3xl justify-end pb-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
          aria-label="Đóng ảnh"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div
        className="max-h-[80vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={caption || 'Ảnh minh chứng'}
          referrerPolicy="no-referrer"
          className="max-h-[75vh] w-full object-contain"
        />
        {caption && (
          <p className="border-t border-slate-800 px-4 py-3 text-sm text-slate-200">{caption}</p>
        )}
      </div>
    </div>
  );
}
