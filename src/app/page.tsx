'use client';

import React, { useEffect, useRef, useState } from 'react';
import { InputPanel } from '@/components/InputPanel';
import { PlanCard } from '@/components/PlanCard';
import { HouseLayout, Dimensions, generateLayouts } from '@/lib/layoutEngine';
import { MeasurementUnit, toFeet } from '@/lib/measurements';
import { LayoutDashboardIcon, CheckCircleIcon, ArrowLeftIcon, ChevronDownIcon } from 'lucide-react';
import { generatedHouseLayoutToProject } from '@/lib/editor/converters';
import type { Project } from '@/lib/editor/types';
import { PlanEditorCanvas } from '@/components/editor/PlanEditorCanvas';
import { TopBar } from '@/components/editor/TopBar';
import { InspectorPanel } from '@/components/editor/InspectorPanel';
import { Render3DFromEditor } from '@/components/editor/Render3DFromEditor';

export default function Home() {
  const [layouts, setLayouts] = useState<HouseLayout[]>([]);
  const [selectedLayoutId, setSelectedLayoutId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // New State for 2D -> 3D flow
  const [is3DApproved, setIs3DApproved] = useState(false);
  const [currentUnit, setCurrentUnit] = useState<MeasurementUnit>('Feet');
  const [currentDimensions, setCurrentDimensions] = useState<Dimensions>({ width: 30, length: 40 });
  const [currentFloorView, setCurrentFloorView] = useState(0);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [editorProject, setEditorProject] = useState<Project | null>(null);
  const [isEditorFullscreen, setIsEditorFullscreen] = useState(false);
  const [isLayoutsExpanded, setIsLayoutsExpanded] = useState(true);

  const editorContainerRef = useRef<HTMLDivElement | null>(null);

  const handleGenerate = (data: { width: number; length: number; entrance: import('@/lib/vastuKnowledge').VastuZone; rooms: import('@/lib/vastuKnowledge').RoomType[]; unit: MeasurementUnit; floors: number; isDuplex: boolean; bhk: '2BHK' | '3BHK'; plotFacing: import('@/lib/planModel').PlotFacing }) => {
    setIsGenerating(true);
    setGenerationError(null);
    setTimeout(() => {
      try {
        // Convert user dimensions to feet (layout engine uses feet internally)
        const widthFeet = Math.max(20, toFeet(data.width, data.unit));
        const lengthFeet = Math.max(20, toFeet(data.length, data.unit));
        const gDims: Dimensions = { width: widthFeet, length: lengthFeet };
        setCurrentDimensions(gDims);
        setCurrentUnit(data.unit);

        const generated = generateLayouts(
          12,
          gDims,
          data.entrance,
          data.rooms,
          data.floors,
          data.isDuplex,
          data.bhk,
          data.plotFacing
        );

        setLayouts(generated);
        if (generated.length > 0) {
          setSelectedLayoutId(generated[0].id);
        } else {
          setGenerationError('No layouts could be generated. Try a larger plot size (min 25×25 ft) or fewer rooms.');
        }
        setIs3DApproved(false);
        setCurrentFloorView(0);
      } catch {
        setGenerationError('Something went wrong. Please try again with different options.');
        setLayouts([]);
        setSelectedLayoutId(null);
      } finally {
        setIsGenerating(false);
      }
    }, 600);
  };

  const selectedLayout = layouts.find(l => l.id === selectedLayoutId) || null;

  useEffect(() => {
    if (!selectedLayout) {
      setEditorProject(null);
      return;
    }

    // Preserve user edits while they stay on the same selected layout.
    if (editorProject?.id === `project-${selectedLayout.id}`) return;

    const { project } = generatedHouseLayoutToProject({
      layout: selectedLayout,
      dimensions: currentDimensions,
      unit: currentUnit,
      projectId: `project-${selectedLayout.id}`,
    });
    setEditorProject(project);
  }, [currentDimensions, currentUnit, editorProject?.id, selectedLayout]);

  // Keep local fullscreen state in sync with browser Fullscreen API, including ESC key exits.
  useEffect(() => {
    const handleFsChange = () => {
      if (typeof document === 'undefined') return;
      const el = editorContainerRef.current;
      const isFs = !!document.fullscreenElement && document.fullscreenElement === el;
      setIsEditorFullscreen(isFs);
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', handleFsChange);
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('fullscreenchange', handleFsChange);
      }
    };
  }, []);

  const toggleEditorFullscreen = async () => {
    if (typeof document === 'undefined') return;
    const container = editorContainerRef.current;
    try {
      if (!document.fullscreenElement && container) {
        await container.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Swallow errors from Fullscreen API (e.g., user gesture restrictions).
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden font-sans">
      {/* Decorative background blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-amber-200/40 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-orange-200/30 rounded-full blur-[120px] pointer-events-none" />

      {/* Header (hidden in editor fullscreen mode) */}
      {!isEditorFullscreen && (
        <header className="absolute top-0 w-full z-10 px-8 py-6 flex items-center justify-between pointer-events-none">
          <h1 className="text-3xl font-black tracking-tight text-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-amber-600 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/20 text-white">
              <LayoutDashboardIcon size={20} />
            </div>
            planiX 🏢
          </h1>
        </header>
      )}

      {/* Main Content */}
      <main
        className={`w-full h-screen ${
          isEditorFullscreen ? 'pt-4 pb-4 px-4' : 'pt-24 pb-8 px-8'
        } grid grid-cols-12 gap-6 max-w-[1800px] mx-auto z-10 relative`}
      >

        {/* Left Panel - Input (hidden in fullscreen editor mode) */}
        {!isEditorFullscreen && (
          <div className="col-span-12 lg:col-span-3 h-[calc(100vh-8rem)]">
            <InputPanel onGenerate={handleGenerate} isGenerating={isGenerating} />
          </div>
        )}

        {/* Right Panel - 2D/3D View */}
        <div
          ref={editorContainerRef}
          className={`col-span-12 ${
            isEditorFullscreen ? 'lg:col-span-12 bg-slate-50' : 'lg:col-span-9'
          } flex flex-col gap-6 ${isEditorFullscreen ? 'h-[100vh] w-[100vw] !m-0 !p-4 !fixed !inset-0 !z-50' : 'h-[calc(100vh-8rem)]'}`}
        >
          <div className={`flex-1 relative rounded-3xl overflow-hidden shadow-2xl ${isEditorFullscreen ? 'border-none' : 'border border-white/40 ring-1 ring-slate-900/5 bg-white/30 backdrop-blur-md'}`}>

            {/* View Controls Overlay */}
            <div className="absolute top-6 right-6 z-20 flex gap-2">
              {is3DApproved && selectedLayout ? (
                <>
                  <button
                    onClick={() => setIs3DApproved(false)}
                    className="bg-white/90 backdrop-blur px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 shadow flex items-center gap-2 hover:bg-slate-100 transition-all"
                  >
                    <ArrowLeftIcon size={16} /> Back to 2D
                  </button>
                </>
              ) : selectedLayout ? (
                <>
                  {selectedLayout.floors.length > 1 && (
                    <div className="flex bg-white/90 p-1 rounded-xl shadow mr-2">
                      {selectedLayout.floors.map((_, idx) => (
                        <button
                          key={idx}
                          onClick={() => setCurrentFloorView(idx)}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg ${currentFloorView === idx ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-200'}`}
                        >
                          F{idx}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    onClick={() => setIs3DApproved(true)}
                    className="bg-gradient-to-r from-green-500 to-emerald-600 text-white px-5 py-2 rounded-xl text-sm font-bold shadow-lg shadow-green-500/30 flex items-center gap-2 hover:scale-105 active:scale-95 transition-all"
                  >
                    <CheckCircleIcon size={16} /> Approve & Render 3D
                  </button>
                </>
              ) : null}
            </div>

            {generationError && layouts.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-amber-50/90 backdrop-blur-sm z-10 p-8">
                <p className="text-amber-800 font-medium text-center max-w-md">{generationError}</p>
                <p className="text-sm text-amber-700 mt-2">Tip: Use at least 25×25 ft (or 8×8 m) for 2BHK, 30×30 ft for 3BHK</p>
              </div>
            )}
            {selectedLayout ? (
              is3DApproved ? (
                <Render3DFromEditor
                  fallbackProject={editorProject}
                  fallbackLayout={selectedLayout}
                  dimensions={currentDimensions}
                />
              ) : (
                <div className="w-full h-full flex gap-4 p-4">
                  <div className="flex-1 flex flex-col gap-3 min-w-0 relative">
                    {/* Top editing toolbar */}
                    <TopBar onToggleFullscreen={toggleEditorFullscreen} isFullscreen={isEditorFullscreen} />

                    {/* Canvas + left toolbox + zoom controls (overlay) */}
                    {editorProject ? (
                      <div className="flex-1 min-h-[400px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 relative flex">
                        <div className="flex-1 relative">
                          <PlanEditorCanvas project={editorProject} className="w-full h-full" />
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 rounded-2xl border border-slate-200 bg-white flex items-center justify-center text-slate-500">
                        No editable project available.
                      </div>
                    )}
                  </div>
                  <div className={`w-[320px] shrink-0 h-full ${isEditorFullscreen ? 'block' : 'hidden md:block'}`}>
                    <InspectorPanel />
                  </div>
                </div>
              )
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-slate-50/50">
                <LayoutDashboardIcon size={48} className="mb-4 opacity-50" />
                <p className="text-lg font-medium">Configure your plot and generate layouts</p>
                <p className="text-sm">2D Architectural Plan will appear here</p>
              </div>
            )}
          </div>

          {/* Bottom Panel - Generated Plans (hidden during fullscreen editing) */}
          {!isEditorFullscreen && layouts.length > 0 && (
            <div className={`bg-white/70 backdrop-blur-xl border border-white/50 shadow-xl rounded-3xl flex flex-col transition-all duration-500 ease-in-out ${isLayoutsExpanded ? 'h-64 p-6' : 'h-16 px-6 py-4'}`}>
              <div 
                className="flex items-center justify-between cursor-pointer group"
                onClick={() => setIsLayoutsExpanded(!isLayoutsExpanded)}
              >
                <div className="flex items-center gap-2">
                  <button className="p-1 rounded-md text-slate-500 group-hover:bg-amber-100 group-hover:text-amber-700 transition-colors">
                    <ChevronDownIcon size={20} className={`transform transition-transform duration-500 ${isLayoutsExpanded ? 'rotate-0' : 'rotate-180'}`} />
                  </button>
                  <h2 className="text-lg font-bold text-slate-800">
                    Generated Layouts ({layouts.length}) — Select your preferred plan
                  </h2>
                </div>
                <span className={`text-sm font-semibold text-slate-500 transition-opacity duration-300 ${isLayoutsExpanded ? 'opacity-100' : 'opacity-0 hidden sm:block'}`}>
                  Sorted by Vastu Score
                </span>
              </div>

              <div className={`transition-all duration-500 ease-in-out overflow-hidden flex flex-col ${isLayoutsExpanded ? 'opacity-100 mt-4 h-full' : 'opacity-0 h-0 mt-0 pointer-events-none'}`}>
                <div className="flex gap-4 overflow-x-auto pb-4 pr-4 custom-scrollbar flex-1 items-start">
                  {layouts.map((layout, i) => (
                    <div key={layout.id} className="min-w-[280px]">
                      <PlanCard
                        layout={layout}
                        index={i}
                        isSelected={layout.id === selectedLayoutId}
                        onSelect={(l) => setSelectedLayoutId(l.id)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Global simple scrollbar style injections */}
      <style dangerouslySetInnerHTML={{
        __html: `
        .custom-scrollbar::-webkit-scrollbar {
          height: 8px;
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(0,0,0,0.03);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(0,0,0,0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(251, 191, 36, 0.8);
        }
      `}} />
    </div>
  );
}
