import React, { useEffect, useRef } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { FormIllustration, type FormIllustrationVariant } from './FormIllustrations';
import {
  resolveModalShellPresentation,
  type ModalSize,
  type ModalSurfaceVariant,
} from './modalAppearance';

export type SideTone = 'lavender' | 'mint' | 'blush' | 'warm';
export type BadgeTone = 'emerald' | 'lavender' | 'amber' | 'rose';
export type { ModalSize, ModalSurfaceVariant };

const DEFAULT_SIDE_TONE: Record<FormIllustrationVariant, SideTone> = {
  task: 'lavender',
  habit: 'mint',
  event: 'blush',
  goal: 'lavender',
  note: 'warm',
  tracker: 'lavender',
  'edit-task': 'blush',
  settings: 'lavender',
  quick: 'warm',
};

const DEFAULT_BADGE_TONE: Record<FormIllustrationVariant, BadgeTone> = {
  task: 'emerald',
  habit: 'lavender',
  event: 'amber',
  goal: 'amber',
  note: 'amber',
  tracker: 'amber',
  'edit-task': 'amber',
  settings: 'lavender',
  quick: 'emerald',
};

interface LifeOSFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  variant: FormIllustrationVariant;
  surfaceVariant?: ModalSurfaceVariant;
  badgeIcon: React.ReactNode;
  badgeTone?: BadgeTone;
  sideTone?: SideTone;
  size?: ModalSize;
  title: string;
  subtitle?: string;
  disabled?: boolean;
  labelledBy?: string;
  children: React.ReactNode;
}

export const LifeOSFormModal: React.FC<LifeOSFormModalProps> = ({
  isOpen,
  onClose,
  variant,
  surfaceVariant = 'default',
  badgeIcon,
  badgeTone,
  sideTone,
  size = 'default',
  title,
  subtitle,
  disabled = false,
  labelledBy = 'lfm-modal-title',
  children,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const getFocusable = (): HTMLElement[] => {
      if (!dialogRef.current) return [];
      return Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => !el.hasAttribute('aria-hidden'));
    };

    const focusable = getFocusable();
    if (focusable.length > 0 && !dialogRef.current?.contains(document.activeElement)) {
      focusable[0].focus();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disabled) {
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const items = getFocusable();
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current?.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialogRef.current?.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose, disabled]);

  if (!isOpen) return null;

  const resolvedSide = sideTone ?? DEFAULT_SIDE_TONE[variant];
  const resolvedBadge = badgeTone ?? DEFAULT_BADGE_TONE[variant];
  const shell = resolveModalShellPresentation({ size, surfaceVariant });

  const innerContent = (
    <>
      {/* Left Pastel Decorative Illustration Panel */}
      <aside className={`lfm-side-panel tone-${resolvedSide}`} aria-hidden="true">
        <div className="lfm-side-art-wrap">
          <FormIllustration variant={variant} />
        </div>
      </aside>

      {/* Right Cream-Blush / Stationery Form Surface */}
      <div className="lfm-main-panel">
        <header className="lfm-header">
          <div className="lfm-header-left">
            <span className={`lfm-badge-icon badge-${resolvedBadge}`} aria-hidden="true">
              {badgeIcon}
            </span>
            <div className="lfm-header-titles">
              <h2 id={labelledBy} className="lfm-title">
                {title}
              </h2>
              {subtitle && <p className="lfm-subtitle">{subtitle}</p>}
            </div>
          </div>

          <button
            type="button"
            className="lfm-close-btn"
            onClick={onClose}
            disabled={disabled}
            aria-label={`Close ${title}`}
          >
            <X size={17} />
          </button>
        </header>

        <div className="lfm-body">{children}</div>
      </div>
    </>
  );

  return (
    <div
      className="lfm-backdrop"
      onClick={() => !disabled && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
    >
      <div
        ref={dialogRef}
        className={shell.dialogClassName}
        data-surface-variant={shell.surfaceVariant}
        onClick={(e) => e.stopPropagation()}
      >
        {shell.hasNotebookSpine ? (
          <>
            <div className="lfm-notebook-spine" aria-hidden="true" />
            <div className="lfm-dialog-surface">{innerContent}</div>
          </>
        ) : (
          innerContent
        )}
      </div>
    </div>
  );
};

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  optional?: boolean;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  htmlFor,
  required,
  optional,
  children,
}) => (
  <div className="lfm-field">
    {htmlFor ? (
      <label className="lfm-label" htmlFor={htmlFor}>
        <span>{label}</span>
        {required && <span className="lfm-req" aria-hidden="true">*</span>}
        {optional && <span className="lfm-opt">(Optional)</span>}
      </label>
    ) : (
      <span className="lfm-label">
        <span>{label}</span>
        {required && <span className="lfm-req" aria-hidden="true">*</span>}
        {optional && <span className="lfm-opt">(Optional)</span>}
      </span>
    )}
    {children}
  </div>
);

interface FormErrorBannerProps {
  message?: string | null;
}

export const FormErrorBanner: React.FC<FormErrorBannerProps> = ({ message }) => {
  if (!message) return null;
  return (
    <div className="lfm-error-banner" role="alert">
      {message}
    </div>
  );
};

interface FormFooterProps {
  onCancel?: () => void;
  cancelLabel?: string;
  primaryLabel?: string;
  primaryType?: 'submit' | 'button';
  onPrimaryClick?: () => void;
  primaryVariant?: 'primary' | 'danger';
  showPrimaryArrow?: boolean;
  submitting?: boolean;
  disabled?: boolean;
  leftSlot?: React.ReactNode;
}

export const FormFooter: React.FC<FormFooterProps> = ({
  onCancel,
  cancelLabel = 'Cancel',
  primaryLabel,
  primaryType = 'submit',
  onPrimaryClick,
  primaryVariant = 'primary',
  showPrimaryArrow = true,
  submitting = false,
  disabled = false,
  leftSlot,
}) => (
  <div className={`lfm-footer ${leftSlot ? 'has-left' : ''}`}>
    {leftSlot && <div className="lfm-footer-left">{leftSlot}</div>}
    <div className="lfm-footer-right">
      {onCancel && (
        <button
          type="button"
          className="lfm-btn-cancel"
          onClick={onCancel}
          disabled={submitting}
        >
          {cancelLabel}
        </button>
      )}
      {primaryLabel && (
        <button
          type={primaryType}
          className={primaryVariant === 'danger' ? 'lfm-btn-danger' : 'lfm-btn-primary'}
          onClick={onPrimaryClick}
          disabled={submitting || disabled}
        >
          <span>{primaryLabel}</span>
          {showPrimaryArrow && !submitting && <ArrowRight size={14} aria-hidden="true" />}
        </button>
      )}
    </div>
  </div>
);
