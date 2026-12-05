import type { JSX } from 'react';
export interface WorkspaceCache { activity?: unknown; sequence?: unknown; }
export function ActivityEditor(props:{cache:WorkspaceCache}):JSX.Element;
export function SequenceEditor(props:{cache:WorkspaceCache}):JSX.Element;
