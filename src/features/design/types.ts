import type { CSSProperties } from 'react';

export type DesignValue = string | number | boolean;
export type DesignExpression =
  | DesignValue
  | { variable: string }
  | {
      operation: string;
      arguments: DesignExpression[];
    };
export type DesignVariables = Record<string, DesignExpression>;

export interface DesignAction {
  kind: 'INTERNAL_NODE' | 'SET_VARIABLE' | 'CONDITIONAL' | 'CLOSE' | 'URL';
  target?: string;
  navigation?: 'NAVIGATE' | 'OVERLAY' | 'SWAP' | 'SCROLL_TO';
  variable?: string;
  value?: DesignExpression;
  branches?: { condition?: DesignExpression; actions: DesignAction[] }[];
  resetScroll?: boolean;
  duration?: number;
  transition?: string;
  url?: string;
}

export interface DesignInteraction {
  event: 'ON_CLICK' | 'AFTER_TIMEOUT';
  timeout?: number;
  actions: DesignAction[];
}

export interface DesignLayer {
  overlay?: { background: string; closeOutside: boolean };
  id: string;
  key: string;
  name: string;
  type: string;
  style: CSSProperties & { width: number; height: number; left: number; top: number };
  fills?: { image?: string; color?: string; opacity?: number }[];
  vector?: string;
  text?: string;
  lines?: { text: string; x: number; y: number; height: number }[];
  interactions?: DesignInteraction[];
  bindings?: { field: string; value: DesignExpression }[];
  children?: DesignLayer[];
}

export interface DesignScreen {
  id: string;
  name: string;
  page: string;
  pageId: string;
  section: string;
  width: number;
  height: number;
}

export interface DesignRuntime {
  variables: DesignVariables;
  index: Record<string, string>;
}
