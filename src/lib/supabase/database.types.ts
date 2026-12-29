
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "chores": {
                  Row: {
                    "created_at": string,"every": string,"id": string,"last_done_on": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"every": string,"id": string,"last_done_on"?: string | null,"title": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"every"?: string,"id"?: string,"last_done_on"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"daily_checkins": {
                  Row: {
                    "checkin_date": string,"energy": number | null,"id": string,"mood": string | null,"sleep_minutes": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checkin_date": string,"energy"?: number | null,"id"?: string,"mood"?: string | null,"sleep_minutes"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "checkin_date"?: string,"energy"?: number | null,"id"?: string,"mood"?: string | null,"sleep_minutes"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"garden_blooms": {
                  Row: {
                    "bloomed_on": string,"created_at": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bloomed_on": string,"created_at"?: string,"id"?: string,"user_id"?: string
                  }
                  Update: {
                    "bloomed_on"?: string,"created_at"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"grimoire_favorites": {
                  Row: {
                    "created_at": string,"id": string,"page": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"page": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"page"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"grimoire_notes": {
                  Row: {
                    "content": string,"created_at": string,"id": string,"page": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"id"?: string,"page": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"id"?: string,"page"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"habit_logs": {
                  Row: {
                    "created_at": string,"habit_id": string,"id": string,"log_date": string,"taps": (string)[],"target": number,"user_id": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"habit_id": string,"id"?: string,"log_date": string,"taps"?: (string)[],"target"?: number,"user_id"?: string,"value"?: number
                  }
                  Update: {
                    "created_at"?: string,"habit_id"?: string,"id"?: string,"log_date"?: string,"taps"?: (string)[],"target"?: number,"user_id"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "habit_logs_habit_fkey"
      columns: ["habit_id","user_id"]
isOneToOne: false
      referencedRelation: "habits"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"habits": {
                  Row: {
                    "archived_at": string | null,"color": string | null,"created_at": string,"days_of_week": (number)[],"icon": string | null,"id": string,"metric": string | null,"name": string,"position": number,"target_per_day": number,"unit": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"color"?: string | null,"created_at"?: string,"days_of_week"?: (number)[],"icon"?: string | null,"id"?: string,"metric"?: string | null,"name": string,"position"?: number,"target_per_day"?: number,"unit"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"color"?: string | null,"created_at"?: string,"days_of_week"?: (number)[],"icon"?: string | null,"id"?: string,"metric"?: string | null,"name"?: string,"position"?: number,"target_per_day"?: number,"unit"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"inspirations": {
                  Row: {
                    "author": string | null,"created_at": string,"height": number | null,"id": string,"is_favorite": boolean,"quote": string | null,"user_id": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author"?: string | null,"created_at"?: string,"height"?: number | null,"id": string,"is_favorite"?: boolean,"quote"?: string | null,"user_id"?: string,"width"?: number | null
                  }
                  Update: {
                    "author"?: string | null,"created_at"?: string,"height"?: number | null,"id"?: string,"is_favorite"?: boolean,"quote"?: string | null,"user_id"?: string,"width"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"journal_entries": {
                  Row: {
                    "answers": (string)[],"content": string,"created_at": string,"entry_date": string,"entry_type": string,"id": string,"is_favorite": boolean,"keywords": (string)[],"mood": string | null,"search": unknown,"title": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers"?: (string)[],"content"?: string,"created_at"?: string,"entry_date": string,"entry_type"?: string,"id"?: string,"is_favorite"?: boolean,"keywords"?: (string)[],"mood"?: string | null,"search"?: never,"title"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "answers"?: (string)[],"content"?: string,"created_at"?: string,"entry_date"?: string,"entry_type"?: string,"id"?: string,"is_favorite"?: boolean,"keywords"?: (string)[],"mood"?: string | null,"search"?: never,"title"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"journal_passkeys": {
                  Row: {
                    "counter": number,"created_at": string,"credential_id": string,"device": string,"id": string,"public_key": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "counter"?: number,"created_at"?: string,"credential_id": string,"device": string,"id"?: string,"public_key": string,"user_id"?: string
                  }
                  Update: {
                    "counter"?: number,"created_at"?: string,"credential_id"?: string,"device"?: string,"id"?: string,"public_key"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"journal_photos": {
                  Row: {
                    "created_at": string,"entry_id": string,"height": number,"id": string,"user_id": string,"width": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"entry_id": string,"height": number,"id": string,"user_id"?: string,"width": number
                  }
                  Update: {
                    "created_at"?: string,"entry_id"?: string,"height"?: number,"id"?: string,"user_id"?: string,"width"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "journal_photos_entry_fkey"
      columns: ["entry_id","user_id"]
isOneToOne: false
      referencedRelation: "journal_entries"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"meal_plans": {
                  Row: {
                    "created_at": string,"id": string,"plan_date": string,"recipe_id": string | null,"slot": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"plan_date": string,"recipe_id"?: string | null,"slot": string,"title": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"plan_date"?: string,"recipe_id"?: string | null,"slot"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meal_plans_recipe_fkey"
      columns: ["recipe_id","user_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"moon_events": {
                  Row: {
                    "happens_at": string,"phase": string
                  }
                  ComputedFields: never
                  Insert: {
                    "happens_at": string,"phase": string
                  }
                  Update: {
                    "happens_at"?: string,"phase"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "auto_night": boolean,"birth_date": string | null,"city": string | null,"city_lat": number | null,"city_lon": number | null,"created_at": string,"defaults_seeded_at": string | null,"display_name": string | null,"id": string,"journal_lock": boolean,"theme": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_night"?: boolean,"birth_date"?: string | null,"city"?: string | null,"city_lat"?: number | null,"city_lon"?: number | null,"created_at"?: string,"defaults_seeded_at"?: string | null,"display_name"?: string | null,"id": string,"journal_lock"?: boolean,"theme"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "auto_night"?: boolean,"birth_date"?: string | null,"city"?: string | null,"city_lat"?: number | null,"city_lon"?: number | null,"created_at"?: string,"defaults_seeded_at"?: string | null,"display_name"?: string | null,"id"?: string,"journal_lock"?: boolean,"theme"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"failure_count": number,"id": string,"last_success_at": string | null,"p256dh": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"failure_count"?: number,"id"?: string,"last_success_at"?: string | null,"p256dh": string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"failure_count"?: number,"id"?: string,"last_success_at"?: string | null,"p256dh"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recipes": {
                  Row: {
                    "created_at": string,"id": string,"ingredients": string,"is_favorite": boolean,"preparation": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"ingredients"?: string,"is_favorite"?: boolean,"preparation"?: string,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"ingredients"?: string,"is_favorite"?: boolean,"preparation"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reminders": {
                  Row: {
                    "body": string | null,"created_at": string,"days_of_week": (number)[],"enabled": boolean,"fire_at": string | null,"id": string,"interval_minutes": number | null,"kind": string,"last_sent_at": string | null,"moon_phase": string | null,"next_fire_at": string | null,"source_id": string | null,"source_type": string | null,"time_of_day": string | null,"timezone": string,"title": string,"url": string | null,"user_id": string,"window_end": string | null,"window_start": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"days_of_week"?: (number)[],"enabled"?: boolean,"fire_at"?: string | null,"id"?: string,"interval_minutes"?: number | null,"kind"?: string,"last_sent_at"?: string | null,"moon_phase"?: string | null,"next_fire_at"?: string | null,"source_id"?: string | null,"source_type"?: string | null,"time_of_day"?: string | null,"timezone"?: string,"title": string,"url"?: string | null,"user_id"?: string,"window_end"?: string | null,"window_start"?: string | null
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"days_of_week"?: (number)[],"enabled"?: boolean,"fire_at"?: string | null,"id"?: string,"interval_minutes"?: number | null,"kind"?: string,"last_sent_at"?: string | null,"moon_phase"?: string | null,"next_fire_at"?: string | null,"source_id"?: string | null,"source_type"?: string | null,"time_of_day"?: string | null,"timezone"?: string,"title"?: string,"url"?: string | null,"user_id"?: string,"window_end"?: string | null,"window_start"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"routine_completions": {
                  Row: {
                    "completed_on": string,"id": string,"routine_id": string,"steps_done": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_on": string,"id"?: string,"routine_id": string,"steps_done"?: number,"user_id"?: string
                  }
                  Update: {
                    "completed_on"?: string,"id"?: string,"routine_id"?: string,"steps_done"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "routine_completions_routine_fkey"
      columns: ["routine_id","user_id"]
isOneToOne: false
      referencedRelation: "routines"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"routine_steps": {
                  Row: {
                    "description": string | null,"duration_minutes": number | null,"id": string,"opens": string | null,"position": number,"routine_id": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"duration_minutes"?: number | null,"id"?: string,"opens"?: string | null,"position"?: number,"routine_id": string,"title": string,"user_id"?: string
                  }
                  Update: {
                    "description"?: string | null,"duration_minutes"?: number | null,"id"?: string,"opens"?: string | null,"position"?: number,"routine_id"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "routine_steps_routine_fkey"
      columns: ["routine_id","user_id"]
isOneToOne: false
      referencedRelation: "routines"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"routines": {
                  Row: {
                    "created_at": string,"days_of_week": (number)[],"icon": string | null,"id": string,"moment": string,"name": string,"position": number,"scheduled_time": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days_of_week"?: (number)[],"icon"?: string | null,"id"?: string,"moment"?: string,"name": string,"position"?: number,"scheduled_time"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"days_of_week"?: (number)[],"icon"?: string | null,"id"?: string,"moment"?: string,"name"?: string,"position"?: number,"scheduled_time"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"shopping_items": {
                  Row: {
                    "aisle": string,"checked_at": string | null,"created_at": string,"id": string,"label": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aisle": string,"checked_at"?: string | null,"created_at"?: string,"id": string,"label": string,"user_id"?: string
                  }
                  Update: {
                    "aisle"?: string,"checked_at"?: string | null,"created_at"?: string,"id"?: string,"label"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tarot_draws": {
                  Row: {
                    "card": string,"created_at": string,"draw_date": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "card": string,"created_at"?: string,"draw_date": string,"id"?: string,"user_id"?: string
                  }
                  Update: {
                    "card"?: string,"created_at"?: string,"draw_date"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tasks": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"due_date": string | null,"due_time": string | null,"id": string,"is_priority": boolean,"notes": string | null,"position": number,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"due_date"?: string | null,"due_time"?: string | null,"id"?: string,"is_priority"?: boolean,"notes"?: string | null,"position"?: number,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"due_date"?: string | null,"due_time"?: string | null,"id"?: string,"is_priority"?: boolean,"notes"?: string | null,"position"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"universe_items": {
                  Row: {
                    "created_at": string,"habit_id": string | null,"id": string,"inspiration_id": string | null,"routine_id": string | null,"universe_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"habit_id"?: string | null,"id"?: string,"inspiration_id"?: string | null,"routine_id"?: string | null,"universe_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"habit_id"?: string | null,"id"?: string,"inspiration_id"?: string | null,"routine_id"?: string | null,"universe_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "universe_items_habit_fkey"
      columns: ["habit_id","user_id"]
isOneToOne: false
      referencedRelation: "habits"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "universe_items_inspiration_fkey"
      columns: ["inspiration_id","user_id"]
isOneToOne: false
      referencedRelation: "inspirations"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "universe_items_routine_fkey"
      columns: ["routine_id","user_id"]
isOneToOne: false
      referencedRelation: "routines"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "universe_items_universe_fkey"
      columns: ["universe_id","user_id"]
isOneToOne: false
      referencedRelation: "universes"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"universes": {
                  Row: {
                    "accent": string,"cover_id": string | null,"created_at": string,"id": string,"illustration": string,"name": string,"position": number,"tagline": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accent": string,"cover_id"?: string | null,"created_at"?: string,"id"?: string,"illustration": string,"name": string,"position"?: number,"tagline"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "accent"?: string,"cover_id"?: string | null,"created_at"?: string,"id"?: string,"illustration"?: string,"name"?: string,"position"?: number,"tagline"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "universes_cover_fkey"
      columns: ["cover_id","user_id"]
isOneToOne: false
      referencedRelation: "inspirations"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workout_sets": {
                  Row: {
                    "exercise": string,"id": string,"position": number,"reps": number | null,"sets": number,"user_id": string,"weight_kg": number | null,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "exercise": string,"id"?: string,"position": number,"reps"?: number | null,"sets"?: number,"user_id"?: string,"weight_kg"?: number | null,"workout_id": string
                  }
                  Update: {
                    "exercise"?: string,"id"?: string,"position"?: number,"reps"?: number | null,"sets"?: number,"user_id"?: string,"weight_kg"?: number | null,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_sets_workout_fkey"
      columns: ["workout_id","user_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workouts": {
                  Row: {
                    "created_at": string,"duration_minutes": number | null,"feeling": number | null,"id": string,"kind": string,"note": string | null,"updated_at": string,"user_id": string,"workout_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"duration_minutes"?: number | null,"feeling"?: number | null,"id": string,"kind": string,"note"?: string | null,"updated_at"?: string,"user_id"?: string,"workout_date": string
                  }
                  Update: {
                    "created_at"?: string,"duration_minutes"?: number | null,"feeling"?: number | null,"id"?: string,"kind"?: string,"note"?: string | null,"updated_at"?: string,"user_id"?: string,"workout_date"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "allow_attempt":
{ Args: { "p_key": string,"p_max": number }; Returns: boolean
                           },
"claim_due_reminders":
{ Args: { "p_limit"?: number }; Returns: {
              "body": string | null,
"created_at": string,
"days_of_week": (number)[],
"enabled": boolean,
"fire_at": string | null,
"id": string,
"interval_minutes": number | null,
"kind": string,
"last_sent_at": string | null,
"moon_phase": string | null,
"next_fire_at": string | null,
"source_id": string | null,
"source_type": string | null,
"time_of_day": string | null,
"timezone": string,
"title": string,
"url": string | null,
"user_id": string,
"window_end": string | null,
"window_start": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "reminders"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_orphan_photos":
{ Args: { "p_bucket"?: string,"p_limit"?: number }; Returns: string[]
                           },
"draw_tarot_card":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"garden_days":
{ Args: { "p_from": string,"p_to": string,"p_user": string }; Returns: {
              "bloomed": boolean,"day": string,"met": number,"planned": number
            }[]
                           },
"heartbeat_age_seconds":
{ Args: { "p_name": string }; Returns: number
                           },
"increment_habit":
{ Args: { "p_date": string,"p_delta"?: number,"p_habit_id": string,"p_tap"?: string }; Returns: number
                           },
"is_valid_timezone":
{ Args: { "p_tz": string }; Returns: boolean
                           },
"journal_by_keyword":
{ Args: { "p_keyword": string,"p_limit"?: number }; Returns: {
              "answers": (string)[],
"content": string,
"created_at": string,
"entry_date": string,
"entry_type": string,
"id": string,
"is_favorite": boolean,
"keywords": (string)[],
"mood": string | null,
"search": unknown,
"title": string | null,
"updated_at": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "journal_entries"
        isOneToOne: false
        isSetofReturn: true
      } },
"journal_keywords":
{ Args: { "p_limit"?: number }; Returns: {
              "keyword": string,"pages": number
            }[]
                           },
"last_exercises":
{ Args: Record<PropertyKey, never>; Returns: {
              "exercise": string,"reps": number,"sets": number,"weight_kg": number,"workout_date": string,"workout_id": string
            }[]
                           },
"next_interval_occurrence":
{ Args: { "p_after": string,"p_days": (number)[],"p_end": string,"p_every": number,"p_start": string,"p_tz": string }; Returns: string
                           },
"next_moon_occurrence":
{ Args: { "p_after": string,"p_phase": string,"p_time": string,"p_tz": string }; Returns: string
                           },
"next_occurrence":
{ Args: { "p_after": string,"p_days": (number)[],"p_time": string,"p_tz": string }; Returns: string
                           },
"profile_stats":
{ Args: { "p_today": string }; Returns: {
              "active_days": number,"flowers": number,"streak": number
            }[]
                           },
"record_heartbeat":
{ Args: { "p_name": string }; Returns: undefined
                           },
"record_push_results":
{ Args: { "p_failed": (string)[],"p_succeeded": (string)[] }; Returns: number
                           },
"reminder_next":
{ Args: { "p_after": string,"p_days": (number)[],"p_end": string,"p_every": number,"p_fire_at": string,"p_kind": string,"p_moon": string,"p_start": string,"p_time": string,"p_tz": string }; Returns: string
                           },
"reminder_source_paused":
{ Args: { "p_id": string,"p_type": string }; Returns: boolean
                           },
"reorder_tasks":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string,"p_user_agent": string }; Returns: undefined
                           },
"save_routine":
{ Args: { "p_days": (number)[],"p_id"?: string,"p_moment": string,"p_name": string,"p_scheduled_time"?: string,"p_steps": Json }; Returns: string
                           },
"save_workout":
{ Args: { "p_date": string,"p_duration": number,"p_feeling": number,"p_id": string,"p_kind": string,"p_note": string,"p_sets": Json }; Returns: undefined
                           },
"search_journal":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "answers": (string)[],
"content": string,
"created_at": string,
"entry_date": string,
"entry_type": string,
"id": string,
"is_favorite": boolean,
"keywords": (string)[],
"mood": string | null,
"search": unknown,
"title": string | null,
"updated_at": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "journal_entries"
        isOneToOne: false
        isSetofReturn: true
      } },
"seed_defaults":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"set_universe_items":
{ Args: { "p_habit_ids": (string)[],"p_routine_ids": (string)[],"p_universe_id": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
