export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          edition_id: string | null
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          edition_id?: string | null
          id?: string
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          edition_id?: string | null
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      budget_categories: {
        Row: {
          created_at: string
          edition_id: string
          id: string
          name: string
          planned_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edition_id: string
          id?: string
          name: string
          planned_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          edition_id?: string
          id?: string
          name?: string
          planned_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_categories_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_members: {
        Row: {
          commission_id: string
          created_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          commission_id: string
          created_at?: string
          profile_id: string
        }
        Update: {
          commission_id?: string
          created_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_members_commission_id_fkey"
            columns: ["commission_id"]
            isOneToOne: false
            referencedRelation: "commissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      commissions: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          edition_id: string
          id: string
          lead_id: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          edition_id: string
          id?: string
          lead_id?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          edition_id?: string
          id?: string
          lead_id?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commissions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      delegation_members: {
        Row: {
          created_at: string
          full_name: string
          id: string
          protocol_profile_id: string
          role: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          protocol_profile_id: string
          role?: string | null
          title?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          protocol_profile_id?: string
          role?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delegation_members_protocol_profile_id_fkey"
            columns: ["protocol_profile_id"]
            isOneToOne: false
            referencedRelation: "protocol_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          confidentiality: Database["public"]["Enums"]["confidentiality"]
          created_at: string
          created_by: string | null
          description: string | null
          document_date: string | null
          edition_id: string
          file_name: string
          file_path: string
          id: string
          is_archived: boolean
          mime_type: string | null
          reference: string | null
          size: number | null
          title: string
          type: Database["public"]["Enums"]["document_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confidentiality?: Database["public"]["Enums"]["confidentiality"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_date?: string | null
          edition_id: string
          file_name: string
          file_path: string
          id?: string
          is_archived?: boolean
          mime_type?: string | null
          reference?: string | null
          size?: number | null
          title: string
          type?: Database["public"]["Enums"]["document_type"]
          updated_at?: string
        }
        Update: {
          confidentiality?: Database["public"]["Enums"]["confidentiality"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_date?: string | null
          edition_id?: string
          file_name?: string
          file_path?: string
          id?: string
          is_archived?: boolean
          mime_type?: string | null
          reference?: string | null
          size?: number | null
          title?: string
          type?: Database["public"]["Enums"]["document_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      editions: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          created_by: string | null
          currency: string
          end_date: string | null
          id: string
          is_current: boolean
          name: string
          start_date: string | null
          status: Database["public"]["Enums"]["edition_status"]
          theme: string | null
          timezone: string
          updated_at: string
          venue: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          end_date?: string | null
          id?: string
          is_current?: boolean
          name: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["edition_status"]
          theme?: string | null
          timezone?: string
          updated_at?: string
          venue?: string | null
          year: number
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          end_date?: string | null
          id?: string
          is_current?: boolean
          name?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["edition_status"]
          theme?: string | null
          timezone?: string
          updated_at?: string
          venue?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "editions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_receipts: {
        Row: {
          created_at: string
          created_by: string | null
          expense_id: string
          file_name: string
          file_path: string
          id: string
          size: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expense_id: string
          file_name: string
          file_path: string
          id?: string
          size?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expense_id?: string
          file_name?: string
          file_path?: string
          id?: string
          size?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_receipts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_receipts_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category_id: string | null
          committed_at: string | null
          created_at: string
          created_by: string | null
          edition_id: string
          id: string
          label: string
          notes: string | null
          paid_at: string | null
          responsible_id: string | null
          status: Database["public"]["Enums"]["expense_status"]
          supplier_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id?: string | null
          committed_at?: string | null
          created_at?: string
          created_by?: string | null
          edition_id: string
          id?: string
          label: string
          notes?: string | null
          paid_at?: string | null
          responsible_id?: string | null
          status?: Database["public"]["Enums"]["expense_status"]
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          category_id?: string | null
          committed_at?: string | null
          created_at?: string
          created_by?: string | null
          edition_id?: string
          id?: string
          label?: string
          notes?: string | null
          paid_at?: string | null
          responsible_id?: string | null
          status?: Database["public"]["Enums"]["expense_status"]
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "budget_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_responsible_id_fkey"
            columns: ["responsible_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_companions: {
        Row: {
          created_at: string
          full_name: string
          guest_id: string
          id: string
          phone: string | null
          role: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          guest_id: string
          id?: string
          phone?: string | null
          role?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          guest_id?: string
          id?: string
          phone?: string | null
          role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guest_companions_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          attendance: Database["public"]["Enums"]["attendance_status"]
          category: Database["public"]["Enums"]["guest_category"]
          country: string | null
          created_at: string
          created_by: string | null
          edition_id: string
          email: string | null
          first_name: string
          id: string
          invitation_status: Database["public"]["Enums"]["invitation_status"]
          is_vip: boolean
          last_name: string
          notes: string | null
          organization: string | null
          phone: string | null
          photo_path: string | null
          title_function: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance?: Database["public"]["Enums"]["attendance_status"]
          category?: Database["public"]["Enums"]["guest_category"]
          country?: string | null
          created_at?: string
          created_by?: string | null
          edition_id: string
          email?: string | null
          first_name?: string
          id?: string
          invitation_status?: Database["public"]["Enums"]["invitation_status"]
          is_vip?: boolean
          last_name: string
          notes?: string | null
          organization?: string | null
          phone?: string | null
          photo_path?: string | null
          title_function?: string | null
          updated_at?: string
        }
        Update: {
          attendance?: Database["public"]["Enums"]["attendance_status"]
          category?: Database["public"]["Enums"]["guest_category"]
          country?: string | null
          created_at?: string
          created_by?: string | null
          edition_id?: string
          email?: string | null
          first_name?: string
          id?: string
          invitation_status?: Database["public"]["Enums"]["invitation_status"]
          is_vip?: boolean
          last_name?: string
          notes?: string | null
          organization?: string | null
          phone?: string | null
          photo_path?: string | null
          title_function?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      incidents: {
        Row: {
          assignee_id: string | null
          commission_id: string | null
          created_at: string
          description: string | null
          edition_id: string
          id: string
          reported_by: string | null
          resolution: string | null
          resolved_at: string | null
          severity: Database["public"]["Enums"]["incident_severity"]
          status: Database["public"]["Enums"]["incident_status"]
          task_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          commission_id?: string | null
          created_at?: string
          description?: string | null
          edition_id: string
          id?: string
          reported_by?: string | null
          resolution?: string | null
          resolved_at?: string | null
          severity?: Database["public"]["Enums"]["incident_severity"]
          status?: Database["public"]["Enums"]["incident_status"]
          task_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          commission_id?: string | null
          created_at?: string
          description?: string | null
          edition_id?: string
          id?: string
          reported_by?: string | null
          resolution?: string | null
          resolved_at?: string | null
          severity?: Database["public"]["Enums"]["incident_severity"]
          status?: Database["public"]["Enums"]["incident_status"]
          task_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidents_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_commission_id_fkey"
            columns: ["commission_id"]
            isOneToOne: false
            referencedRelation: "commissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      media_files: {
        Row: {
          category: Database["public"]["Enums"]["media_category"]
          created_at: string
          created_by: string | null
          description: string | null
          edition_id: string
          file_name: string
          file_path: string
          folder_id: string | null
          id: string
          mime_type: string | null
          size: number | null
          tags: string[]
          title: string
          visibility: Database["public"]["Enums"]["media_visibility"]
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["media_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          edition_id: string
          file_name: string
          file_path: string
          folder_id?: string | null
          id?: string
          mime_type?: string | null
          size?: number | null
          tags?: string[]
          title: string
          visibility?: Database["public"]["Enums"]["media_visibility"]
        }
        Update: {
          category?: Database["public"]["Enums"]["media_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          edition_id?: string
          file_name?: string
          file_path?: string
          folder_id?: string | null
          id?: string
          mime_type?: string | null
          size?: number | null
          tags?: string[]
          title?: string
          visibility?: Database["public"]["Enums"]["media_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "media_files_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_files_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_files_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "media_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      media_folders: {
        Row: {
          created_at: string
          created_by: string | null
          edition_id: string
          id: string
          name: string
          parent_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          edition_id: string
          id?: string
          name: string
          parent_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          edition_id?: string
          id?: string
          name?: string
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_folders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_folders_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "media_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          notify_announcement: boolean
          notify_deadline: boolean
          notify_incident: boolean
          notify_overdue: boolean
          notify_program: boolean
          notify_task_assigned: boolean
          notify_task_updated: boolean
          profile_id: string
          reminder_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          notify_announcement?: boolean
          notify_deadline?: boolean
          notify_incident?: boolean
          notify_overdue?: boolean
          notify_program?: boolean
          notify_task_assigned?: boolean
          notify_task_updated?: boolean
          profile_id: string
          reminder_days?: number
          updated_at?: string
        }
        Update: {
          notify_announcement?: boolean
          notify_deadline?: boolean
          notify_incident?: boolean
          notify_overdue?: boolean
          notify_program?: boolean
          notify_task_assigned?: boolean
          notify_task_updated?: boolean
          profile_id?: string
          reminder_days?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          dedupe_key: string | null
          edition_id: string | null
          id: string
          link: string | null
          read_at: string | null
          recipient_id: string
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          edition_id?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          recipient_id: string
          title: string
          type: string
        }
        Update: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          edition_id?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          recipient_id?: string
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          job_title: string | null
          must_change_password: boolean
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string
          id: string
          is_active?: boolean
          job_title?: string | null
          must_change_password?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          job_title?: string | null
          must_change_password?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      protocol_profiles: {
        Row: {
          accommodation: string | null
          arrival_at: string | null
          arrival_place: string | null
          created_at: string
          delegation_name: string | null
          departure_at: string | null
          driver_name: string | null
          driver_phone: string | null
          edition_id: string
          guest_id: string
          id: string
          official_title: string | null
          precedence_rank: number | null
          reception_status: Database["public"]["Enums"]["reception_status"]
          room_details: string | null
          seat_number: string | null
          seating_zone: string | null
          special_instructions: string | null
          transport_mode: string | null
          updated_at: string
          vehicle: string | null
        }
        ComputedFields: never
        Insert: {
          accommodation?: string | null
          arrival_at?: string | null
          arrival_place?: string | null
          created_at?: string
          delegation_name?: string | null
          departure_at?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          edition_id: string
          guest_id: string
          id?: string
          official_title?: string | null
          precedence_rank?: number | null
          reception_status?: Database["public"]["Enums"]["reception_status"]
          room_details?: string | null
          seat_number?: string | null
          seating_zone?: string | null
          special_instructions?: string | null
          transport_mode?: string | null
          updated_at?: string
          vehicle?: string | null
        }
        Update: {
          accommodation?: string | null
          arrival_at?: string | null
          arrival_place?: string | null
          created_at?: string
          delegation_name?: string | null
          departure_at?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          edition_id?: string
          guest_id?: string
          id?: string
          official_title?: string | null
          precedence_rank?: number | null
          reception_status?: Database["public"]["Enums"]["reception_status"]
          room_details?: string | null
          seat_number?: string | null
          seating_zone?: string | null
          special_instructions?: string | null
          transport_mode?: string | null
          updated_at?: string
          vehicle?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "protocol_profiles_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "protocol_profiles_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: true
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          capacity: number | null
          created_at: string
          edition_id: string
          id: string
          location: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          created_at?: string
          edition_id: string
          id?: string
          location?: string | null
          name: string
        }
        Update: {
          capacity?: number | null
          created_at?: string
          edition_id?: string
          id?: string
          location?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_speakers: {
        Row: {
          role: string
          session_id: string
          speaker_id: string
          speaking_order: number
        }
        ComputedFields: never
        Insert: {
          role?: string
          session_id: string
          speaker_id: string
          speaking_order?: number
        }
        Update: {
          role?: string
          session_id?: string
          speaker_id?: string
          speaking_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "session_speakers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_speakers_speaker_id_fkey"
            columns: ["speaker_id"]
            isOneToOne: false
            referencedRelation: "speakers"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          edition_id: string
          ends_at: string
          id: string
          position: number
          room_id: string | null
          starts_at: string
          status: Database["public"]["Enums"]["session_status"]
          title: string
          type: Database["public"]["Enums"]["session_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          edition_id: string
          ends_at: string
          id?: string
          position?: number
          room_id?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["session_status"]
          title: string
          type?: Database["public"]["Enums"]["session_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          edition_id?: string
          ends_at?: string
          id?: string
          position?: number
          room_id?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["session_status"]
          title?: string
          type?: Database["public"]["Enums"]["session_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      speaker_documents: {
        Row: {
          created_at: string
          created_by: string | null
          file_name: string
          file_path: string
          id: string
          size: number | null
          speaker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_name: string
          file_path: string
          id?: string
          size?: number | null
          speaker_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_name?: string
          file_path?: string
          id?: string
          size?: number | null
          speaker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "speaker_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "speaker_documents_speaker_id_fkey"
            columns: ["speaker_id"]
            isOneToOne: false
            referencedRelation: "speakers"
            referencedColumns: ["id"]
          },
        ]
      }
      speakers: {
        Row: {
          bio: string | null
          confirmation_status: Database["public"]["Enums"]["confirmation_status"]
          country: string | null
          created_at: string
          created_by: string | null
          edition_id: string
          email: string | null
          full_name: string
          guest_id: string | null
          id: string
          institution: string | null
          phone: string | null
          photo_path: string | null
          title_function: string | null
          topic: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          confirmation_status?: Database["public"]["Enums"]["confirmation_status"]
          country?: string | null
          created_at?: string
          created_by?: string | null
          edition_id: string
          email?: string | null
          full_name: string
          guest_id?: string | null
          id?: string
          institution?: string | null
          phone?: string | null
          photo_path?: string | null
          title_function?: string | null
          topic?: string | null
          updated_at?: string
        }
        Update: {
          bio?: string | null
          confirmation_status?: Database["public"]["Enums"]["confirmation_status"]
          country?: string | null
          created_at?: string
          created_by?: string | null
          edition_id?: string
          email?: string | null
          full_name?: string
          guest_id?: string | null
          id?: string
          institution?: string | null
          phone?: string | null
          photo_path?: string | null
          title_function?: string | null
          topic?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "speakers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "speakers_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "speakers_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          contact_name: string | null
          created_at: string
          edition_id: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          contact_name?: string | null
          created_at?: string
          edition_id: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
        }
        Update: {
          contact_name?: string | null
          created_at?: string
          edition_id?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
      task_attachments: {
        Row: {
          created_at: string
          created_by: string | null
          file_name: string
          file_path: string
          id: string
          size: number | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_name: string
          file_path: string
          id?: string
          size?: number | null
          task_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_name?: string
          file_path?: string
          id?: string
          size?: number | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_attachments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          task_id: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assignee_id: string | null
          blocked_reason: string | null
          commission_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          edition_id: string
          id: string
          is_blocked: boolean
          position: number
          priority: Database["public"]["Enums"]["task_priority"]
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
          can_manage_task: boolean | null
          can_view_task: boolean | null
        }
        ComputedFields: "can_manage_task" | "can_view_task"
        Insert: {
          assignee_id?: string | null
          blocked_reason?: string | null
          commission_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          edition_id: string
          id?: string
          is_blocked?: boolean
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          blocked_reason?: string | null
          commission_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          edition_id?: string
          id?: string
          is_blocked?: boolean
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_commission_id_fkey"
            columns: ["commission_id"]
            isOneToOne: false
            referencedRelation: "commissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "editions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_edit_document: {
        Args: { t: Database["public"]["Enums"]["document_type"] }
        Returns: boolean
      }
      can_manage_task: {
        Args: {
          t: Omit<
            Database["public"]["Tables"]["tasks"]["Row"],
            Database["public"]["Tables"]["tasks"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      can_view_document: {
        Args: {
          c: Database["public"]["Enums"]["confidentiality"]
          t: Database["public"]["Enums"]["document_type"]
        }
        Returns: boolean
      }
      can_view_media: {
        Args: { v: Database["public"]["Enums"]["media_visibility"] }
        Returns: boolean
      }
      can_view_task: {
        Args: {
          t: Omit<
            Database["public"]["Tables"]["tasks"]["Row"],
            Database["public"]["Tables"]["tasks"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      can_view_task_id: { Args: { tid: string }; Returns: boolean }
      current_app_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      edition_is_writable: { Args: { eid: string }; Returns: boolean }
      has_any_role: {
        Args: { roles: Database["public"]["Enums"]["app_role"][] }
        Returns: boolean
      }
      has_role_in: { Args: { roles: string[] }; Returns: boolean }
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_commission_lead: { Args: { cid: string }; Returns: boolean }
      notify: {
        Args: {
          p_body: string
          p_dedupe?: string
          p_edition: string
          p_link: string
          p_recipient: string
          p_title: string
          p_type: string
        }
        Returns: undefined
      }
      path_edition_writable: { Args: { path: string }; Returns: boolean }
      send_task_reminders: { Args: Record<PropertyKey, never>; Returns: number }
      task_edition_writable: { Args: { tid: string }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "admin"
        | "direction"
        | "commission_lead"
        | "member"
        | "protocol"
        | "finance"
        | "communication"
      attendance_status: "en_attente" | "confirme" | "absent"
      confidentiality: "interne" | "restreint" | "confidentiel"
      confirmation_status: "pressenti" | "invite" | "confirme" | "decline"
      document_type:
        | "invitation"
        | "lettre_officielle"
        | "courrier"
        | "contrat"
        | "convention"
        | "rapport"
        | "note_interne"
        | "document_protocolaire"
        | "autre"
      edition_status: "preparation" | "active" | "archived"
      expense_status: "engagee" | "payee" | "en_attente" | "annulee"
      guest_category:
        | "ministre"
        | "ambassadeur"
        | "organisation_internationale"
        | "partenaire"
        | "dirigeant"
        | "entrepreneur"
        | "journaliste"
        | "participant"
        | "autre"
      incident_severity: "moyenne" | "haute" | "critique"
      incident_status: "ouvert" | "en_traitement" | "resolu"
      invitation_status: "a_inviter" | "invite" | "relance" | "decline"
      media_category:
        | "photo"
        | "video"
        | "affiche"
        | "logo"
        | "visuel_panel"
        | "communique"
        | "discours"
        | "presentation"
        | "autre"
      media_visibility: "tous" | "communication" | "direction"
      reception_status:
        | "prevu"
        | "en_route"
        | "accueilli"
        | "installe"
        | "parti"
      session_status: "prevu" | "confirme" | "reporte" | "annule"
      session_type:
        | "ceremonie"
        | "conference"
        | "panel"
        | "atelier"
        | "pause"
        | "autre"
      task_priority: "basse" | "normale" | "haute" | "urgente"
      task_status: "a_faire" | "en_cours" | "en_attente" | "termine" | "annule"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "direction",
        "commission_lead",
        "member",
        "protocol",
        "finance",
        "communication",
      ],
      attendance_status: ["en_attente", "confirme", "absent"],
      confidentiality: ["interne", "restreint", "confidentiel"],
      confirmation_status: ["pressenti", "invite", "confirme", "decline"],
      document_type: [
        "invitation",
        "lettre_officielle",
        "courrier",
        "contrat",
        "convention",
        "rapport",
        "note_interne",
        "document_protocolaire",
        "autre",
      ],
      edition_status: ["preparation", "active", "archived"],
      expense_status: ["engagee", "payee", "en_attente", "annulee"],
      guest_category: [
        "ministre",
        "ambassadeur",
        "organisation_internationale",
        "partenaire",
        "dirigeant",
        "entrepreneur",
        "journaliste",
        "participant",
        "autre",
      ],
      incident_severity: ["moyenne", "haute", "critique"],
      incident_status: ["ouvert", "en_traitement", "resolu"],
      invitation_status: ["a_inviter", "invite", "relance", "decline"],
      media_category: [
        "photo",
        "video",
        "affiche",
        "logo",
        "visuel_panel",
        "communique",
        "discours",
        "presentation",
        "autre",
      ],
      media_visibility: ["tous", "communication", "direction"],
      reception_status: ["prevu", "en_route", "accueilli", "installe", "parti"],
      session_status: ["prevu", "confirme", "reporte", "annule"],
      session_type: [
        "ceremonie",
        "conference",
        "panel",
        "atelier",
        "pause",
        "autre",
      ],
      task_priority: ["basse", "normale", "haute", "urgente"],
      task_status: ["a_faire", "en_cours", "en_attente", "termine", "annule"],
    },
  },
} as const

