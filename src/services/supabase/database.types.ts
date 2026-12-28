import type { ReminderFrequency, ThemePreference } from '@/types/models';

/**
 * Typed description of the Supabase schema (public). Kept in sync with
 * `supabase/migrations/0001_init.sql` so queries are fully typed.
 */
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          timezone: string;
          onboarding_completed: boolean;
          plan_tier: 'free' | 'premium';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string;
          timezone?: string;
          onboarding_completed?: boolean;
          plan_tier?: 'free' | 'premium';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          timezone?: string;
          onboarding_completed?: boolean;
          plan_tier?: 'free' | 'premium';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      hydration_preferences: {
        Row: {
          user_id: string;
          daily_goal_ml: number;
          reminders_enabled: boolean;
          reminder_start_time: string;
          reminder_end_time: string;
          reminder_frequency: ReminderFrequency;
          reminder_interval_minutes: number;
          reminder_times: string[];
          reminder_days: number[];
          theme: ThemePreference;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          daily_goal_ml?: number;
          reminders_enabled?: boolean;
          reminder_start_time?: string;
          reminder_end_time?: string;
          reminder_frequency?: ReminderFrequency;
          reminder_interval_minutes?: number;
          reminder_times?: string[];
          reminder_days?: number[];
          theme?: ThemePreference;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          daily_goal_ml?: number;
          reminders_enabled?: boolean;
          reminder_start_time?: string;
          reminder_end_time?: string;
          reminder_frequency?: ReminderFrequency;
          reminder_interval_minutes?: number;
          reminder_times?: string[];
          reminder_days?: number[];
          theme?: ThemePreference;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'hydration_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      water_entries: {
        Row: {
          id: string;
          user_id: string;
          amount_ml: number;
          consumed_at: string;
          deleted_at: string | null;
          client_updated_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          amount_ml: number;
          consumed_at: string;
          deleted_at?: string | null;
          client_updated_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          amount_ml?: number;
          consumed_at?: string;
          deleted_at?: string | null;
          client_updated_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'water_entries_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
