import React, { useRef, useState } from 'react';
import {
  X,
  Palette,
  Sparkles,
  Camera,
  CheckCircle2,
  Trophy,
  Send,
  AlertTriangle,
} from 'lucide-react';
import { DrawingCategory, Student } from '../types';
import { compressImageFile } from '../utils/imageCompressor';
import { DRAWING_EVENT_REWARD } from '../utils/studentFormatters';

interface DrawingEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student;
  eventCycleId: string;
  assignedCategory: DrawingCategory;
  hasAcceptedChallenge: boolean;
  onAcceptChallenge: (category: DrawingCategory) => Promise<void> | void;
  onSubmitDrawing: (data: {
    category: DrawingCategory;
    photoDataUrl: string;
    studentNotes?: string;
  }) => Promise<void> | void;
}

const CATEGORY_HINTS: Record<DrawingCategory, { emoji: string; description: string }> = {
  Animal: {
    emoji: '🦁',
    description: 'Draw a creative animal on paper, add neat details or colors, and take a clear photo!',
  },
  Landscape: {
    emoji: '🏔️',
    description: 'Draw a beautiful landscape scene (mountains, beach, city, nature) and photograph it!',
  },
  Emotion: {
    emoji: '🎭',
    description: 'Express an emotion visually through art or character expression and upload your photo!',
  },
};

export const DrawingEventModal: React.FC<DrawingEventModalProps> = ({
  isOpen,
  onClose,
  eventCycleId,
  assignedCategory,
  hasAcceptedChallenge,
  onAcceptChallenge,
  onSubmitDrawing,
}) => {
  const [acceptedLocal, setAcceptedLocal] = useState(hasAcceptedChallenge);
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [studentNotes, setStudentNotes] = useState<string>('');
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const isLockedIn = hasAcceptedChallenge || acceptedLocal;
  const catMeta = CATEGORY_HINTS[assignedCategory] || CATEGORY_HINTS.Animal;

  const handleChooseCategory = async () => {
    setAcceptedLocal(true);
    await onAcceptChallenge(assignedCategory);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setIsProcessingPhoto(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1100,
        quality: 0.8,
        squareCrop: false,
      });
      setPhotoDataUrl(compressed);
    } catch {
      setErrorMsg('Could not read that image. Please try another photo.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoDataUrl) {
      setErrorMsg('Please upload a clear photo of your drawing first!');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onSubmitDrawing({
        category: assignedCategory,
        photoDataUrl,
        studentNotes: studentNotes.trim() || undefined,
      });
      onClose();
    } catch {
      setErrorMsg('Could not submit drawing. Check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      data-event-cycle={eventCycleId}
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto glass-panel rounded-3xl border-2 border-fuchsia-400/50 shadow-2xl specular-edge p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-fuchsia-500/30 to-amber-500/30 border border-fuchsia-400/50 flex items-center justify-center text-fuchsia-300 shrink-0">
              <Palette className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-fuchsia-300 font-bold block">
                Special 15th-of-the-Month Event!
              </span>
              <h2 className="text-xl font-headline font-extrabold text-on-surface">
                Drawing Time! Win E${DRAWING_EVENT_REWARD.toLocaleString()}!
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
            title="Minimize (you can reopen from your Wallet banner)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Prize & Best-2 Rule Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-fuchsia-500/15 to-cyan-500/15 border border-amber-400/40 p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-headline font-extrabold text-amber-300">
            <Trophy className="w-4 h-4 shrink-0" />
            <span>Earn +E$3,000 Upon Teacher Approval!</span>
          </div>
          <p className="text-[11px] text-on-surface-variant leading-relaxed">
            Draw your assigned theme below and upload a photo! Plus, the{' '}
            <strong className="text-on-surface">Best 2 Drawings</strong> chosen by your Teacher will
            be showcased right below the Richest Leaderboard for 2 days!
          </p>
        </div>

        {/* Assigned Word Card */}
        <div className="glass-well rounded-2xl p-5 border border-fuchsia-400/35 text-center space-y-2.5">
          <span className="text-[10px] font-mono uppercase tracking-widest text-on-surface-variant font-bold block">
            Your Required Drawing Word Today
          </span>
          <div className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-2xl bg-fuchsia-500/20 border border-fuchsia-400/50 shadow-lg">
            <span className="text-2xl">{catMeta.emoji}</span>
            <span className="text-2xl font-headline font-black uppercase tracking-wider text-white">
              {assignedCategory}
            </span>
          </div>
          <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
            {catMeta.description}
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Step 1: Choose / Lock In Prompt -> Step 2: Upload Drawing */}
        {!isLockedIn ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleChooseCategory}
              className="w-full liquid-button-primary py-3.5 rounded-2xl font-headline font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Choose &ldquo;{assignedCategory}&rdquo; &amp; Start My Drawing!</span>
            </button>
            <p className="text-[11px] font-mono text-center text-on-surface-variant">
              Need time to draw on paper first? You can close this window and tap the Drawing Time
              banner on your Wallet whenever your drawing is ready!
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3 py-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>
                Theme Locked: <strong>{assignedCategory.toUpperCase()}</strong> — Upload your drawing
                below!
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {photoDataUrl ? (
              <div className="space-y-2">
                <div className="relative rounded-2xl overflow-hidden border border-fuchsia-400/40 bg-black/50 max-h-60 flex items-center justify-center">
                  <img
                    src={photoDataUrl}
                    alt="Drawing preview"
                    className="max-h-56 w-auto object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 rounded-xl glass-pill text-xs font-mono font-bold text-on-surface hover:border-fuchsia-400/50 cursor-pointer"
                >
                  Change Photo
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isProcessingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-8 rounded-2xl border-2 border-dashed border-fuchsia-400/45 bg-fuchsia-500/10 hover:bg-fuchsia-500/15 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer"
              >
                <Camera className="w-7 h-7 text-fuchsia-300" />
                <span className="text-xs font-headline font-extrabold text-on-surface">
                  {isProcessingPhoto
                    ? 'Optimizing Drawing Photo...'
                    : 'Tap to Take Photo or Upload Your Drawing'}
                </span>
                <span className="text-[10px] font-mono text-on-surface-variant">
                  Clear lighting • Paper notebook or drawing sheet
                </span>
              </button>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-on-surface-variant font-bold block">
                Title or Short Note in English (Optional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={studentNotes}
                onChange={(e) => setStudentNotes(e.target.value)}
                placeholder={`e.g. My ${assignedCategory.toLowerCase()} drawing: A brave lion in the jungle`}
                className="w-full glass-well rounded-xl px-3.5 py-2.5 text-xs text-on-surface focus:outline-none focus:ring-2 focus:ring-fuchsia-400"
              />
            </div>

            <button
              type="submit"
              disabled={!photoDataUrl || isSubmitting || isProcessingPhoto}
              className="w-full liquid-button-primary py-3.5 rounded-2xl font-headline font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'Sending to Teacher...'
                  : `Submit Drawing for E$${DRAWING_EVENT_REWARD.toLocaleString()} Approval`}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
