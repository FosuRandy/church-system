import { pgTable, text, serial, integer, boolean, timestamp, date, decimal, varchar, pgEnum } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Replit Auth Models
export * from "./models/auth";

// === ENUMS ===
export const userStatusEnum = pgEnum('user_status', ['ACTIVE', 'INACTIVE']);
export const genderEnum = pgEnum('gender', ['MALE', 'FEMALE']);
export const maritalStatusEnum = pgEnum('marital_status', ['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED']);
export const membershipStatusEnum = pgEnum('membership_status', ['ACTIVE', 'INACTIVE', 'TRANSFERRED', 'DECEASED']);
export const serviceTypeEnum = pgEnum('service_type', ['SUNDAY', 'MIDWEEK', 'SPECIAL']);
export const attendanceStatusEnum = pgEnum('attendance_status', ['PRESENT', 'ABSENT']);
export const donationPaymentMethodEnum = pgEnum('donation_payment_method', ['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER', 'CARD']);
export const pledgeStatusEnum = pgEnum('pledge_status', ['ONGOING', 'COMPLETED', 'CANCELLED']);
export const prayerRequestStatusEnum = pgEnum('prayer_request_status', ['OPEN', 'PRAYED_FOR', 'CLOSED']);
export const assetStatusEnum = pgEnum('asset_status', ['IN_USE', 'DAMAGED', 'DISPOSED']);

