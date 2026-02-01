import express from 'express';
import cors from 'cors';
import { supabase } from './db.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// --- Middleware ---

const authenticate = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
        return res.status(401).json({ error: 'Invalid token' });
    }

    req.user = user;
    next();
};

// --- Routes ---

// 1. Settings
// GET /api/settings
app.get('/api/settings', authenticate, async (req, res) => {
    const { data, error } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', req.user.id)
        .single();

    if (error) {
        if (error.code === 'PGRST116') {
            return res.status(404).json({ error: 'Settings not found' });
        }
        console.error('Error fetching settings:', error);
        return res.status(500).json({ error: error.message });
    }

    // Transform snake_case to camelCase
    if (data) {
        const formatted = {
            salaryType: data.salary_type,
            salaryAmount: Number(data.salary_amount),
            weeklyHours: Number(data.weekly_hours),
            workDaysPerWeek: Number(data.work_days_per_week),
            startTimeHour: Number(data.start_time_hour),
            currencySymbol: data.currency_symbol,
            dailyGoalType: data.daily_goal_type,
            dailyGoalValue: Number(data.daily_goal_value),
            privacyMode: data.privacy_mode,
            carryOverAmount: Number(data.carry_over_amount)
        };
        res.json(formatted);
    } else {
        res.status(404).json({ error: 'Settings not found' });
    }
});

// POST /api/settings - Update settings
app.post('/api/settings', authenticate, async (req, res) => {
    const settings = req.body;

    const dbPayload = {
        user_id: req.user.id,
        salary_type: settings.salaryType,
        salary_amount: settings.salaryAmount,
        weekly_hours: settings.weeklyHours,
        work_days_per_week: settings.workDaysPerWeek,
        start_time_hour: settings.startTimeHour,
        currency_symbol: settings.currencySymbol,
        daily_goal_type: settings.dailyGoalType,
        daily_goal_value: settings.dailyGoalValue,
        privacy_mode: settings.privacyMode,
        carry_over_amount: settings.carryOverAmount
    };

    const { data, error } = await supabase
        .from('user_settings')
        .upsert(dbPayload, { onConflict: 'user_id' })
        .select();

    if (error) {
        console.error('Error saving settings:', error);
        return res.status(500).json({ error: error.message });
    }
    res.json({ success: true, data });
});


// 2. Wishlist
// GET /api/wishlist
app.get('/api/wishlist', authenticate, async (req, res) => {
    const { data, error } = await supabase
        .from('wishlist_items')
        .select('*')
        .eq('user_id', req.user.id)
        .order('sort_order', { ascending: true });

    if (error) return res.status(500).json({ error: error.message });

    const mapped = data.map(d => ({
        id: d.id,
        name: d.name,
        price: Number(d.price),
        priority: d.priority,
        completed: d.completed,
        celebrated: d.celebrated,
        order: Number(d.sort_order),
        createdAt: new Date(d.created_at).getTime(),
        completedAt: d.completed_at ? Number(d.completed_at) : null
    }));

    res.json(mapped);
});

// POST /api/wishlist (Sync/Upsert Item)
app.post('/api/wishlist', authenticate, async (req, res) => {
    const item = req.body;

    const payload = {
        id: item.id,
        user_id: req.user.id,
        name: item.name,
        price: item.price,
        priority: item.priority,
        completed: item.completed,
        celebrated: item.celebrated,
        sort_order: item.order,
        completed_at: item.completedAt
    };

    const { error } = await supabase
        .from('wishlist_items')
        .upsert(payload, { onConflict: 'id' });

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
});

// DELETE /api/wishlist/:id
app.delete('/api/wishlist/:id', authenticate, async (req, res) => {
    const { id } = req.params;
    const { error } = await supabase
        .from('wishlist_items')
        .delete()
        .eq('id', id)
        .eq('user_id', req.user.id);

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
});


// 3. Work Records
// GET /api/records
app.get('/api/records', authenticate, async (req, res) => {
    const { data, error } = await supabase
        .from('work_records')
        .select('*')
        .eq('user_id', req.user.id);

    if (error) return res.status(500).json({ error: error.message });

    const mapped = data.map(r => ({
        date: r.date,
        startTime: Number(r.start_time),
        endTime: r.end_time ? Number(r.end_time) : null,
        overtimeLogs: r.overtime_logs,
        actualDurationHours: Number(r.actual_duration_hours),
        dailyWageFixed: Number(r.daily_wage_fixed),
        realHourlyRate: Number(r.real_hourly_rate),
        isStandardMet: r.is_standard_met
    }));

    res.json(mapped);
});

// POST /api/records (Upsert)
app.post('/api/records', authenticate, async (req, res) => {
    const record = req.body;

    const payload = {
        user_id: req.user.id,
        date: record.date,
        start_time: record.startTime,
        end_time: record.endTime,
        overtime_logs: record.overtimeLogs,
        actual_duration_hours: record.actualDurationHours,
        daily_wage_fixed: record.dailyWageFixed,
        real_hourly_rate: record.realHourlyRate,
        is_standard_met: record.isStandardMet
    };

    const { error } = await supabase
        .from('work_records')
        .upsert(payload, { onConflict: 'user_id, date' });

    if (error) return res.status(500).json({ error: error.message });
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
