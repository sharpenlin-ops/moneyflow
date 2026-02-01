import React, { useState, useMemo } from 'react';
import { WishItem, Priority } from '../types';
import { Plus, Trash2, Gift, CheckCircle, ArrowUp, ArrowRight, ArrowDown, Edit2, Save, X, History, Archive, ArrowUpCircle, ArrowDownCircle, Briefcase, Filter, Search } from 'lucide-react';
import { formatCurrency, calculateDaysBetween } from '../utils';

interface WishlistProps {
  items: WishItem[];
  accumulatedMoney: number; // This is the total year earnings
  carryOverAmount: number; // New prop
  hourlyWage: number;
  currencySymbol: string;
  onAddItem: (name: string, price: number, priority: Priority) => void;
  onRemoveItem: (id: string) => void;
  onUpdateItem: (id: string, updates: Partial<WishItem>) => void;
  onCompleteItem: (id: string) => void;
  onReorderItems: (items: WishItem[]) => void;
}

const Wishlist: React.FC<WishlistProps> = ({ 
    items, 
    accumulatedMoney, 
    carryOverAmount,
    hourlyWage,
    currencySymbol, 
    onAddItem, 
    onRemoveItem, 
    onUpdateItem, 
    onCompleteItem,
    onReorderItems
}) => {
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemPriority, setNewItemPriority] = useState<Priority>('medium');
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');

  const [showHistory, setShowHistory] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Year Filter State
  const [selectedYear, setSelectedYear] = useState<string>('all');

  // --- DERIVED STATE ---
  
  const currentYear = new Date().getFullYear();

  // 1. Calculate Budget
  // Total Spent THIS YEAR (Previous years spending is assumed covered by previous earnings/surplus)
  const spentThisYear = items
      .filter(i => i.completed && i.completedAt && new Date(i.completedAt).getFullYear() === currentYear)
      .reduce((sum, item) => sum + item.price, 0);
  
  // Effective Balance = (Year Earnings + CarryOver) - Spent This Year
  const effectiveBalance = Math.max(0, (accumulatedMoney + carryOverAmount) - spentThisYear);

  // 2. Filter Lists
  const filteredItems = useMemo(() => {
    return items.filter(item => 
        item.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [items, searchQuery]);

  const activeItems = useMemo(() => {
    let list = filteredItems.filter(i => !i.completed).sort((a, b) => (a.order || 0) - (b.order || 0));
    
    // Filter by Time for Active Items (Based on CreatedAt)
    if (selectedYear !== 'all') {
        const year = parseInt(selectedYear);
        list = list.filter(i => new Date(i.createdAt).getFullYear() === year);
    }
    return list;
  }, [filteredItems, selectedYear]);

  const completedItems = useMemo(() => {
    let list = filteredItems.filter(i => i.completed).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
    
    // Filter by Time for Completed Items (Based on CompletedAt)
    if (selectedYear !== 'all') {
        const year = parseInt(selectedYear);
        list = list.filter(i => i.completedAt && new Date(i.completedAt).getFullYear() === year);
    }
    return list;
  }, [filteredItems, selectedYear]);

  // Extract unique years for filter dropdown
  const availableYears = useMemo(() => {
      const years = new Set<number>();
      items.forEach(i => {
          years.add(new Date(i.createdAt).getFullYear());
          if (i.completedAt) years.add(new Date(i.completedAt).getFullYear());
      });
      return Array.from(years).sort((a,b) => b-a);
  }, [items]);


  // --- HANDLERS ---

  const handleAdd = () => {
    if (!newItemName || !newItemPrice) return;
    onAddItem(newItemName, parseFloat(newItemPrice), newItemPriority);
    setNewItemName('');
    setNewItemPrice('');
    setNewItemPriority('medium');
  };

  const handleDeleteCompleted = (id: string, name: string) => {
      if (window.confirm(`⚠️ 确定要删除愿望 "${name}" 吗？\n\n删除后无法恢复，且该愿望的金额统计将从历史记录中移除。`)) {
          onRemoveItem(id);
      }
  };

  const startEditing = (item: WishItem) => {
      setEditingId(item.id);
      setEditName(item.name);
      setEditPrice(item.price.toString());
  };

  const saveEditing = () => {
      if (!editingId || !editName || !editPrice) return;
      onUpdateItem(editingId, { name: editName, price: parseFloat(editPrice) });
      setEditingId(null);
  };

  const cancelEditing = () => {
      setEditingId(null);
  };

  const moveItem = (index: number, direction: -1 | 1) => {
      const newIndex = index + direction;
      if (newIndex < 0 || newIndex >= activeItems.length) return;
      
      // Note: Reordering works best on the FULL active list. 
      // If filtered by search/year, reordering might behave unexpectedly visually, but we try to map back to original indices.
      // For simplicity here, we operate on the displayed list logic.
      const currentItem = activeItems[index];
      const targetItem = activeItems[newIndex];
      
      // Swap order values
      onUpdateItem(currentItem.id, { order: targetItem.order });
      onUpdateItem(targetItem.id, { order: currentItem.order });
      
      // Re-fetch logic handles sorting
  };

  const getPriorityColor = (p: Priority) => {
      switch(p) {
          case 'high': return 'text-red-400 bg-red-400/10 border-red-400/20';
          case 'medium': return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20';
          case 'low': return 'text-slate-400 bg-slate-400/10 border-slate-400/20';
      }
  };

  const getPriorityIcon = (p: Priority) => {
      switch(p) {
          case 'high': return <ArrowUp size={12} />;
          case 'medium': return <ArrowRight size={12} />;
          case 'low': return <ArrowDown size={12} />;
      }
  };

  const FilterControl = () => (
      <div className="flex flex-col gap-2 mb-4">
        {/* Search Bar */}
        <div className="relative">
             <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
             <input 
                 type="text" 
                 placeholder="搜索愿望..."
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
                 className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-9 pr-4 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 transition-all"
             />
        </div>
        
        {/* Year Filter */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <Filter size={14} className="text-slate-500 shrink-0" />
            <button 
                onClick={() => setSelectedYear('all')}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${selectedYear === 'all' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
            >
                全部年份
            </button>
            {availableYears.map(year => (
                <button 
                    key={year}
                    onClick={() => setSelectedYear(year.toString())}
                    className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${selectedYear === year.toString() ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                >
                    {year}
                </button>
            ))}
        </div>
      </div>
  );

  // --- HISTORY VIEW RENDER ---
  if (showHistory) {
      return (
          <div className="w-full max-w-md mx-auto mt-8 mb-24">
             <div className="flex items-center justify-between mb-4 px-1">
                <div className="flex items-center gap-2">
                    <History className="text-emerald-400" size={20} />
                    <h3 className="text-lg font-bold text-white">已达成愿望 ({completedItems.length})</h3>
                </div>
                <button onClick={() => setShowHistory(false)} className="text-sm text-slate-400 hover:text-white flex items-center gap-1">
                    返回清单 <ArrowRight size={14} />
                </button>
             </div>

             <FilterControl />

             <div className="space-y-3">
                 {completedItems.length === 0 && (
                     <div className="text-center py-10 bg-slate-900/50 rounded-xl border border-dashed border-slate-700 text-slate-500">
                         {searchQuery || selectedYear !== 'all' ? '没有匹配的已完成愿望' : '暂无已完成的愿望'}
                     </div>
                 )}
                 {completedItems.map(item => (
                     <div key={item.id} className="bg-slate-900/80 p-4 rounded-xl border border-emerald-900/30 flex justify-between items-center group">
                         <div>
                             <h4 className="font-bold text-slate-200 line-through decoration-slate-500 decoration-2">{item.name}</h4>
                             <p className="text-xs text-slate-500 mt-1">
                                 {formatCurrency(item.price, currencySymbol)} · 耗时 {item.completedAt && item.createdAt ? calculateDaysBetween(item.createdAt, item.completedAt) : 1} 天实现
                             </p>
                             <p className="text-[10px] text-slate-600">
                                 {new Date(item.completedAt || Date.now()).toLocaleDateString()} 完成
                             </p>
                         </div>
                         <div className="flex items-center gap-2">
                             <div className="text-emerald-500">
                                 <CheckCircle size={24} />
                             </div>
                             <button 
                                onClick={() => handleDeleteCompleted(item.id, item.name)}
                                className="p-2 text-slate-600 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                title="删除记录"
                             >
                                 <Trash2 size={16} />
                             </button>
                         </div>
                     </div>
                 ))}
             </div>
          </div>
      );
  }

  // --- MAIN VIEW RENDER ---
  return (
    <div className="w-full max-w-md mx-auto mt-8 mb-24">
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
            <Gift className="text-purple-400" size={20} />
            <h3 className="text-lg font-bold text-white">愿望清单</h3>
        </div>
        <div className="flex items-center gap-2">
            <div className="text-xs text-slate-400 bg-slate-800 px-2 py-1 rounded-lg border border-slate-700 flex items-center gap-2">
                <span>剩余: <span className="text-emerald-400 font-mono">{formatCurrency(effectiveBalance, currencySymbol)}</span></span>
                {carryOverAmount > 0 && <span className="text-[9px] bg-amber-900/50 text-amber-500 px-1 rounded border border-amber-500/30">含结转</span>}
            </div>
            <button 
                onClick={() => setShowHistory(true)}
                className="p-2 bg-slate-800 rounded-full text-slate-400 hover:text-white hover:bg-slate-700 transition"
            >
                <Archive size={18} />
            </button>
        </div>
      </div>

      <FilterControl />

      {/* Input Area (Hidden when searching/filtering if desired, or keep visible) */}
      {selectedYear === 'all' && !searchQuery && (
          <div className="bg-slate-800/50 rounded-xl p-4 mb-6 border border-slate-700">
            <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                    <input
                        type="text"
                        placeholder="许个愿 (例如: PS5)"
                        value={newItemName}
                        onChange={(e) => setNewItemName(e.target.value)}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500 transition"
                    />
                    <input
                        type="number"
                        placeholder="价格"
                        value={newItemPrice}
                        onChange={(e) => setNewItemPrice(e.target.value)}
                        className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500 transition"
                    />
                </div>
                
                <div className="flex justify-between items-center">
                    <div className="flex gap-1 bg-slate-900 p-1 rounded-lg border border-slate-700">
                        {(['high', 'medium', 'low'] as Priority[]).map((p) => (
                            <button
                                key={p}
                                onClick={() => setNewItemPriority(p)}
                                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 transition-all ${
                                    newItemPriority === p 
                                    ? getPriorityColor(p) + ' border' 
                                    : 'text-slate-500 hover:text-slate-300'
                                }`}
                            >
                            {getPriorityIcon(p)}
                            {p === 'high' ? '高' : p === 'medium' ? '中' : '低'}
                            </button>
                        ))}
                    </div>

                    <button
                    onClick={handleAdd}
                    disabled={!newItemName || !newItemPrice}
                    className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:bg-slate-700 text-white text-sm font-bold py-2 px-6 rounded-lg flex items-center gap-1 transition shadow-lg shadow-purple-900/20"
                    >
                    <Plus size={16} /> 添加
                    </button>
                </div>
            </div>
          </div>
      )}

      {/* Active List */}
      <div className="space-y-4">
        {activeItems.length === 0 && (
          <div className="text-center text-slate-500 py-8 text-sm">
            {searchQuery || selectedYear !== 'all' ? '没有匹配的愿望' : '还没有愿望，加一个激励自己吧！'}
          </div>
        )}
        
        {activeItems.map((item, index) => {
          // Changed Logic: Use effectiveBalance (Remaining Money)
          const progress = Math.min(100, (effectiveBalance / item.price) * 100);
          const isAffordable = progress >= 100;
          const isEditing = editingId === item.id;
          
          // Calculate Work Hours Needed
          const hoursNeeded = hourlyWage > 0 ? (item.price / hourlyWage) : 0;

          return (
            <div key={item.id} className={`bg-slate-800 rounded-xl p-4 border transition-colors duration-500 relative overflow-hidden group ${isAffordable ? 'border-emerald-500/50 shadow-[0_0_15px_-3px_rgba(16,185,129,0.2)]' : 'border-slate-700/50'}`}>
              
              {/* Background Progress Bar (Only visible when not editing) */}
              {!isEditing && (
                  <div 
                    className={`absolute top-0 left-0 h-full opacity-10 transition-all duration-1000 ${isAffordable ? 'bg-emerald-500' : 'bg-purple-500'}`}
                    style={{ width: `${progress}%` }}
                  />
              )}
              
              <div className="relative z-10">
                {isEditing ? (
                    // --- EDIT MODE ---
                    <div className="flex items-center gap-2 w-full">
                        <input 
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            className="flex-1 bg-slate-900 text-white text-sm px-2 py-1 rounded border border-slate-600"
                        />
                        <input 
                            type="number"
                            value={editPrice}
                            onChange={e => setEditPrice(e.target.value)}
                            className="w-20 bg-slate-900 text-white text-sm px-2 py-1 rounded border border-slate-600"
                        />
                        <button onClick={saveEditing} className="p-1.5 bg-emerald-600 rounded text-white"><Save size={14}/></button>
                        <button onClick={cancelEditing} className="p-1.5 bg-slate-700 rounded text-slate-300"><X size={14}/></button>
                    </div>
                ) : (
                    // --- DISPLAY MODE ---
                    <>
                        <div className="flex justify-between items-start mb-2">
                            <div className="flex items-start gap-2 max-w-[70%]">
                                <span className={`mt-0.5 px-1.5 py-0.5 rounded text-[10px] uppercase font-bold border flex items-center gap-0.5 h-fit ${getPriorityColor(item.priority)}`}>
                                    {getPriorityIcon(item.priority)}
                                </span>
                                <div>
                                    <h4 className={`font-bold leading-tight ${isAffordable ? 'text-emerald-400' : 'text-slate-100'}`}>{item.name}</h4>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <p className="text-xs text-slate-400">{formatCurrency(item.price, currencySymbol)}</p>
                                        <div className="flex items-center gap-1 text-[10px] text-slate-500 bg-slate-900/50 px-1.5 py-0.5 rounded">
                                            <Briefcase size={10} />
                                            <span>需工作 {hoursNeeded.toFixed(1)}h</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                {/* Sorting Arrows */}
                                {!searchQuery && selectedYear === 'all' && (
                                    <div className="flex flex-col mr-1">
                                        <button 
                                            onClick={() => moveItem(index, -1)} 
                                            disabled={index === 0}
                                            className="text-slate-500 hover:text-white disabled:opacity-20"
                                        >
                                            <ArrowUpCircle size={14} />
                                        </button>
                                        <button 
                                            onClick={() => moveItem(index, 1)} 
                                            disabled={index === activeItems.length - 1}
                                            className="text-slate-500 hover:text-white disabled:opacity-20"
                                        >
                                            <ArrowDownCircle size={14} />
                                        </button>
                                    </div>
                                )}

                                <button onClick={() => startEditing(item)} className="p-1.5 text-slate-500 hover:text-blue-400 hover:bg-slate-700/50 rounded transition">
                                    <Edit2 size={14} />
                                </button>
                                <button onClick={() => onRemoveItem(item.id)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-700/50 rounded transition">
                                    <Trash2 size={14} />
                                </button>
                                
                                <button 
                                    onClick={() => onCompleteItem(item.id)}
                                    className={`ml-1 p-1.5 rounded-full transition-all shadow-lg ${isAffordable ? 'bg-emerald-500 text-white hover:bg-emerald-400 hover:scale-110' : 'bg-slate-700 text-slate-500 hover:bg-slate-600'}`}
                                    title="标记为完成"
                                >
                                    <CheckCircle size={16} />
                                </button>
                            </div>
                        </div>

                        {/* Progress Stat */}
                        <div className="mt-2">
                            <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-400">当前进度</span>
                            <span className={`font-mono font-bold ${isAffordable ? 'text-emerald-400' : 'text-purple-400'}`}>
                                {progress.toFixed(1)}%
                            </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                            <div 
                                className={`h-full rounded-full transition-all duration-1000 ease-out ${isAffordable ? 'bg-emerald-500' : 'bg-gradient-to-r from-indigo-500 to-purple-500'}`}
                                style={{ width: `${progress}%` }}
                            />
                            </div>
                        </div>
                    </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Wishlist;