// === BRANCHES ===
export const branches = pgTable("branches", {
  id: serial("branch_id").primaryKey(),
  branchName: varchar("branch_name", { length: 150 }).notNull().unique(),
  location: varchar("location", { length: 150 }),
  isMainBranch: boolean("is_main_branch").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// === ROLES ===
export const roles = pgTable("roles", {
  id: serial("role_id").primaryKey(),
  roleName: varchar("role_name", { length: 50 }).notNull().unique(),
  description: varchar("description", { length: 255 }),
});

// === USERS (Extended for Replit Auth) ===
export const appUsers = pgTable("app_users", {
  id: serial("user_id").primaryKey(),
  roleId: integer("role_id").references(() => roles.id),
  branchId: integer("branch_id").references(() => branches.id),
  username: varchar("username", { length: 100 }).unique(),
  fullName: varchar("full_name", { length: 150 }),
  email: varchar("email", { length: 150 }),
  phone: varchar("phone", { length: 30 }),
  password: text("password"),
  status: userStatusEnum("status").default('ACTIVE'),
  createdAt: timestamp("created_at").defaultNow(),
  replitId: varchar("replit_id", { length: 255 }).unique(),
  faceId: varchar("face_id", { length: 255 }), // Added for biometric facial recognition
});

// === DEPARTMENTS ===
export const departments = pgTable("departments", {
  id: serial("department_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  departmentName: varchar("department_name", { length: 100 }).notNull(),
  description: text("description"),
  leaderMemberId: integer("leader_member_id"),
});

// === LOCATIONS ===
export const locations = pgTable("locations", {
  id: serial("location_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  locationName: varchar("location_name", { length: 150 }).notNull(),
});

// === MEMBERS ===
export const members = pgTable("members", {
  id: serial("member_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  memberCode: varchar("member_code", { length: 50 }).unique(),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  gender: genderEnum("gender").notNull(),
  dateOfBirth: date("date_of_birth"),
  age: integer("age"),
  phone: varchar("phone", { length: 30 }),
  email: varchar("email", { length: 150 }),
  address: text("address"),
  location: text("location"),
  departmentId: integer("department_id").references(() => departments.id),
  locationId: integer("location_id").references(() => locations.id),
  maritalStatus: maritalStatusEnum("marital_status"),
  membershipStatus: membershipStatusEnum("membership_status").default('ACTIVE'),
  joinDate: date("join_date"),
  faceId: varchar("face_id", { length: 255 }), // Added for biometric facial recognition
  createdAt: timestamp("created_at").defaultNow(),
});

// === FAMILIES ===
export const families = pgTable("families", {
  id: serial("family_id").primaryKey(),
  familyName: varchar("family_name", { length: 150 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const familyMembers = pgTable("family_members", {
  familyId: integer("family_id").references(() => families.id).notNull(),
  memberId: integer("member_id").references(() => members.id).notNull(),
  relationship: varchar("relationship", { length: 50 }),
}, (t) => ({
  pk: { columns: [t.familyId, t.memberId] } 
}));

// === SERVICES ===
export const services = pgTable("services", {
  id: serial("service_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  serviceName: varchar("service_name", { length: 100 }).notNull(),
  serviceType: serviceTypeEnum("service_type").notNull(),
});

// === SERVICE SESSIONS ===
export const serviceSessions = pgTable("service_sessions", {
  id: serial("session_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id).notNull(),
  serviceId: integer("service_id").references(() => services.id),
  serviceName: varchar("service_name", { length: 255 }),
  sessionDate: date("session_date").notNull(),
  location: varchar("location", { length: 150 }),
  qrCodeData: text("qr_code_data"),
  status: varchar("status", { length: 20 }).default('OPEN'),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// === ATTENDANCE ===
export const attendance = pgTable("attendance", {
  id: serial("attendance_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  memberId: integer("member_id").references(() => members.id),
  serviceId: integer("service_id").references(() => services.id),
  serviceDate: date("service_date").notNull(),
  status: attendanceStatusEnum("status").default('PRESENT'),
  recordedBy: integer("recorded_by").references(() => appUsers.id),
  checkInMethod: varchar("check_in_method", { length: 20 }).default('MANUAL'),
  fullName: varchar("full_name", { length: 150 }),
  phone: varchar("phone", { length: 30 }),
  location: varchar("location", { length: 150 }),
  age: integer("age"),
  firstTimer: boolean("first_timer").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// === EVENTS ===
export const events = pgTable("events", {
  id: serial("event_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  eventName: varchar("event_name", { length: 150 }).notNull(),
  eventDate: date("event_date").notNull(),
  location: varchar("location", { length: 150 }),
  description: text("description"),
  createdBy: integer("created_by").references(() => appUsers.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const eventRegistrations = pgTable("event_registrations", {
  eventId: integer("event_id").references(() => events.id).notNull(),
  memberId: integer("member_id").references(() => members.id).notNull(),
  registeredAt: timestamp("registered_at").defaultNow(),
}, (t) => ({
  pk: { columns: [t.eventId, t.memberId] }
}));

// === DONATIONS ===
export const donationTypes = pgTable("donation_types", {
  id: serial("donation_type_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  donationTypeName: varchar("donation_type_name", { length: 100 }).notNull(),
});

export const donations = pgTable("donations", {
  id: serial("donation_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  memberId: integer("member_id").references(() => members.id),
  donationTypeId: integer("donation_type_id").references(() => donationTypes.id).notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  paymentMethod: donationPaymentMethodEnum("payment_method"),
  referenceNo: varchar("reference_no", { length: 100 }),
  donationDate: date("donation_date").notNull(),
  receivedBy: integer("received_by").references(() => appUsers.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// === PLEDGES ===
export const pledges = pgTable("pledges", {
  id: serial("pledge_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  memberId: integer("member_id").references(() => members.id).notNull(),
  pledgeAmount: decimal("pledge_amount", { precision: 12, scale: 2 }).notNull(),
  startDate: date("start_date"),
  endDate: date("end_date"),
  status: pledgeStatusEnum("status").default('ONGOING'),
});

// === ANNOUNCEMENTS ===
export const announcements = pgTable("announcements", {
  id: serial("announcement_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  title: varchar("title", { length: 150 }).notNull(),
  message: text("message").notNull(),
  publishDate: date("publish_date").notNull(),
  createdBy: integer("created_by").references(() => appUsers.id),
});

// === PRAYER REQUESTS ===
export const prayerRequests = pgTable("prayer_requests", {
  id: serial("request_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  memberId: integer("member_id").references(() => members.id),
  request: text("request").notNull(),
  status: prayerRequestStatusEnum("status").default('OPEN'),
  createdAt: timestamp("created_at").defaultNow(),
});

// === ASSETS ===
export const assets = pgTable("assets", {
  id: serial("asset_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  assetName: varchar("asset_name", { length: 150 }).notNull(),
  category: varchar("category", { length: 100 }),
  purchaseDate: date("purchase_date"),
  value: decimal("value", { precision: 12, scale: 2 }),
  status: assetStatusEnum("status").default('IN_USE'),
});

// === FIRST TIMERS ===
export const firstTimers = pgTable("first_timers", {
  id: serial("first_timer_id").primaryKey(),
  branchId: integer("branch_id").references(() => branches.id),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  email: varchar("email", { length: 150 }),
  phone: varchar("phone", { length: 30 }),
  age: integer("age"),
  gender: genderEnum("gender"),
  maritalStatus: maritalStatusEnum("marital_status"),
  location: text("location"),
  department: text("department"),
  status: text("status"),
  dateJoined: date("date_joined"),
  contactPerson: text("contact_person"),
  receivedChrist: boolean("received_christ"),
  baptizedByImmersion: boolean("baptized_by_immersion"),
  regularChurchWorship: boolean("regular_church_worship"),
  wantsToJoin: boolean("wants_to_join").notNull(),
  improvementSuggestions: text("improvement_suggestions"),
  prayerRequests: text("prayer_requests"),
  memberId: integer("member_id").references(() => members.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// === RELATIONS ===
export const branchesRelations = relations(branches, ({ many }) => ({
  users: many(appUsers),
  members: many(members),
  departments: many(departments),
  donations: many(donations),
  firstTimers: many(firstTimers),
}));

export const firstTimersRelations = relations(firstTimers, ({ one }) => ({
  branch: one(branches, {
    fields: [firstTimers.branchId],
    references: [branches.id],
  }),
  member: one(members, {
    fields: [firstTimers.memberId],
    references: [members.id],
  }),
}));

export const donationsRelations = relations(donations, ({ one }) => ({
  branch: one(branches, {
    fields: [donations.branchId],
    references: [branches.id],
  }),
}));

export const appUsersRelations = relations(appUsers, ({ one, many }) => ({
  role: one(roles, {
    fields: [appUsers.roleId],
    references: [roles.id],
  }),
  branch: one(branches, {
    fields: [appUsers.branchId],
    references: [branches.id],
  }),
}));

export const membersRelations = relations(members, ({ one, many }) => ({
  branch: one(branches, {
    fields: [members.branchId],
    references: [branches.id],
  }),
  department: one(departments, {
    fields: [members.departmentId],
    references: [departments.id],
  }),
  location: one(locations, {
    fields: [members.locationId],
    references: [locations.id],
  }),
}));

// === INSERTS ===
export const insertBranchSchema = createInsertSchema(branches).omit({ id: true, createdAt: true });
export const insertRoleSchema = createInsertSchema(roles).omit({ id: true });
export const insertAppUserSchema = createInsertSchema(appUsers).omit({ id: true, createdAt: true });
export const insertDepartmentSchema = createInsertSchema(departments).omit({ id: true });
export const insertLocationSchema = createInsertSchema(locations).omit({ id: true });
export const insertMemberSchema = createInsertSchema(members, {
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  gender: z.enum(["MALE", "FEMALE"]),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  phone: z.string().regex(/^\d{10}$/, "Phone number must be exactly 10 digits").optional().or(z.literal("")),
  age: z.number().min(0, "Age must be a positive number").optional().nullable(),
  location: z.string().optional().nullable(),
  departmentId: z.number().optional().nullable(),
  address: z.string().optional().nullable(),
  joinDate: z.string().optional().nullable(),
  branchId: z.number().min(1, "Branch is required"),
}).omit({ id: true, createdAt: true });
export const insertFamilySchema = createInsertSchema(families).omit({ id: true, createdAt: true });
export const insertServiceSchema = createInsertSchema(services).omit({ id: true });
export const insertServiceSessionSchema = createInsertSchema(serviceSessions).omit({ id: true, createdAt: true });
export const insertAttendanceSchema = createInsertSchema(attendance).omit({ id: true, createdAt: true });
export const insertEventSchema = createInsertSchema(events).omit({ id: true, createdAt: true });
export const insertDonationTypeSchema = createInsertSchema(donationTypes).omit({ id: true });
export const insertDonationSchema = createInsertSchema(donations).omit({ id: true, createdAt: true });
export const insertPledgeSchema = createInsertSchema(pledges).omit({ id: true });
export const insertAnnouncementSchema = createInsertSchema(announcements).omit({ id: true });
export const insertPrayerRequestSchema = createInsertSchema(prayerRequests).omit({ id: true, createdAt: true });
export const insertAssetSchema = createInsertSchema(assets).omit({ id: true });
export const insertFirstTimerSchema = createInsertSchema(firstTimers).omit({ id: true, createdAt: true });

// === TYPES ===
export type Branch = typeof branches.$inferSelect;
export type InsertBranch = typeof branches.$inferInsert;
export type Role = typeof roles.$inferSelect;
export type AppUser = typeof appUsers.$inferSelect;
export type Department = typeof departments.$inferSelect;
export type Location = typeof locations.$inferSelect;
export type InsertLocation = typeof locations.$inferInsert;
export type Member = typeof members.$inferSelect;
export type Family = typeof families.$inferSelect;
export type Service = typeof services.$inferSelect;
export type ServiceSession = typeof serviceSessions.$inferSelect;
export type Attendance = typeof attendance.$inferSelect;
export type Event = typeof events.$inferSelect;
export type DonationType = typeof donationTypes.$inferSelect;
export type Donation = typeof donations.$inferSelect;
export type Pledge = typeof pledges.$inferSelect;
export type Announcement = typeof announcements.$inferSelect;
export type PrayerRequest = typeof prayerRequests.$inferSelect;
export type Asset = typeof assets.$inferSelect;
export type FirstTimer = typeof firstTimers.$inferSelect;
export type InsertFirstTimer = typeof firstTimers.$inferInsert;
