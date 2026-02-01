import React, { useMemo, useState, useEffect } from 'react';
import { WorkRecord, UserSettings, OvertimeLog } from '../types';
import { calculateBenchmark, formatCurrency, getWorkingDaysInMonth, calculateTotalHours, calculateFixedDailyWage, isSameDay } from '../utils';
import { Check, X, Calendar as CalIcon, TrendingUp, Clock, ChevronLeft, ChevronRight, Edit2, Zap, ZapOff, Save, Plus, Trash2, RotateCcw } from 'lucide-react';

interface StatsViewProps {
  records: WorkRecord[];
  settings: UserSettings;
  todayRecord: WorkRecord | null;
  onPunchIn: () => void;
  onPunchOut: () => void;
  onStartOvertime: () => void;
  onEndOvertime: () => void;
  onUpdateRecord: (updatedRecord: WorkRecord) => void;
}

type ChartRange = '7days' | '14days' | 'month' | 'quarter' | 'year';

const StatsView: React.FC<StatsViewProps> = ({ 
  records, 
  settings, 
  todayRecord,
  onPunchIn, 
  onPunchOut,
  onStartOvertime,
  onEndOvertime,
  onUpdateRecord
}) => {
  const [chartRange, setChartRange] = useState<ChartRange>('7days');
  const [calendarViewDate, setCalendarViewDate] = useState(new Date()); 
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  // Edit Mode State
  const [isEditMode, setIsEditMode] = useState(false);
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editOvertimeLogs, setEditOvertimeLogs] = useState<{start: string, end: string}[]>([]);

  const benchmarkHourly = calculateBenchmark(settings);
  const today = new Date();
  
  // Identify if we are looking at Today
  const isSelectedDateToday = isSameDay(selectedDate, today);

  // Find record for selected date
  const getRecordForDate = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    return records.find(r => r.date === dateStr);
  };

  const selectedRecord = getRecordForDate(selectedDate);

  // Initialize edit fields when edit mode opens or selectedRecord changes
  useEffect(() => {
    if (isEditMode) {
      if (selectedRecord) {
        setEditStartTime(getTimeStr(selectedRecord.startTime));
        setEditEndTime(selectedRecord.endTime ? getTimeStr(selectedRecord.endTime) : '');
        setEditOvertimeLogs(selectedRecord.overtimeLogs.map(log => ({
            start: getTimeStr(log.start),
            end: log.end ? getTimeStr(log.end) : ''
        })));
      } else {
        // Default new record values
        setEditStartTime('09:00');
        setEditEndTime('18:00');
        setEditOvertimeLogs([]);
      }
    }
  }, [isEditMode, selectedRecord, selectedDate]); 

  const getTimeStr = (ts: number) => {
      return new Date(ts).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', hour12: false});
  };

  const getTimestampFromStr = (baseDate: Date, timeStr: string) => {
      if (!timeStr) return null;
      const [h, m] = timeStr.split(':').map(Number);
      const d = new Date(baseDate);
      d.setHours(h, m, 0, 0);
      return d.getTime();
  };

  const handleSaveEdit = () => {
    const startTs = getTimestampFromStr(selectedDate, editStartTime);
    const endTs = getTimestampFromStr(selectedDate, editEndTime);

    if (!startTs) return;

    const newOvertimeLogs: OvertimeLog[] = editOvertimeLogs.map(log => ({
        start: getTimestampFromStr(selectedDate, log.start) || 0,
        end: getTimestampFromStr(selectedDate, log.end)
    })).filter(l => l.start > 0);

    const y = selectedDate.getFullYear();
    const m = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const d = String(selectedDate.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;

    const updatedRecord: WorkRecord = {
        date: dateStr,
        startTime: startTs,
        endTime: endTs,
        overtimeLogs: newOvertimeLogs,
        actualDurationHours: 0, 
        dailyWageFixed: selectedRecord ? selectedRecord.dailyWageFixed : calculateFixedDailyWage(settings, selectedDate),
        realHourlyRate: 0,
        isStandardMet: false
    };

    onUpdateRecord(updatedRecord);
    setIsEditMode(false);
  };

  const handleAddOvertimeLog = () => {
      setEditOvertimeLogs([...editOvertimeLogs, { start: '19:00', end: '20:00' }]);
  };

  const handleUpdateOvertimeLog = (index: number, field: 'start' | 'end', value: string) => {
      const newLogs = [...editOvertimeLogs];
      newLogs[index][field] = value;
      setEditOvertimeLogs(newLogs);
  };

  const handleDeleteOvertimeLog = (index: number) => {
      setEditOvertimeLogs(editOvertimeLogs.filter((_, i) => i !== index));
  };


  // --- CHART DATA ---
  const chartRecords = useMemo(() => {
    const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
    const now = new Date();
    
    let cutoff = new Date();
    if (chartRange === '7days') cutoff.setDate(now.getDate() - 7);
    if (chartRange === '14days') cutoff.setDate(now.getDate() - 14);
    if (chartRange === 'month') cutoff.setMonth(now.getMonth() - 1);
    if (chartRange === 'quarter') cutoff.setMonth(now.getMonth() - 3);
    if (chartRange === 'year') cutoff.setFullYear(now.getFullYear() - 1);

    return sorted.filter(r => new Date(r.date) >= cutoff && r.endTime !== null);
  }, [records, chartRange]);

  const renderChart = () => {
    if (chartRecords.length < 2) return (
       <div className="h-40 flex items-center justify-center text-slate-500 text-sm italic border border-slate-700/50 rounded-xl bg-slate-900/30">
          数据不足，无法生成趋势图
       </div>
    );

    const height = 160;
    const width = 320; 
    const padding = 20;
    
    const rates = chartRecords.map(r => r.realHourlyRate);
    const minRate = Math.min(...rates, benchmarkHourly) * 0.9;
    const maxRate = Math.max(...rates, benchmarkHourly) * 1.1;
    const range = maxRate - minRate || 1; 

    const getX = (index: number) => padding + (index / (chartRecords.length - 1)) * (width - 2 * padding);
    const getY = (rate: number) => height - padding - ((rate - minRate) / range) * (height - 2 * padding);

    const points = chartRecords.map((r, i) => `${getX(i)},${getY(r.realHourlyRate)}`).join(' ');
    const benchmarkY = getY(benchmarkHourly);

    return (
      <div className="relative h-48 w-full bg-slate-900/50 rounded-xl border border-slate-700/50 p-2 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
           <line x1={padding} y1={benchmarkY} x2={width - padding} y2={benchmarkY} stroke="#94a3b8" strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />
           <text x={width - padding + 5} y={benchmarkY + 3} fontSize="8" fill="#94a3b8">基准</text>
           <polyline fill="none" stroke="#10b981" strokeWidth="2" points={points} />
           {chartRecords.map((r, i) => (
             <circle key={i} cx={getX(i)} cy={getY(r.realHourlyRate)} r="3" fill={r.realHourlyRate >= benchmarkHourly ? "#10b981" : "#ef4444"} />
           ))}
        </svg>
      </div>
    );
  };

  // --- CALENDAR DATA ---
  const calendarDays = useMemo(() => {
    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    
    for (let i = 0; i < firstDay.getDay(); i++) days.push(null);
    for (let i = 1; i <= lastDay.getDate(); i++) days.push(new Date(year, month, i));
    return days;
  }, [calendarViewDate]);

  const changeMonth = (delta: number) => {
    const newDate = new Date(calendarViewDate);
    newDate.setMonth(newDate.getMonth() + delta);
    setCalendarViewDate(newDate);
  };

  const workingDaysInViewMonth = getWorkingDaysInMonth(calendarViewDate);
  
  // Fixed Daily Wage Calculation for UI display
  const fixedDailyWage = calculateFixedDailyWage(settings, calendarViewDate);

  // Overtime Status for selected
  const isSelectedOvertime = selectedRecord && selectedRecord.overtimeLogs.some(l => l.end === null);

  return (
    <div className="space-y-6 pb-24">
      {/* Dynamic Record Card */}
      <div className="bg-slate-800 rounded-2xl p-6 shadow-xl border border-slate-700 relative overflow-hidden transition-all duration-300">
        <div className="flex justify-between items-start mb-4 relative z-10">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Clock className="text-emerald-400" />
              {isSelectedDateToday ? "今日打卡" : `${selectedDate.getMonth()+1}月${selectedDate.getDate()}日 记录`}
            </h2>
            <p className="text-slate-400 text-xs mt-1">
               {calendarViewDate.getMonth() + 1}月法定工作日: <span className="text-emerald-400 font-mono">{workingDaysInViewMonth}</span> 天
               <br/>
               固定日薪: <span className="text-emerald-400 font-mono">{formatCurrency(fixedDailyWage)}</span>
            </p>
          </div>
          <div className="text-right">
             <div className="text-xs text-slate-500 uppercase">基准时薪</div>
             <div className="text-xl font-mono font-bold text-slate-200">{formatCurrency(benchmarkHourly)}</div>
          </div>
        </div>

        <div className="relative z-10">
           {isEditMode ? (
               // --- EDIT FORM ---
               <div className="bg-slate-900/50 p-4 rounded-xl border border-emerald-500/30 space-y-4">
                  <h4 className="text-sm font-bold text-slate-300 flex items-center gap-2">
                      <Edit2 size={14} /> 修改记录
                  </h4>
                  
                  {/* Main Shift */}
                  <div className="grid grid-cols-2 gap-4">
                      <div>
                          <label className="text-xs text-slate-500 block mb-1">上班时间</label>
                          <input 
                              type="time" 
                              value={editStartTime}
                              onChange={e => setEditStartTime(e.target.value)}
                              className="w-full bg-slate-800 text-white rounded-lg p-2 text-sm border border-slate-600 focus:border-emerald-500 outline-none"
                          />
                      </div>
                      <div>
                          <label className="text-xs text-slate-500 block mb-1">下班时间</label>
                          <input 
                              type="time" 
                              value={editEndTime}
                              onChange={e => setEditEndTime(e.target.value)}
                              className="w-full bg-slate-800 text-white rounded-lg p-2 text-sm border border-slate-600 focus:border-emerald-500 outline-none"
                          />
                      </div>
                  </div>

                  <div className="w-full h-px bg-slate-700/50" />

                  {/* Overtime Logs */}
                  <div>
                      <div className="flex justify-between items-center mb-2">
                        <label className="text-xs text-slate-500">加班记录</label>
                        <button onClick={handleAddOvertimeLog} className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
                            <Plus size={12} /> 添加加班
                        </button>
                      </div>
                      {editOvertimeLogs.length === 0 && <div className="text-xs text-slate-600 italic">无加班记录</div>}
                      <div className="space-y-2">
                          {editOvertimeLogs.map((log, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                  <input 
                                    type="time" 
                                    value={log.start}
                                    onChange={e => handleUpdateOvertimeLog(idx, 'start', e.target.value)}
                                    className="flex-1 bg-slate-800 text-white rounded p-1.5 text-xs border border-slate-600"
                                  />
                                  <span className="text-slate-500">-</span>
                                  <input 
                                    type="time" 
                                    value={log.end}
                                    onChange={e => handleUpdateOvertimeLog(idx, 'end', e.target.value)}
                                    className="flex-1 bg-slate-800 text-white rounded p-1.5 text-xs border border-slate-600"
                                  />
                                  <button onClick={() => handleDeleteOvertimeLog(idx)} className="p-1.5 text-red-400 hover:bg-slate-700 rounded">
                                      <Trash2 size={14} />
                                  </button>
                              </div>
                          ))}
                      </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                      <button onClick={() => setIsEditMode(false)} className="flex-1 py-2 bg-slate-700 text-slate-300 rounded-lg text-sm font-bold">取消</button>
                      <button onClick={handleSaveEdit} className="flex-1 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-2">
                          <Save size={16} /> 保存
                      </button>
                  </div>
               </div>
           ) : (
               // --- VIEW MODE ---
               <>
                 {!selectedRecord ? (
                     // No Record
                     isSelectedDateToday ? (
                        <button 
                            onClick={onPunchIn}
                            className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-white font-bold text-lg shadow-lg shadow-emerald-900/20 transition-all active:scale-95"
                        >
                            上班打卡
                        </button>
                     ) : (
                        <div className="text-center py-6 bg-slate-900/30 rounded-xl border border-dashed border-slate-700">
                             <p className="text-slate-500 text-sm mb-3">该日期无打卡记录</p>
                             <button 
                                onClick={() => setIsEditMode(true)}
                                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-bold flex items-center gap-2 mx-auto"
                            >
                                <RotateCcw size={16} /> 补卡
                            </button>
                        </div>
                     )
                 ) : (
                     // Record Exists
                     <div className="space-y-3">
                        <div className="bg-slate-900/50 p-3 rounded-lg border border-emerald-500/30">
                            <div className="flex justify-between items-center">
                                <div>
                                    <span className="text-xs text-slate-400 block">上班时间</span>
                                    <span className="font-mono text-emerald-400 text-lg">
                                        {getTimeStr(selectedRecord.startTime)}
                                    </span>
                                </div>
                                {selectedRecord.endTime && (
                                    <div className="text-right">
                                        <span className="text-xs text-slate-400 block">下班时间</span>
                                        <span className="font-mono text-emerald-400 text-lg">
                                            {getTimeStr(selectedRecord.endTime)}
                                        </span>
                                    </div>
                                )}
                                <button onClick={() => setIsEditMode(true)} className="p-2 text-slate-500 hover:text-white bg-slate-800/50 rounded-lg hover:bg-slate-700 transition">
                                    <Edit2 size={16} />
                                </button>
                            </div>
                            
                            {/* Overtime Display */}
                            {selectedRecord.overtimeLogs.length > 0 && (
                                <div className="mt-3 pt-3 border-t border-slate-700/50">
                                    <div className="text-xs text-orange-400 font-bold mb-1 flex items-center gap-1">
                                        <Zap size={12} fill="currentColor" /> 加班时段
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {selectedRecord.overtimeLogs.map((ot, idx) => (
                                            <span key={idx} className="text-[10px] bg-orange-900/30 text-orange-200 px-2 py-0.5 rounded border border-orange-500/20">
                                                {getTimeStr(ot.start)} - {ot.end ? getTimeStr(ot.end) : '进行中...'}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Real-time Actions (Only for Today) */}
                        {isSelectedDateToday && (
                           <div className="grid grid-cols-2 gap-3">
                               {!selectedRecord.endTime ? (
                                    <button 
                                        onClick={onPunchOut}
                                        className="col-span-2 py-3 bg-red-500 hover:bg-red-400 rounded-xl text-white font-bold shadow-lg shadow-red-900/20"
                                    >
                                        下班打卡
                                    </button>
                               ) : (
                                   <>
                                    {isSelectedOvertime ? (
                                        <button 
                                            onClick={onEndOvertime}
                                            className="col-span-2 py-3 bg-orange-500 hover:bg-orange-400 rounded-xl text-white font-bold flex items-center justify-center gap-2 animate-pulse"
                                        >
                                            <ZapOff size={18} /> 结束加班
                                        </button>
                                    ) : (
                                        <button 
                                            onClick={onStartOvertime}
                                            className="col-span-2 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white font-bold flex items-center justify-center gap-2"
                                        >
                                            <Zap size={18} /> 开始加班
                                        </button>
                                    )}
                                   </>
                               )}
                           </div>
                        )}

                        {/* Stats Summary */}
                        <div className="text-center text-xs text-slate-500 pt-1">
                           总工时: <span className="text-white font-mono">{calculateTotalHours(selectedRecord).toFixed(2)}h</span>
                           {selectedRecord.overtimeLogs.length > 0 && <span className="ml-2 text-orange-400 font-medium">(含加班)</span>}
                        </div>
                     </div>
                 )}
               </>
           )}
        </div>
      </div>

      {/* Chart Section */}
      <div className="space-y-2">
        <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
            <TrendingUp size={16} /> 真实时薪趋势
            </h3>
            <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700">
                {(['7days', '14days', 'month', 'quarter', 'year'] as ChartRange[]).map(r => (
                    <button 
                        key={r}
                        onClick={() => setChartRange(r)}
                        className={`px-2 py-1 text-[10px] rounded-md transition-colors ${chartRange === r ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                        {r === '7days' ? '7天' : r === '14days' ? '14天' : r === 'month' ? '本月' : r === 'quarter' ? '季度' : '年度'}
                    </button>
                ))}
            </div>
        </div>
        {renderChart()}
      </div>

      {/* Calendar Section */}
      <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700">
         <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-white flex items-center gap-2">
               <CalIcon size={18} className="text-purple-400"/> 达标日历
            </h3>
            <div className="flex items-center gap-2 bg-slate-900 rounded-lg px-2 py-1 border border-slate-700">
                <button onClick={() => changeMonth(-1)} className="text-slate-400 hover:text-white"><ChevronLeft size={16} /></button>
                <span className="text-xs font-mono w-16 text-center text-slate-200">
                   {calendarViewDate.getFullYear()}.{String(calendarViewDate.getMonth()+1).padStart(2,'0')}
                </span>
                <button onClick={() => changeMonth(1)} className="text-slate-400 hover:text-white"><ChevronRight size={16} /></button>
            </div>
         </div>
         
         <div className="grid grid-cols-7 gap-2 mb-2">
            {['日','一','二','三','四','五','六'].map(d => (
               <div key={d} className="text-center text-xs text-slate-500 font-medium">{d}</div>
            ))}
         </div>
         
         <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((date, idx) => {
               if (!date) return <div key={`empty-${idx}`} />;
               
               const record = getRecordForDate(date);
               const isToday = isSameDay(date, today);
               const isSelected = isSameDay(date, selectedDate);
               const hasOvertime = record && record.overtimeLogs.length > 0;
               const duration = record ? calculateTotalHours(record) : 0;
               
               return (
                  <button 
                    onClick={() => {
                        setSelectedDate(date);
                        setIsEditMode(false); // Reset edit mode when changing date
                    }}
                    key={date.toISOString()} 
                    className={`aspect-square rounded-lg flex flex-col items-center justify-center relative border transition-all
                       ${isSelected ? 'ring-2 ring-emerald-400 z-10' : ''}
                       ${isToday ? 'bg-slate-700 border-slate-600' : 'bg-slate-900/50 border-slate-800'}
                       ${!record && date.getDay() !== 0 && date.getDay() !== 6 ? 'opacity-60' : ''}
                       ${hasOvertime ? 'border-red-900/50 bg-red-900/10' : ''}
                    `}
                  >
                     <span className={`text-[10px] mb-0.5 ${isToday ? 'text-white font-bold' : 'text-slate-400'}`}>
                        {date.getDate()}
                     </span>
                     
                     {record && (
                         <span className="text-[9px] font-mono text-slate-300 font-bold leading-none">
                             {duration.toFixed(1)}h
                         </span>
                     )}
                     
                     {/* Overtime Dot */}
                     {hasOvertime && (
                         <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shadow-sm shadow-red-500/50" />
                     )}
                     
                     {/* Success/Fail Status (Small) */}
                     {record && (
                        <div className="absolute bottom-0.5 left-1/2 -translate-x-1/2 opacity-70">
                           {record.isStandardMet ? (
                              <div className="w-1 h-1 bg-emerald-500 rounded-full" />
                           ) : (
                              <div className="w-1 h-1 bg-slate-600 rounded-full" />
                           )}
                        </div>
                     )}
                  </button>
               );
            })}
         </div>
         <div className="mt-3 flex gap-4 justify-center text-[10px] text-slate-500">
             <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500"></div> 加班</div>
             <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> 达标</div>
         </div>
      </div>
    </div>
  );
};

export default StatsView;