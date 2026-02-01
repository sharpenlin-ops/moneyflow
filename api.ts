import { supabase } from './supabaseClient';
import { UserSettings, WishItem, WorkRecord } from './types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
            ...options?.headers,
        },
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || `Request failed: ${response.statusText}`);
    }

    return response.json();
}

export const api = {
    // Settings
    getSettings: () => request<UserSettings>('/settings'),
    saveSettings: (settings: UserSettings) => request<{ success: true, data: any }>('/settings', {
        method: 'POST',
        body: JSON.stringify(settings),
    }),

    // Wishlist
    getWishlist: () => request<WishItem[]>('/wishlist'),
    syncWishlistItem: (item: WishItem) => request<{ success: true }>('/wishlist', {
        method: 'POST',
        body: JSON.stringify(item),
    }),
    deleteWishlistItem: (id: string) => request<{ success: true }>(`/wishlist/${id}`, {
        method: 'DELETE',
    }),

    // Records
    getRecords: () => request<WorkRecord[]>('/records'),
    syncRecord: (record: WorkRecord) => request<{ success: true }>('/records', {
        method: 'POST',
        body: JSON.stringify(record),
    }),
};
