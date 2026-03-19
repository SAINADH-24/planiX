'use client';

import React, { useMemo } from 'react';
import type { Dimensions, HouseLayout } from '@/lib/layoutEngine';
import type { Project } from '@/lib/editor/types';
import { useEditorStore } from '@/lib/editor/store';
import { ThreeDHouse } from '@/components/ThreeDHouse';

export function Render3DFromEditor(props: { fallbackProject: Project | null; fallbackLayout: HouseLayout; dimensions: Dimensions }) {
  const live = useEditorStore((s) => s.project);
  const project = useMemo(() => live ?? props.fallbackProject ?? undefined, [live, props.fallbackProject]);
  return <ThreeDHouse project={project} layout={props.fallbackLayout} dimensions={props.dimensions} />;
}

