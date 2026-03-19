import React from 'react';
import { ScoreResult } from '@/lib/scoringEngine';
import { HouseLayout } from '@/lib/layoutEngine';

interface PlanCardProps {
    layout: HouseLayout;
    index: number;
    isSelected: boolean;
    onSelect: (layout: HouseLayout) => void;
}

export function PlanCard({ layout, index, isSelected, onSelect }: PlanCardProps) {
    const result: ScoreResult = layout.scoreResult;

    // Choose color based on rating
    let colorClass = 'text-slate-500';
    let bgClass = 'bg-slate-50';
    let borderClass = 'border-slate-200';

    if (result.score >= 80) {
        colorClass = 'text-green-600';
        bgClass = 'bg-green-50';
        borderClass = 'border-green-200';
    } else if (result.score >= 60) {
        colorClass = 'text-amber-600';
        bgClass = 'bg-amber-50';
        borderClass = 'border-amber-200';
    } else if (result.score < 50) {
        colorClass = 'text-red-500';
        bgClass = 'bg-red-50';
        borderClass = 'border-red-200';
    }

    return (
        <div
            onClick={() => onSelect(layout)}
            className={`relative flex flex-col p-4 rounded-2xl cursor-pointer transition-all duration-300 transform 
      ${isSelected ? 'ring-2 ring-amber-400 scale-[1.02] shadow-xl' : 'hover:scale-[1.02] hover:shadow-md border'} 
      ${bgClass} ${borderClass}`}
        >
            <div className="flex justify-between items-center mb-3">
                <h3 className="font-bold text-slate-700">Plan #{index + 1}</h3>
                <div className={`text-2xl font-black ${colorClass}`}>
                    {result.score}
                </div>
            </div>

            <div className="text-xs font-semibold mb-2 text-slate-500 uppercase tracking-widest">
                Rating: <span className={colorClass}>{result.rating}</span>
            </div>

            <ul className="text-xs space-y-1 text-slate-600 flex-1 overflow-y-auto max-h-32 pr-2 custom-scrollbar">
                {result.explanation.map((exp, i) => (
                    <li key={i} className="flex items-start gap-1">
                        <span className="mt-0.5">•</span>
                        <span>{exp}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
