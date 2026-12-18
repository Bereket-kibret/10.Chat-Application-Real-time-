import { useState, useRef } from 'react';
import { Send, Paperclip, Smile, Mic, Square, X } from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';

export default function MessageInput({
  disabled,
  replyTo,
  onCancelReply,
  onSendText,
  onSendFile,
  onTyping,
}) {
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [recording, setRecording] = useState(false);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const handleTextChange = (e) => {
    setText(e.target.value);
    onTyping(true);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => onTyping(false), 1500);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim() || disabled) return;
    onSendText(text.trim());
    setText('');
    setShowEmoji(false);
    clearTimeout(typingTimeoutRef.current);
    onTyping(false);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onSendFile(file);
    }
    e.target.value = '';
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        if (blob.size > 0) {
          onSendFile(blob, `voice_${Date.now()}.webm`, 'audio');
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
    } catch (err) {
      console.error('Microphone access denied:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  return (
    <div className="relative border-t border-slate-200 dark:border-[#151e27] bg-white dark:bg-[#1d2733] p-3">
      {showEmoji && (
        <div className="absolute bottom-16 left-3 z-30">
          <EmojiPicker
            onEmojiClick={(emojiData) => setText((prev) => prev + emojiData.emoji)}
            height={340}
            width={300}
          />
        </div>
      )}

      {replyTo && (
        <div className="mb-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs border-l-4 border-brand-600">
          <div className="min-w-0">
            <p className="font-semibold text-brand-600">Replying to {replyTo.senderName}</p>
            <p className="truncate text-slate-600 dark:text-slate-300">{replyTo.text || 'Attachment'}</p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded"
            aria-label="Cancel reply"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowEmoji((s) => !s)}
          disabled={disabled}
          className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-50"
          aria-label="Toggle emoji picker"
        >
          <Smile className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-50"
          aria-label="Attach file"
        >
          <Paperclip className="w-5 h-5" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
        />

        <input
          type="text"
          value={text}
          onChange={handleTextChange}
          disabled={disabled}
          placeholder={disabled ? 'You blocked this user' : 'Type a message...'}
          className="flex-1 px-4 py-2 rounded-full bg-slate-100 dark:bg-[#283542] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#8b9bab] text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
        />

        {text.trim() ? (
          <button
            type="submit"
            disabled={disabled}
            className="p-2.5 rounded-full bg-brand-600 hover:bg-brand-700 text-white transition-colors disabled:opacity-50"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        ) : recording ? (
          <button
            type="button"
            onClick={stopRecording}
            className="p-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white animate-pulse"
            aria-label="Stop recording"
            title="Stop and send voice note"
          >
            <Square className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={startRecording}
            disabled={disabled}
            className="p-2.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-50"
            aria-label="Record voice message"
            title="Record voice message"
          >
            <Mic className="w-4 h-4" />
          </button>
        )}
      </form>
    </div>
  );
}
