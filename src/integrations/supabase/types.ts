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
      admin_account_sessions: {
        Row: {
          admin_id: string
          created_at: string
          expires_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          expires_at: string
          token_hash: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          expires_at?: string
          token_hash?: string
        }
        Relationships: []
      }
      admin_accounts: {
        Row: {
          active: number
          created_at: string
          email: string
          id: string
          name: string
          password_hash: string
          salt: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: number
          created_at?: string
          email: string
          id: string
          name: string
          password_hash: string
          salt: string
          tenant_id: string
        }
        Update: {
          active?: number
          created_at?: string
          email?: string
          id?: string
          name?: string
          password_hash?: string
          salt?: string
          tenant_id?: string
        }
        Relationships: []
      }
      approved_resources: {
        Row: {
          approval_note: string
          category: string
          created_at: string
          grade: string
          id: string
          last_checked_at: string
          learning_area: string
          level: string
          publisher: string
          source_url: string
          status: string
          tenant_id: string
          title: string
          updated_at: string
          version_date: string
        }
        ComputedFields: never
        Insert: {
          approval_note?: string
          category: string
          created_at?: string
          grade?: string
          id: string
          last_checked_at?: string
          learning_area?: string
          level?: string
          publisher?: string
          source_url?: string
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
          version_date?: string
        }
        Update: {
          approval_note?: string
          category?: string
          created_at?: string
          grade?: string
          id?: string
          last_checked_at?: string
          learning_area?: string
          level?: string
          publisher?: string
          source_url?: string
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          version_date?: string
        }
        Relationships: []
      }
      attendance: {
        Row: {
          day: string
          id: number
          learner_id: string
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          day: string
          id?: number
          learner_id: string
          status: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          day?: string
          id?: number
          learner_id?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      cbc_records: {
        Row: {
          author: string
          created_at: string
          data: string
          day: string
          id: string
          learner_id: string
          module: string
          staff_id: string
          stream: string
          tenant_id: string
          term: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          created_at?: string
          data?: string
          day?: string
          id: string
          learner_id?: string
          module: string
          staff_id?: string
          stream?: string
          tenant_id: string
          term?: string
          title?: string
          updated_at?: string
        }
        Update: {
          author?: string
          created_at?: string
          data?: string
          day?: string
          id?: string
          learner_id?: string
          module?: string
          staff_id?: string
          stream?: string
          tenant_id?: string
          term?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      fee_config: {
        Row: {
          admission_fee: number
          boarding_fee: number
          day_fee: number
          fee_amount: number
          grade_level: string
          id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admission_fee?: number
          boarding_fee?: number
          day_fee?: number
          fee_amount?: number
          grade_level: string
          id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          admission_fee?: number
          boarding_fee?: number
          day_fee?: number
          fee_amount?: number
          grade_level?: string
          id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      kicd_curriculum_grades: {
        Row: {
          grade_id: number
          grade_label: string
        }
        ComputedFields: never
        Insert: {
          grade_id?: number
          grade_label: string
        }
        Update: {
          grade_id?: number
          grade_label?: string
        }
        Relationships: []
      }
      kicd_curriculum_items: {
        Row: {
          grade_label: string
          item_id: number
          item_text: string
          item_type: string
          strand: string | null
          sub_strand: string | null
          subject_name: string
        }
        ComputedFields: never
        Insert: {
          grade_label: string
          item_id?: number
          item_text: string
          item_type: string
          strand?: string | null
          sub_strand?: string | null
          subject_name: string
        }
        Update: {
          grade_label?: string
          item_id?: number
          item_text?: string
          item_type?: string
          strand?: string | null
          sub_strand?: string | null
          subject_name?: string
        }
        Relationships: []
      }
      kicd_curriculum_subjects: {
        Row: {
          subject_id: number
          subject_name: string
        }
        ComputedFields: never
        Insert: {
          subject_id?: number
          subject_name: string
        }
        Update: {
          subject_id?: number
          subject_name?: string
        }
        Relationships: []
      }
      kicd_designs: {
        Row: {
          assessment: string
          category: string
          competencies: string
          created_at: string
          experiences: string
          grade: string
          id: string
          inclusive: string
          inquiry: string
          last_checked_at: string
          level: string
          origin: string
          outcomes: string
          resources: string
          source_title: string
          source_url: string
          standards: string
          status: string
          strand: string
          sub_strand: string
          subject_id: string
          suggested_lessons: number | null
          tenant_id: string
          updated_at: string
          version_date: string
          version_label: string
        }
        ComputedFields: never
        Insert: {
          assessment?: string
          category: string
          competencies?: string
          created_at?: string
          experiences?: string
          grade?: string
          id: string
          inclusive?: string
          inquiry?: string
          last_checked_at?: string
          level: string
          origin?: string
          outcomes?: string
          resources?: string
          source_title?: string
          source_url?: string
          standards?: string
          status?: string
          strand: string
          sub_strand?: string
          subject_id: string
          suggested_lessons?: number | null
          tenant_id: string
          updated_at?: string
          version_date?: string
          version_label?: string
        }
        Update: {
          assessment?: string
          category?: string
          competencies?: string
          created_at?: string
          experiences?: string
          grade?: string
          id?: string
          inclusive?: string
          inquiry?: string
          last_checked_at?: string
          level?: string
          origin?: string
          outcomes?: string
          resources?: string
          source_title?: string
          source_url?: string
          standards?: string
          status?: string
          strand?: string
          sub_strand?: string
          subject_id?: string
          suggested_lessons?: number | null
          tenant_id?: string
          updated_at?: string
          version_date?: string
          version_label?: string
        }
        Relationships: []
      }
      kicd_klb_mapping: {
        Row: {
          confidence: number
          created_at: string
          id: string
          kicd_design_id: string
          klb_topic_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          id: string
          kicd_design_id: string
          klb_topic_id: string
          tenant_id: string
        }
        Update: {
          confidence?: number
          created_at?: string
          id?: string
          kicd_design_id?: string
          klb_topic_id?: string
          tenant_id?: string
        }
        Relationships: []
      }
      klb_books: {
        Row: {
          book_title: string
          created_at: string
          edition: string
          grade: string
          id: string
          isbn: string
          level: string
          license_info: string
          permitted_usage: string
          publisher: string
          source_doc: string
          status: string
          subject_id: string
          tenant_id: string
          updated_at: string
          version: string
          year: string
        }
        ComputedFields: never
        Insert: {
          book_title: string
          created_at?: string
          edition?: string
          grade: string
          id: string
          isbn?: string
          level?: string
          license_info?: string
          permitted_usage?: string
          publisher?: string
          source_doc?: string
          status?: string
          subject_id: string
          tenant_id: string
          updated_at?: string
          version?: string
          year?: string
        }
        Update: {
          book_title?: string
          created_at?: string
          edition?: string
          grade?: string
          id?: string
          isbn?: string
          level?: string
          license_info?: string
          permitted_usage?: string
          publisher?: string
          source_doc?: string
          status?: string
          subject_id?: string
          tenant_id?: string
          updated_at?: string
          version?: string
          year?: string
        }
        Relationships: []
      }
      klb_topics: {
        Row: {
          activities: string
          assessment: string
          book_id: string
          created_at: string
          experiences: string
          grade: string
          id: string
          lesson_seq: number
          outcomes: string
          page_refs: string
          resources: string
          strand: string
          sub_strand: string
          subject_id: string
          subtopic: string
          tenant_id: string
          term: string
          topic: string
          updated_at: string
          week: number | null
        }
        ComputedFields: never
        Insert: {
          activities?: string
          assessment?: string
          book_id: string
          created_at?: string
          experiences?: string
          grade: string
          id: string
          lesson_seq?: number
          outcomes?: string
          page_refs?: string
          resources?: string
          strand?: string
          sub_strand?: string
          subject_id: string
          subtopic?: string
          tenant_id: string
          term?: string
          topic: string
          updated_at?: string
          week?: number | null
        }
        Update: {
          activities?: string
          assessment?: string
          book_id?: string
          created_at?: string
          experiences?: string
          grade?: string
          id?: string
          lesson_seq?: number
          outcomes?: string
          page_refs?: string
          resources?: string
          strand?: string
          sub_strand?: string
          subject_id?: string
          subtopic?: string
          tenant_id?: string
          term?: string
          topic?: string
          updated_at?: string
          week?: number | null
        }
        Relationships: []
      }
      learners: {
        Row: {
          additional_fees: number
          admission_fee_paid: number
          admission_no: string
          attendance_pct: number
          boarding: number
          created_at: string
          fee_paid: number
          fee_total: number
          gender: string
          grade_level: string
          guardian_phone: string | null
          id: string
          knec_no: string | null
          name: string
          nemis_upi: string | null
          stream: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          additional_fees?: number
          admission_fee_paid?: number
          admission_no: string
          attendance_pct?: number
          boarding?: number
          created_at?: string
          fee_paid?: number
          fee_total?: number
          gender?: string
          grade_level: string
          guardian_phone?: string | null
          id: string
          knec_no?: string | null
          name: string
          nemis_upi?: string | null
          stream: string
          tenant_id: string
        }
        Update: {
          additional_fees?: number
          admission_fee_paid?: number
          admission_no?: string
          attendance_pct?: number
          boarding?: number
          created_at?: string
          fee_paid?: number
          fee_total?: number
          gender?: string
          grade_level?: string
          guardian_phone?: string | null
          id?: string
          knec_no?: string | null
          name?: string
          nemis_upi?: string | null
          stream?: string
          tenant_id?: string
        }
        Relationships: []
      }
      lesson_plan_templates: {
        Row: {
          name: string
          sections: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          name: string
          sections: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          name?: string
          sections?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      lesson_plans: {
        Row: {
          author: string
          content: string
          created_at: string
          id: string
          lesson: number
          lesson_date: string
          scheme_id: string
          staff_id: string
          strand: string
          stream: string
          sub_strand: string
          subject_id: string
          tenant_id: string
          term: string
          topic: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          author?: string
          content: string
          created_at?: string
          id: string
          lesson?: number
          lesson_date: string
          scheme_id?: string
          staff_id?: string
          strand?: string
          stream: string
          sub_strand?: string
          subject_id: string
          tenant_id: string
          term?: string
          topic: string
          updated_at?: string
          week?: number
        }
        Update: {
          author?: string
          content?: string
          created_at?: string
          id?: string
          lesson?: number
          lesson_date?: string
          scheme_id?: string
          staff_id?: string
          strand?: string
          stream?: string
          sub_strand?: string
          subject_id?: string
          tenant_id?: string
          term?: string
          topic?: string
          updated_at?: string
          week?: number
        }
        Relationships: []
      }
      marks: {
        Row: {
          id: number
          learner_id: string
          points: number
          rubric: string
          score: number
          subject_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          learner_id: string
          points: number
          rubric: string
          score: number
          subject_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          id?: number
          learner_id?: string
          points?: number
          rubric?: string
          score?: number
          subject_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      mobile_api_keys: {
        Row: {
          created_at: string
          id: string
          key_prefix: string
          last_used_at: string
          name: string
          revoked_at: string
          tenant_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          key_prefix: string
          last_used_at?: string
          name: string
          revoked_at?: string
          tenant_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          id?: string
          key_prefix?: string
          last_used_at?: string
          name?: string
          revoked_at?: string
          tenant_id?: string
          token_hash?: string
        }
        Relationships: []
      }
      observations: {
        Row: {
          author: string
          created_at: string
          day: string
          id: string
          learner_id: string
          note: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          created_at?: string
          day: string
          id: string
          learner_id: string
          note: string
          tenant_id: string
        }
        Update: {
          author?: string
          created_at?: string
          day?: string
          id?: string
          learner_id?: string
          note?: string
          tenant_id?: string
        }
        Relationships: []
      }
      parent_links: {
        Row: {
          acknowledged_at: string
          acknowledged_term: string
          created_at: string
          learner_id: string
          tenant_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string
          acknowledged_term?: string
          created_at?: string
          learner_id: string
          tenant_id: string
          token_hash: string
        }
        Update: {
          acknowledged_at?: string
          acknowledged_term?: string
          created_at?: string
          learner_id?: string
          tenant_id?: string
          token_hash?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: number
          learner_id: string
          phone: string | null
          reference: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: number
          learner_id: string
          phone?: string | null
          reference: string
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: number
          learner_id?: string
          phone?: string | null
          reference?: string
          tenant_id?: string
        }
        Relationships: []
      }
      progress_records: {
        Row: {
          author: string
          created_at: string
          day: string
          id: string
          learner_id: string
          note: string
          staff_id: string
          stage: string
          strand: string
          sub_strand: string
          subject_id: string
          tenant_id: string
          term: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          created_at?: string
          day: string
          id: string
          learner_id: string
          note: string
          staff_id?: string
          stage: string
          strand?: string
          sub_strand?: string
          subject_id: string
          tenant_id: string
          term?: string
        }
        Update: {
          author?: string
          created_at?: string
          day?: string
          id?: string
          learner_id?: string
          note?: string
          staff_id?: string
          stage?: string
          strand?: string
          sub_strand?: string
          subject_id?: string
          tenant_id?: string
          term?: string
        }
        Relationships: []
      }
      record_of_work: {
        Row: {
          absences: string
          author: string
          class_size: number
          created_at: string
          day: string
          homework: string
          id: string
          lesson: number
          lesson_plan_id: string
          remarks: string
          review_comment: string
          review_status: string
          reviewed_at: string
          reviewed_by: string
          scheme_id: string
          staff_id: string
          strand: string
          stream: string
          sub_strand: string
          subject_id: string
          tenant_id: string
          term: string
          topic: string
          updated_at: string
          week: number
          work_covered: string
        }
        ComputedFields: never
        Insert: {
          absences?: string
          author?: string
          class_size?: number
          created_at?: string
          day: string
          homework?: string
          id: string
          lesson?: number
          lesson_plan_id?: string
          remarks?: string
          review_comment?: string
          review_status?: string
          reviewed_at?: string
          reviewed_by?: string
          scheme_id?: string
          staff_id?: string
          strand?: string
          stream: string
          sub_strand?: string
          subject_id: string
          tenant_id: string
          term?: string
          topic: string
          updated_at?: string
          week?: number
          work_covered?: string
        }
        Update: {
          absences?: string
          author?: string
          class_size?: number
          created_at?: string
          day?: string
          homework?: string
          id?: string
          lesson?: number
          lesson_plan_id?: string
          remarks?: string
          review_comment?: string
          review_status?: string
          reviewed_at?: string
          reviewed_by?: string
          scheme_id?: string
          staff_id?: string
          strand?: string
          stream?: string
          sub_strand?: string
          subject_id?: string
          tenant_id?: string
          term?: string
          topic?: string
          updated_at?: string
          week?: number
          work_covered?: string
        }
        Relationships: []
      }
      rubric_assessments: {
        Row: {
          assessed_at: string
          author: string
          id: string
          learner_id: string
          level: string
          rubric_id: number
          staff_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessed_at?: string
          author?: string
          id: string
          learner_id: string
          level: string
          rubric_id: number
          staff_id?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assessed_at?: string
          author?: string
          id?: string
          learner_id?: string
          level?: string
          rubric_id?: number
          staff_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      rubric_indicators: {
        Row: {
          approaches: string
          below: string
          complete: number
          created_at: string
          exceeds: string
          grade: string
          id: number
          indicator: string
          meets: string
          review_status: string
          source_page: number | null
          source_slug: string
          strand: string
          sub_strand: string
          subject_id: string
          subject_key: string
          subject_name: string
        }
        ComputedFields: never
        Insert: {
          approaches?: string
          below?: string
          complete?: number
          created_at?: string
          exceeds?: string
          grade: string
          id?: number
          indicator: string
          meets?: string
          review_status?: string
          source_page?: number | null
          source_slug?: string
          strand: string
          sub_strand?: string
          subject_id: string
          subject_key: string
          subject_name: string
        }
        Update: {
          approaches?: string
          below?: string
          complete?: number
          created_at?: string
          exceeds?: string
          grade?: string
          id?: number
          indicator?: string
          meets?: string
          review_status?: string
          source_page?: number | null
          source_slug?: string
          strand?: string
          sub_strand?: string
          subject_id?: string
          subject_key?: string
          subject_name?: string
        }
        Relationships: []
      }
      rubric_seed_state: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      scheme_rows: {
        Row: {
          assessment: string
          author: string
          created_at: string
          experiences: string
          id: string
          inquiry: string
          lesson: number
          outcomes: string
          remarks: string
          resources: string
          staff_id: string
          strand: string
          stream: string
          sub_strand: string
          subject_id: string
          tenant_id: string
          term: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          assessment?: string
          author?: string
          created_at?: string
          experiences?: string
          id: string
          inquiry?: string
          lesson?: number
          outcomes?: string
          remarks?: string
          resources?: string
          staff_id?: string
          strand?: string
          stream: string
          sub_strand?: string
          subject_id: string
          tenant_id: string
          term: string
          updated_at?: string
          week: number
        }
        Update: {
          assessment?: string
          author?: string
          created_at?: string
          experiences?: string
          id?: string
          inquiry?: string
          lesson?: number
          outcomes?: string
          remarks?: string
          resources?: string
          staff_id?: string
          strand?: string
          stream?: string
          sub_strand?: string
          subject_id?: string
          tenant_id?: string
          term?: string
          updated_at?: string
          week?: number
        }
        Relationships: []
      }
      school_settings: {
        Row: {
          school_type: string
          streams_config: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          school_type?: string
          streams_config?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          school_type?: string
          streams_config?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      sms_log: {
        Row: {
          created_at: string
          id: string
          learner_id: string
          message: string
          phone: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          learner_id: string
          message: string
          phone: string
          status: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          learner_id?: string
          message?: string
          phone?: string
          status?: string
          tenant_id?: string
        }
        Relationships: []
      }
      sources: {
        Row: {
          publisher: string
          retrieved_at: string
          source_id: number
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          publisher: string
          retrieved_at: string
          source_id?: number
          title: string
          url: string
        }
        Update: {
          publisher?: string
          retrieved_at?: string
          source_id?: number
          title?: string
          url?: string
        }
        Relationships: []
      }
      staff: {
        Row: {
          active: number
          created_at: string
          id: string
          must_change_login: number
          name: string
          password_hash: string
          salt: string
          tenant_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          active?: number
          created_at?: string
          id: string
          must_change_login?: number
          name: string
          password_hash: string
          salt: string
          tenant_id: string
          username: string
        }
        Update: {
          active?: number
          created_at?: string
          id?: string
          must_change_login?: number
          name?: string
          password_hash?: string
          salt?: string
          tenant_id?: string
          username?: string
        }
        Relationships: []
      }
      staff_classes: {
        Row: {
          staff_id: string
          stream: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          staff_id: string
          stream: string
          tenant_id: string
        }
        Update: {
          staff_id?: string
          stream?: string
          tenant_id?: string
        }
        Relationships: []
      }
      staff_invites: {
        Row: {
          classes_json: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          name: string
          redeemed_at: string | null
          revoked_at: string | null
          services_json: string
          tenant_id: string
          token_hash: string
          username: string
        }
        ComputedFields: never
        Insert: {
          classes_json: string
          created_at?: string
          created_by: string
          expires_at: string
          id: string
          name: string
          redeemed_at?: string | null
          revoked_at?: string | null
          services_json: string
          tenant_id: string
          token_hash: string
          username: string
        }
        Update: {
          classes_json?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          name?: string
          redeemed_at?: string | null
          revoked_at?: string | null
          services_json?: string
          tenant_id?: string
          token_hash?: string
          username?: string
        }
        Relationships: []
      }
      staff_services: {
        Row: {
          service: string
          staff_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          service: string
          staff_id: string
          tenant_id: string
        }
        Update: {
          service?: string
          staff_id?: string
          tenant_id?: string
        }
        Relationships: []
      }
      staff_sessions: {
        Row: {
          created_at: string
          expires_at: string
          staff_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          staff_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          staff_id?: string
          token_hash?: string
        }
        Relationships: []
      }
      tenants: {
        Row: {
          created_at: string
          id: string
          kicd_pilot_backfilled: number
          name: string
          owner_sub: string
          plan: string
          school_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          kicd_pilot_backfilled?: number
          name: string
          owner_sub: string
          plan?: string
          school_code: string
        }
        Update: {
          created_at?: string
          id?: string
          kicd_pilot_backfilled?: number
          name?: string
          owner_sub?: string
          plan?: string
          school_code?: string
        }
        Relationships: []
      }
      timetable_entries: {
        Row: {
          created_at: string
          day: string
          id: string
          period: number
          room: string
          staff_id: string
          stream: string
          subject_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          id: string
          period: number
          room?: string
          staff_id?: string
          stream: string
          subject_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          period?: number
          room?: string
          staff_id?: string
          stream?: string
          subject_id?: string
          tenant_id?: string
        }
        Relationships: []
      }
      timetable_periods: {
        Row: {
          ends_at: string
          label: string
          position: number
          starts_at: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          label: string
          position: number
          starts_at: string
          tenant_id: string
        }
        Update: {
          ends_at?: string
          label?: string
          position?: number
          starts_at?: string
          tenant_id?: string
        }
        Relationships: []
      }
      whatsapp_log: {
        Row: {
          created_at: string
          error: string | null
          id: string
          learner_id: string
          message: string
          phone: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id: string
          learner_id: string
          message: string
          phone: string
          status: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          learner_id?: string
          message?: string
          phone?: string
          status?: string
          tenant_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      datetime: { Args: { arg: string }; Returns: string }
      elimu_exec: { Args: { stmts: string[] }; Returns: Json }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
