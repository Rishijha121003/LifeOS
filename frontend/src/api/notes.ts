import './auth';
import { apiRequest } from './client';
import type {
  StickyNote,
  StickyNoteCreatePayload,
  StickyNoteUpdatePayload,
  NoteChecklistItem,
  ConvertChecklistToTaskPayload,
  ConvertChecklistToTaskResponse,
} from '../types/note';

export const fetchNotes = async (
  archived: boolean = false,
  color?: string,
  search?: string,
  category?: string,
  signal?: AbortSignal,
): Promise<StickyNote[]> => {
  const params = new URLSearchParams();
  params.append('archived', String(archived));
  if (color && color !== 'all') params.append('color', color);
  if (search && search.trim()) params.append('search', search.trim());
  if (category && category.trim()) params.append('category', category.trim());

  return apiRequest<StickyNote[]>(`/api/v1/notes/?${params.toString()}`, {
    signal,
    errorPrefix: 'Failed to load sticky notes',
  });
};

export const createNote = async (payload: StickyNoteCreatePayload): Promise<StickyNote> =>
  apiRequest<StickyNote>('/api/v1/notes/', {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to create note',
  });

export const updateNote = async (
  noteId: number,
  payload: StickyNoteUpdatePayload,
): Promise<StickyNote> =>
  apiRequest<StickyNote>(`/api/v1/notes/${noteId}`, {
    method: 'PATCH',
    body: payload,
    errorPrefix: 'Failed to update note',
  });

export const deleteNote = async (noteId: number): Promise<void> =>
  apiRequest<void>(`/api/v1/notes/${noteId}`, {
    method: 'DELETE',
    errorPrefix: 'Failed to delete note',
  });

export const duplicateNote = async (noteId: number): Promise<StickyNote> =>
  apiRequest<StickyNote>(`/api/v1/notes/${noteId}/duplicate`, {
    method: 'POST',
    errorPrefix: 'Failed to duplicate note',
  });

export const addChecklistItem = async (
  noteId: number,
  text: string,
): Promise<NoteChecklistItem> =>
  apiRequest<NoteChecklistItem>(`/api/v1/notes/${noteId}/items`, {
    method: 'POST',
    body: { text },
    errorPrefix: 'Failed to add checklist item',
  });

export const updateChecklistItem = async (
  itemId: number,
  payload: { text?: string; checked?: boolean; order_index?: number },
): Promise<NoteChecklistItem> =>
  apiRequest<NoteChecklistItem>(`/api/v1/notes/items/${itemId}`, {
    method: 'PATCH',
    body: payload,
    errorPrefix: 'Failed to update checklist item',
  });

export const deleteChecklistItem = async (itemId: number): Promise<void> =>
  apiRequest<void>(`/api/v1/notes/items/${itemId}`, {
    method: 'DELETE',
    errorPrefix: 'Failed to delete checklist item',
  });

export const convertChecklistItemToTask = async (
  itemId: number,
  payload: ConvertChecklistToTaskPayload,
): Promise<ConvertChecklistToTaskResponse> =>
  apiRequest<ConvertChecklistToTaskResponse>(`/api/v1/notes/items/${itemId}/convert-to-task`, {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to convert item to task',
  });
