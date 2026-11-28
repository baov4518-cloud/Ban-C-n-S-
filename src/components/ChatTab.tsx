import { Camera, ImagePlus, Send, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { compressAndUploadPhoto, sendChatMessage } from '../api';
import { formatRoleLabel, type ChatMessage, type SessionUser } from '../types';

interface ChatTabProps {
  user: SessionUser;
  messages: ChatMessage[];
  onMessageCreated: (msg: ChatMessage) => void;
  onPreviewPhoto: (src: string, caption: string) => void;
}

export function ChatTab({
  user,
  messages,
  onMessageCreated,
  onPreviewPhoto,
}: ChatTabProps) {
  const [text, setText] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const url = await compressAndUploadPhoto(file);
      setPhotoUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tải ảnh lên thất bại.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if ((!text.trim() && !photoUrl) || sending || uploading) return;
    setError(null);
    setSending(true);
    try {
      const res = await sendChatMessage({
        text: text.trim(),
        photoUrl,
      });
      onMessageCreated(res.message);
      setText('');
      setPhotoUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.');
    } finally {
      setSending(false);
    }
  }

  function formatTime(iso: string): string {
    return new Date(iso).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return (
    <div className="flex h-[calc(100vh-16.5rem)] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:h-[calc(100vh-11.5rem)]">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800 sm:px-5">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
            Phòng chat & Gửi ảnh lớp
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Trao đổi trực tiếp, gửi ảnh trực nhật và thông báo nề nếp theo thời gian thực
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
          {messages.length} tin nhắn
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-4 dark:bg-slate-950/60 sm:p-5">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Chưa có tin nhắn nào. Hãy gửi lời chào hoặc ảnh hoạt động lớp đầu tiên.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === user.id;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <p className="mb-1 px-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {msg.senderName}
                  </span>{' '}
                  · {formatRoleLabel(msg.senderRole, msg.senderTitle)}
                  {msg.senderGroup ? ` (Tổ ${msg.senderGroup})` : ''} ·{' '}
                  <span className="font-mono tabular-nums">{formatTime(msg.createdAt)}</span>
                </p>

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[70%] ${
                    isMine
                      ? 'bg-blue-700 text-white'
                      : 'border border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                  }`}
                >
                  {msg.photoUrl && (
                    <button
                      type="button"
                      onClick={() => onPreviewPhoto(msg.photoUrl!, `${msg.senderName} · ${formatTime(msg.createdAt)}`)}
                      className={`block overflow-hidden rounded-xl ${msg.text ? 'mb-2' : ''}`}
                    >
                      <img
                        src={msg.photoUrl}
                        alt={`Ảnh từ ${msg.senderName}`}
                        referrerPolicy="no-referrer"
                        className="max-h-64 w-full rounded-xl object-cover"
                      />
                    </button>
                  )}
                  {msg.text && (
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                      {msg.text}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      {photoUrl && (
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 dark:border-slate-800 dark:bg-slate-800/60">
          <div className="flex items-center gap-3">
            <img
              src={photoUrl}
              alt="Ảnh sắp gửi"
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
            />
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Ảnh đã sẵn sàng gửi
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPhotoUrl(null)}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
            aria-label="Hủy ảnh"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:px-4"
      >
        <label
          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          title="Chụp ảnh"
        >
          <Camera className="h-5 w-5" />
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelect}
            disabled={uploading}
            className="hidden"
          />
        </label>

        <label
          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          title="Chọn ảnh từ máy"
        >
          <ImagePlus className="h-5 w-5" />
          <input
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            disabled={uploading}
            className="hidden"
          />
        </label>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={uploading ? 'Đang tải ảnh...' : 'Nhắn tin cho lớp...'}
          className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-950"
        />

        <button
          type="submit"
          disabled={sending || uploading || (!text.trim() && !photoUrl)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-blue-700 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
          aria-label="Gửi tin nhắn"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
