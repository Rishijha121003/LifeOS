import type { PriorityLevel, Task, TimeBlock } from './task';

export type NoteColor = 'yellow' | 'pink' | 'blue' | 'sage' | 'lavender' | 'peach';

export interface NoteChecklistItem {
  id: number;
  note_id: number;
  text: string;
  checked: boolean;
  order_index: number;
  converted_task_id?: number | null;
  created_at: string;
}

export interface StickyNote {
  id: number;
  title: string;
  content?: string | null;
  color: NoteColor;
  pinned: boolean;
  archived: boolean;
  pos_x: number;
  pos_y: number;
  width: number;
  height: number;
  z_index: number;
  rotation: number;
  planned_date?: string | null;
  category?: string | null;
  created_at: string;
  updated_at: string;
  checklist_items: NoteChecklistItem[];
}

export interface StickyNoteCreatePayload {
  title?: string;
  content?: string | null;
  color?: NoteColor;
  pinned?: boolean;
  planned_date?: string | null;
  category?: string | null;
  pos_x?: number;
  pos_y?: number;
  width?: number;
  height?: number;
  z_index?: number;
  rotation?: number;
  checklist_items?: { text: string; checked?: boolean; order_index?: number }[];
}

export interface StickyNoteUpdatePayload {
  title?: string;
  content?: string | null;
  color?: NoteColor;
  pinned?: boolean;
  archived?: boolean;
  planned_date?: string | null;
  category?: string | null;
  pos_x?: number;
  pos_y?: number;
  width?: number;
  height?: number;
  z_index?: number;
  rotation?: number;
}

export interface ConvertChecklistToTaskPayload {
  due_date?: string | null;
  due_time?: string | null;
  time_block?: TimeBlock | null;
  priority?: PriorityLevel;
  estimated_duration_minutes?: number;
  goal_id?: number | null;
  description?: string | null;
}

export interface ConvertChecklistToTaskResponse {
  item: NoteChecklistItem;
  task: Task;
}
