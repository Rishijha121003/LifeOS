export type ModalSize = 'compact' | 'default' | 'wide';
export type ModalSurfaceVariant = 'default' | 'notebook';

export interface ModalShellPresentation {
  surfaceVariant: ModalSurfaceVariant;
  dialogClassName: string;
  hasNotebookSpine: boolean;
}

/**
 * Resolve central shell styling flags for `LifeOSFormModal` so callers opt into
 * `'notebook'` styling without duplicating spiral markup or breaking default forms.
 */
export function resolveModalShellPresentation(options: {
  size?: ModalSize;
  surfaceVariant?: ModalSurfaceVariant;
}): ModalShellPresentation {
  const surfaceVariant: ModalSurfaceVariant = options.surfaceVariant ?? 'default';
  const classes = ['lfm-dialog'];

  if (options.size === 'compact') {
    classes.push('is-compact');
  } else if (options.size === 'wide') {
    classes.push('is-wide');
  }

  const hasNotebookSpine = surfaceVariant === 'notebook';
  if (hasNotebookSpine) {
    classes.push('is-notebook');
  }

  return {
    surfaceVariant,
    dialogClassName: classes.join(' '),
    hasNotebookSpine,
  };
}

