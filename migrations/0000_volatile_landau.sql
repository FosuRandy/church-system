CREATE TYPE "public"."asset_status" AS ENUM('IN_USE', 'DAMAGED', 'DISPOSED');--> statement-breakpoint
CREATE TYPE "public"."attendance_status" AS ENUM('PRESENT', 'ABSENT');--> statement-breakpoint
CREATE TYPE "public"."donation_payment_method" AS ENUM('CASH', 'MOBILE_MONEY', 'BANK_TRANSFER', 'CARD');--> statement-breakpoint
CREATE TYPE "public"."gender" AS ENUM('MALE', 'FEMALE');--> statement-breakpoint
CREATE TYPE "public"."marital_status" AS ENUM('SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED');--> statement-breakpoint
CREATE TYPE "public"."membership_status" AS ENUM('ACTIVE', 'INACTIVE', 'TRANSFERRED', 'DECEASED');--> statement-breakpoint
CREATE TYPE "public"."pledge_status" AS ENUM('ONGOING', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."prayer_request_status" AS ENUM('OPEN', 'PRAYED_FOR', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."service_type" AS ENUM('SUNDAY', 'MIDWEEK', 'SPECIAL');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('ACTIVE', 'INACTIVE');--> statement-breakpoint
CREATE TABLE "announcements" (
	"announcement_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"title" varchar(150) NOT NULL,
	"message" text NOT NULL,
	"publish_date" date NOT NULL,
	"created_by" integer
);
--> statement-breakpoint
CREATE TABLE "app_users" (
	"user_id" serial PRIMARY KEY NOT NULL,
	"role_id" integer,
	"branch_id" integer,
	"username" varchar(100),
	"full_name" varchar(150),
	"email" varchar(150),
	"phone" varchar(30),
	"password" text,
	"status" "user_status" DEFAULT 'ACTIVE',
	"created_at" timestamp DEFAULT now(),
	"replit_id" varchar(255),
	CONSTRAINT "app_users_username_unique" UNIQUE("username"),
	CONSTRAINT "app_users_replit_id_unique" UNIQUE("replit_id")
);
--> statement-breakpoint
CREATE TABLE "assets" (
	"asset_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"asset_name" varchar(150) NOT NULL,
	"category" varchar(100),
	"purchase_date" date,
	"value" numeric(12, 2),
	"status" "asset_status" DEFAULT 'IN_USE'
);
--> statement-breakpoint
CREATE TABLE "attendance" (
	"attendance_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"session_id" integer,
	"member_id" integer,
	"service_id" integer NOT NULL,
	"service_date" date NOT NULL,
	"status" "attendance_status" DEFAULT 'PRESENT',
	"recorded_by" integer,
	"check_in_method" varchar(20) DEFAULT 'MANUAL',
	"full_name" varchar(150),
	"phone" varchar(30),
	"location" varchar(150),
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "branches" (
	"branch_id" serial PRIMARY KEY NOT NULL,
	"branch_name" varchar(150) NOT NULL,
	"location" varchar(150),
	"is_main_branch" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "branches_branch_name_unique" UNIQUE("branch_name")
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"department_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"department_name" varchar(100) NOT NULL,
	"description" text,
	"leader_member_id" integer
);
--> statement-breakpoint
CREATE TABLE "donation_types" (
	"donation_type_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"donation_type_name" varchar(100) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donations" (
	"donation_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"member_id" integer,
	"donation_type_id" integer NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"payment_method" "donation_payment_method",
	"reference_no" varchar(100),
	"donation_date" date NOT NULL,
	"received_by" integer,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "event_registrations" (
	"event_id" integer NOT NULL,
	"member_id" integer NOT NULL,
	"registered_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "events" (
	"event_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"event_name" varchar(150) NOT NULL,
	"event_date" date NOT NULL,
	"location" varchar(150),
	"description" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "families" (
	"family_id" serial PRIMARY KEY NOT NULL,
	"family_name" varchar(150) NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "family_members" (
	"family_id" integer NOT NULL,
	"member_id" integer NOT NULL,
	"relationship" varchar(50)
);
--> statement-breakpoint
CREATE TABLE "locations" (
	"location_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"location_name" varchar(150) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"member_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"member_code" varchar(50),
	"first_name" varchar(100) NOT NULL,
	"last_name" varchar(100) NOT NULL,
	"gender" "gender" NOT NULL,
	"date_of_birth" date,
	"age" integer,
	"phone" varchar(30),
	"email" varchar(150),
	"address" text,
	"location" text,
	"department_id" integer,
	"location_id" integer,
	"marital_status" "marital_status",
	"membership_status" "membership_status" DEFAULT 'ACTIVE',
	"join_date" date,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "members_member_code_unique" UNIQUE("member_code")
);
--> statement-breakpoint
CREATE TABLE "pledges" (
	"pledge_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"member_id" integer NOT NULL,
	"pledge_amount" numeric(12, 2) NOT NULL,
	"start_date" date,
	"end_date" date,
	"status" "pledge_status" DEFAULT 'ONGOING'
);
--> statement-breakpoint
CREATE TABLE "prayer_requests" (
	"request_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"member_id" integer,
	"request" text NOT NULL,
	"status" "prayer_request_status" DEFAULT 'OPEN',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"role_id" serial PRIMARY KEY NOT NULL,
	"role_name" varchar(50) NOT NULL,
	"description" varchar(255),
	CONSTRAINT "roles_role_name_unique" UNIQUE("role_name")
);
--> statement-breakpoint
CREATE TABLE "service_sessions" (
	"session_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer NOT NULL,
	"service_id" integer,
	"service_name" varchar(255),
	"session_date" date NOT NULL,
	"location" varchar(150),
	"qr_code_data" text,
	"status" varchar(20) DEFAULT 'OPEN',
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "services" (
	"service_id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"service_name" varchar(100) NOT NULL,
	"service_type" "service_type" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" jsonb NOT NULL,
	"expire" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar,
	"first_name" varchar,
	"last_name" varchar,
	"profile_image_url" varchar,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_created_by_app_users_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_users" ADD CONSTRAINT "app_users_role_id_roles_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("role_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_users" ADD CONSTRAINT "app_users_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_session_id_service_sessions_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."service_sessions"("session_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_member_id_members_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("member_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_service_id_services_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("service_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_recorded_by_app_users_user_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."app_users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_types" ADD CONSTRAINT "donation_types_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_member_id_members_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("member_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_donation_type_id_donation_types_donation_type_id_fk" FOREIGN KEY ("donation_type_id") REFERENCES "public"."donation_types"("donation_type_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_received_by_app_users_user_id_fk" FOREIGN KEY ("received_by") REFERENCES "public"."app_users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_event_id_events_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("event_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_member_id_members_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("member_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_app_users_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_family_id_families_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("family_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_member_id_members_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("member_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_department_id_departments_department_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("department_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_location_id_locations_location_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pledges" ADD CONSTRAINT "pledges_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pledges" ADD CONSTRAINT "pledges_member_id_members_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("member_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prayer_requests" ADD CONSTRAINT "prayer_requests_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prayer_requests" ADD CONSTRAINT "prayer_requests_member_id_members_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("member_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_sessions" ADD CONSTRAINT "service_sessions_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_sessions" ADD CONSTRAINT "service_sessions_service_id_services_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("service_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_branch_id_branches_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("branch_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "IDX_session_expire" ON "sessions" USING btree ("expire");