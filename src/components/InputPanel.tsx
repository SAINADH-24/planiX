'use client';

import React, { useState } from 'react';
import { RoomType, VastuZone } from '@/lib/vastuKnowledge';
import type { PlotFacing } from '@/lib/planModel';
import { MeasurementUnit } from '@/lib/measurements';

interface InputPanelProps {
    onGenerate: (data: { width: number; length: number; entrance: VastuZone; rooms: RoomType[]; unit: MeasurementUnit; floors: number; isDuplex: boolean; bhk: '2BHK' | '3BHK'; plotFacing: PlotFacing }) => void;
    isGenerating: boolean;
}

const OPTIONAL_ROOMS: RoomType[] = [
    'Pooja', 'Guest Room', 'Dining', 'Stairs', 'Parking', 'Laundry', 'Home Office'
];

export function InputPanel({ onGenerate, isGenerating }: InputPanelProps) {
    const [bhk, setBhk] = useState<'2BHK' | '3BHK'>('2BHK');
    const [width, setWidth] = useState(30);
    const [length, setLength] = useState(40);
    const [entrance, setEntrance] = useState<VastuZone>('East');
    const [plotFacing, setPlotFacing] = useState<PlotFacing>('East');
    const [selectedRooms, setSelectedRooms] = useState<RoomType[]>(['Pooja']);
    const [unit, setUnit] = useState<MeasurementUnit>('Feet');
    const [floors, setFloors] = useState<number>(1);
    const [isDuplex, setIsDuplex] = useState<boolean>(false);

    const handleRoomToggle = (room: RoomType) => {
        setSelectedRooms(prev =>
            prev.includes(room) ? prev.filter(r => r !== room) : [...prev, room]
        );
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onGenerate({ width, length, entrance, rooms: selectedRooms, unit, floors, isDuplex, bhk, plotFacing });
    };

    return (
        <div className="w-full h-full bg-white/70 backdrop-blur-xl border border-white/50 shadow-2xl rounded-3xl p-6 flex flex-col gap-6 text-slate-800">
            <div>
                <h2 className="text-2xl font-bold bg-gradient-to-r from-amber-500 to-yellow-600 bg-clip-text text-transparent">
                    Vastu Requirements
                </h2>
                <p className="text-sm text-slate-500 mt-1">Configure your plot and desired rooms. Min 25×25 ft recommended.</p>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 flex flex-col gap-6 overflow-y-auto pr-2">
                {/* Dimensions and Unit */}
                <div className="flex gap-4">
                    <div className="flex-1 space-y-2">
                        <label className="text-sm font-semibold flex justify-between">
                            Width
                            <select value={unit} onChange={e => setUnit(e.target.value as MeasurementUnit)} className="text-xs bg-transparent text-amber-600 font-bold outline-none cursor-pointer">
                                <option value="Feet">ft</option>
                                <option value="Meter">m</option>
                                <option value="Yard">yd</option>
                            </select>
                        </label>
                        <input
                            type="number"
                            value={width}
                            onChange={e => setWidth(Number(e.target.value))}
                            className="w-full px-4 py-2 rounded-xl bg-white/50 border border-slate-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 outline-none transition-all"
                            required min={10} max={200}
                        />
                    </div>
                    <div className="flex-1 space-y-2">
                        <label className="text-sm font-semibold">Length</label>
                        <input
                            type="number"
                            value={length}
                            onChange={e => setLength(Number(e.target.value))}
                            className="w-full px-4 py-2 rounded-xl bg-white/50 border border-slate-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 outline-none transition-all"
                            required min={10} max={200}
                        />
                    </div>
                </div>

                {/* BHK, Facing, Plot */}
                <div className="flex gap-4 flex-wrap">
                    <div className="flex-1 min-w-[120px] space-y-2">
                        <label className="text-sm font-semibold">BHK Config</label>
                        <select
                            value={bhk}
                            onChange={e => setBhk(e.target.value as '2BHK' | '3BHK')}
                            className="w-full px-4 py-2 rounded-xl bg-white/50 border border-slate-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 outline-none transition-all appearance-none"
                        >
                            <option value="2BHK">2 BHK</option>
                            <option value="3BHK">3 BHK</option>
                        </select>
                    </div>
                    <div className="flex-1 min-w-[120px] space-y-2">
                        <label className="text-sm font-semibold">Entrance</label>
                        <select
                            value={entrance}
                            onChange={e => setEntrance(e.target.value as VastuZone)}
                            className="w-full px-4 py-2 rounded-xl bg-white/50 border border-slate-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 outline-none transition-all appearance-none"
                        >
                            <option value="East">East</option>
                            <option value="North">North</option>
                            <option value="West">West</option>
                            <option value="South">South</option>
                            <option value="North-East">North-East</option>
                            <option value="North-West">North-West</option>
                            <option value="South-East">South-East</option>
                            <option value="South-West">South-West</option>
                        </select>
                    </div>
                    <div className="flex-1 min-w-[120px] space-y-2">
                        <label className="text-sm font-semibold">Plot Facing</label>
                        <select
                            value={plotFacing}
                            onChange={e => setPlotFacing(e.target.value as PlotFacing)}
                            className="w-full px-4 py-2 rounded-xl bg-white/50 border border-slate-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 outline-none transition-all appearance-none"
                            title="Trained ML model uses this to optimize room orientations"
                        >
                            <option value="East">East</option>
                            <option value="West">West</option>
                            <option value="North">North</option>
                            <option value="South">South</option>
                        </select>
                    </div>
                </div>

                {/* Structure: Floors & Duplex */}
                <div className="flex gap-4">
                    <div className="flex-1 space-y-2">
                        <label className="text-sm font-semibold">Floors</label>
                        <input
                            type="number"
                            value={floors}
                            onChange={e => setFloors(Number(e.target.value))}
                            className="w-full px-4 py-2 rounded-xl bg-white/50 border border-slate-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 outline-none transition-all"
                            required min={1} max={10}
                        />
                    </div>
                    <div className="flex-1 space-y-2 flex flex-col justify-end">
                        <label className="flex items-center gap-2 cursor-pointer pb-2">
                            <input
                                type="checkbox"
                                checked={isDuplex}
                                onChange={e => setIsDuplex(e.target.checked)}
                                disabled={floors < 2}
                                className="w-5 h-5 rounded border-slate-300 text-amber-500 focus:ring-amber-400/20 disabled:opacity-50"
                            />
                            <span className={`text-sm font-semibold tracking-wide ${floors < 2 ? 'text-slate-400' : 'text-slate-700'}`}>Duplex Type</span>
                        </label>
                    </div>
                </div>

                {/* Rooms */}
                <div className="space-y-3">
                    <label className="text-sm font-semibold">Additional Rooms</label>
                    <div className="flex flex-wrap gap-2">
                        {OPTIONAL_ROOMS.map(room => (
                            <button
                                key={room}
                                type="button"
                                onClick={() => handleRoomToggle(room)}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-300 border ${selectedRooms.includes(room)
                                    ? 'bg-amber-100 border-amber-400 text-amber-800 shadow-sm'
                                    : 'bg-white/50 border-slate-200 text-slate-500 hover:bg-slate-100'
                                    }`}
                            >
                                {room}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="mt-auto pt-6">
                    <button
                        type="submit"
                        disabled={isGenerating}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-500 hover:to-yellow-600 text-white font-bold shadow-lg shadow-amber-500/30 transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-70 disabled:hover:scale-100 flex items-center justify-center gap-2"
                    >
                        {isGenerating ? (
                            <>
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                Generating...
                            </>
                        ) : (
                            'Generate AI Layouts'
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
}
