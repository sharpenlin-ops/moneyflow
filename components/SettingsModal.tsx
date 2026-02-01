import React, { useState } from 'react';
import { UserSettings } from '../types';
import { X, Save, DollarSign, Clock, Briefcase, Sun, Target, PiggyBank } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  onSave: (newSettings: UserSettings) => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, settings, onSave }) => {
  const [localSettings, setLocalSettings] = useState<UserSettings>(settings);

  if (!isOpen) return null;

  const handleChange = (field: keyof UserSettings, value: string | number) => {
    setLocalSettings((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">设置薪资与目标</h2>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-700 transition">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-6">
          {/* Base Salary Section */}
          <div className="space-y-4">
             <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider">基本信息</h3>
             
             {/* Salary Type Toggle */}
             <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-700">
               <button
                  onClick={() => handleChange('salaryType', 'annual')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${localSettings.salaryType === 'annual' ? 'bg-slate-700 text-emerald-400 shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
               >
                  年薪制
               </button>
               <button
                  onClick={() => handleChange('salaryType', 'monthly')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${localSettings.salaryType === 'monthly' ? 'bg-slate-700 text-emerald-400 shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
               >
                  月薪制
               </button>
             </div>

             {/* Salary Amount */}
             <div>
               <label className="block text-sm font-medium text-slate-400 mb-1 flex items-center gap-2">
                 <DollarSign size={14} /> {localSettings.salaryType === 'annual' ? '年薪 (税前)' : '月薪 (税前)'}
               </label>
               <input
                 type="number"
                 value={localSettings.salaryAmount}
                 onChange={(e) => handleChange('salaryAmount', parseFloat(e.target.value) || 0)}
                 className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-4 py-3 focus:ring-2 focus:ring-emerald-500 outline-none text-lg"
                 placeholder={localSettings.salaryType === 'annual' ? "例如: 200000" : "例如: 15000"}
               />
             </div>

             {/* Carry Over Amount (New) */}
             <div>
                <label className="block text-sm font-medium text-slate-400 mb-1 flex items-center gap-2">
                    <PiggyBank size={14} className="text-amber-400"/> 往年剩余结转 (初始资金)
                </label>
                <input 
                    type="number"
                    value={localSettings.carryOverAmount || 0}
                    onChange={(e) => handleChange('carryOverAmount', parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-4 py-3 focus:ring-2 focus:ring-amber-500 outline-none"
                    placeholder="例如: 5000 (去年剩下的钱)"
                />
                <p className="text-[10px] text-slate-500 mt-1">这笔钱将计入愿望清单的总预算中。</p>
             </div>

             {/* Weekly Hours */}
             <div className="grid grid-cols-2 gap-4">
               <div>
                 <label className="block text-sm font-medium text-slate-400 mb-1 flex items-center gap-2">
                   <Clock size={14} /> 每周工时
                 </label>
                 <input
                   type="number"
                   value={localSettings.weeklyHours}
                   onChange={(e) => handleChange('weeklyHours', parseFloat(e.target.value) || 0)}
                   className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-4 py-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                   placeholder="40"
                 />
               </div>
                <div>
                 <label className="block text-sm font-medium text-slate-400 mb-1 flex items-center gap-2">
                   <Briefcase size={14} /> 每周天数
                 </label>
                 <input
                   type="number"
                   value={localSettings.workDaysPerWeek}
                   onChange={(e) => handleChange('workDaysPerWeek', parseFloat(e.target.value) || 0)}
                   className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-4 py-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                   placeholder="5"
                 />
               </div>
             </div>

             {/* Start Time */}
             <div>
               <label className="block text-sm font-medium text-slate-400 mb-1 flex items-center gap-2">
                 <Sun size={14} /> 每天开工时间 (24h制)
               </label>
                <input
                   type="range"
                   min="0"
                   max="23"
                   value={localSettings.startTimeHour}
                   onChange={(e) => handleChange('startTimeHour', parseInt(e.target.value))}
                   className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                 />
                 <div className="text-right text-emerald-400 font-mono mt-1">
                   {localSettings.startTimeHour}:00
                 </div>
             </div>
          </div>

          <div className="w-full h-px bg-slate-700/50" />

          {/* Goal Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <Target size={16} /> 每日小目标
            </h3>
            
            <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-700">
               <button
                  onClick={() => handleChange('dailyGoalType', 'earnings')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${localSettings.dailyGoalType === 'earnings' ? 'bg-slate-700 text-emerald-400 shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
               >
                  💰 赚钱目标
               </button>
               <button
                  onClick={() => handleChange('dailyGoalType', 'hours')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${localSettings.dailyGoalType === 'hours' ? 'bg-slate-700 text-blue-400 shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
               >
                  ⏱️ 工时目标
               </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">
                 {localSettings.dailyGoalType === 'earnings' ? '目标日薪金额' : '目标工作时长 (小时)'}
              </label>
              <input
                 type="number"
                 value={localSettings.dailyGoalValue}
                 onChange={(e) => handleChange('dailyGoalValue', parseFloat(e.target.value) || 0)}
                 className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-4 py-3 focus:ring-2 focus:ring-emerald-500 outline-none"
                 placeholder={localSettings.dailyGoalType === 'earnings' ? "例如: 500" : "例如: 8"}
               />
            </div>
          </div>
        </div>

        <button
          onClick={() => { onSave(localSettings); onClose(); }}
          className="w-full mt-8 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-900/20"
        >
          <Save size={18} /> 保存并开始
        </button>
      </div>
    </div>
  );
};

export default SettingsModal;