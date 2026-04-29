import { db } from "./db";
import { 
  appUsers, members, departments, events, donations, donationTypes, announcements, prayerRequests,
  attendance, services, serviceSessions, locations, branches, firstTimers,
  type AppUser, type Member, type Department, type Event, type Donation, type DonationType, type Announcement, type PrayerRequest,
  type Service, type Attendance, type ServiceSession, type Location, type InsertLocation, type Branch, type InsertBranch,
  type FirstTimer, type InsertFirstTimer
} from "@shared/schema";
import { eq, desc, and, ilike } from "drizzle-orm";

export interface IStorage {
  // Branches
  getBranches(): Promise<Branch[]>;
  getBranch(id: number): Promise<Branch | undefined>;
  createBranch(branch: InsertBranch): Promise<Branch>;

  updateBranch(id: number, branch: Partial<InsertBranch>): Promise<Branch>;
  deleteBranch(id: number): Promise<void>;

  // Members
  getMembers(branchId?: number): Promise<Member[]>;
  getMember(id: number): Promise<Member | undefined>;
  createMember(member: any): Promise<Member>;
  updateMember(id: number, member: any): Promise<Member>;
  
  // Locations
  getLocations(branchId?: number): Promise<Location[]>;
  createLocation(location: InsertLocation): Promise<Location>;

  // Departments
  getDepartments(branchId?: number): Promise<Department[]>;
  createDepartment(dept: any): Promise<Department>;
  deleteDepartment(id: number): Promise<void>;

  // Events
  getEvents(branchId?: number): Promise<Event[]>;
  createEvent(event: any): Promise<Event>;
  updateEvent(id: number, event: any): Promise<Event>;
  deleteEvent(id: number): Promise<void>;

  // Donations
  getDonations(branchId?: number): Promise<Donation[]>;
  createDonation(donation: any): Promise<Donation>;
  createDonationType(dt: any): Promise<DonationType>;

  // Announcements
  getAnnouncements(branchId?: number): Promise<Announcement[]>;
  createAnnouncement(ann: any): Promise<Announcement>;

  // Prayer Requests
  getPrayerRequests(branchId?: number): Promise<PrayerRequest[]>;
  createPrayerRequest(req: any): Promise<PrayerRequest>;

  // User (Replit Auth)
  getUserByReplitId(replitId: string): Promise<AppUser | undefined>;
  getAppUserById(id: number): Promise<AppUser | undefined>;
  getUserByUsername(username: string): Promise<AppUser | undefined>;
  getUserByEmail(email: string): Promise<AppUser | undefined>;
  updateAppUser(id: number, updates: Partial<AppUser>): Promise<AppUser>;
  createAppUser(user: any): Promise<AppUser>;

  // Attendance
  getAttendance(date?: string, branchId?: number): Promise<any[]>;
  createAttendance(att: any): Promise<any>;
  
  // Service Sessions
  getServiceSessions(branchId?: number): Promise<ServiceSession[]>;
  getServiceSession(id: number): Promise<ServiceSession | undefined>;
  createServiceSession(session: any): Promise<ServiceSession>;
  deleteServiceSession(id: number): Promise<void>;
  
  // Services
  getServices(branchId?: number): Promise<Service[]>;
  createService(s: any): Promise<Service>;
  deleteService(id: number): Promise<void>;

  // First Timers
  getFirstTimers(branchId?: number): Promise<FirstTimer[]>;
  createFirstTimer(ft: InsertFirstTimer): Promise<FirstTimer>;
}

export class DatabaseStorage implements IStorage {
  // Branches
  async getBranches(): Promise<Branch[]> {
    return await db.select().from(branches);
  }
  async getBranch(id: number): Promise<Branch | undefined> {
    const [branch] = await db.select().from(branches).where(eq(branches.id, id));
    return branch;
  }
  async createBranch(insertBranch: InsertBranch): Promise<Branch> {
    const trimmedName = insertBranch.branchName.trim();
    const [branch] = await db.insert(branches).values({
      ...insertBranch,
      branchName: trimmedName
    }).returning();
    return branch;
  }
  async updateBranch(id: number, updates: Partial<InsertBranch>): Promise<Branch> {
    const [branch] = await db.update(branches).set(updates).where(eq(branches.id, id)).returning();
    return branch;
  }
  async deleteBranch(id: number): Promise<void> {
    await db.transaction(async (tx) => {
      // Order is important to satisfy FK constraints
      await tx.delete(attendance).where(eq(attendance.branchId, id));
      await tx.delete(serviceSessions).where(eq(serviceSessions.branchId, id));
      await tx.delete(services).where(eq(services.branchId, id));
      await tx.delete(members).where(eq(members.branchId, id));
      await tx.delete(departments).where(eq(departments.branchId, id));
      await tx.delete(events).where(eq(events.branchId, id));
      await tx.delete(donations).where(eq(donations.branchId, id));
      await tx.delete(announcements).where(eq(announcements.branchId, id));
      await tx.delete(prayerRequests).where(eq(prayerRequests.branchId, id));
      await tx.delete(locations).where(eq(locations.branchId, id));
      await tx.delete(appUsers).where(eq(appUsers.branchId, id));
      await tx.delete(branches).where(eq(branches.id, id));
    });
  }

  // Members
  async getMembers(branchId?: number): Promise<Member[]> {
    if (branchId) {
      return await db.select().from(members).where(eq(members.branchId, branchId)).orderBy(desc(members.createdAt));
    }
    return await db.select().from(members).orderBy(desc(members.createdAt));
  }
  async getMember(id: number): Promise<Member | undefined> {
    const [member] = await db.select().from(members).where(eq(members.id, id));
    return member;
  }
  async createMember(insertMember: any): Promise<Member> {
    const [member] = await db.insert(members).values(insertMember).returning();
    return member;
  }
  async updateMember(id: number, updates: any): Promise<Member> {
    const [member] = await db.update(members).set(updates).where(eq(members.id, id)).returning();
    return member;
  }
  async deleteMember(id: number): Promise<void> {
    await db.delete(members).where(eq(members.id, id));
  }

  // Locations
  async getLocations(branchId?: number): Promise<Location[]> {
    if (branchId) {
      return await db.select().from(locations).where(eq(locations.branchId, branchId));
    }
    return await db.select().from(locations);
  }
  async createLocation(location: InsertLocation): Promise<Location> {
    const [newLocation] = await db.insert(locations).values(location).returning();
    return newLocation;
  }

  // Attendance
  async getAttendance(date?: string, branchId?: number): Promise<any[]> {
    let query = db.select().from(attendance);
    const conditions = [];
    if (date) conditions.push(eq(attendance.serviceDate, date));
    if (branchId) conditions.push(eq(attendance.branchId, branchId));
    
    if (conditions.length > 0) {
      // @ts-ignore - drizzle-orm complex where building
      return await query.where(and(...conditions)).orderBy(desc(attendance.createdAt));
    }
    return await query.orderBy(desc(attendance.createdAt));
  }

  // Cross-branch analytics for Super Admin or Branch Admin
  async getGlobalAnalytics(branchId?: number) {
    const branchesList = branchId 
      ? [await this.getBranch(branchId)].filter(Boolean) as Branch[]
      : await this.getBranches();

    const analytics = await Promise.all(branchesList.map(async (branch) => {
      const branchMembers = await db.select().from(members).where(eq(members.branchId, branch.id));
      const branchDonations = await db.select().from(donations).where(eq(donations.branchId, branch.id));
      
      const totalDonations = branchDonations.reduce((sum, d) => sum + Number(d.amount), 0);

      // Top Locations Calculation (including free-text locations)
      const locationCounts: Record<string, number> = {};
      branchMembers.forEach(m => {
        const loc = m.location || "Unknown";
        locationCounts[loc] = (locationCounts[loc] || 0) + 1;
      });

      const topLocations = Object.entries(locationCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
      
      return {
        branchName: branch.branchName,
        memberCount: branchMembers.length,
        totalDonations,
        topLocations
      };
    }));
    return analytics;
  }
  async createAttendance(att: any): Promise<any> {
    const [a] = await db.insert(attendance).values(att).returning();
    return a;
  }

  // Service Sessions
  async getServiceSessions(branchId?: number): Promise<ServiceSession[]> {
    if (branchId) {
      return await db.select().from(serviceSessions).where(eq(serviceSessions.branchId, branchId)).orderBy(desc(serviceSessions.sessionDate));
    }
    return await db.select().from(serviceSessions).orderBy(desc(serviceSessions.sessionDate));
  }
  async getServiceSession(id: number): Promise<ServiceSession | undefined> {
    const [session] = await db.select().from(serviceSessions).where(eq(serviceSessions.id, id));
    return session;
  }
  async createServiceSession(session: any): Promise<ServiceSession> {
    const [s] = await db.insert(serviceSessions).values(session).returning();
    return s;
  }
  async deleteServiceSession(id: number): Promise<void> {
    await db.delete(serviceSessions).where(eq(serviceSessions.id, id));
  }

  // Services
  async getServices(branchId?: number): Promise<Service[]> {
    if (branchId) {
      return await db.select().from(services).where(eq(services.branchId, branchId));
    }
    return await db.select().from(services);
  }
  async createService(s: any): Promise<Service> {
    const [service] = await db.insert(services).values(s).returning();
    return service;
  }
  async deleteService(id: number): Promise<void> {
    await db.delete(services).where(eq(services.id, id));
  }

  // Departments
  async getDepartments(branchId?: number): Promise<Department[]> {
    if (branchId) {
      return await db.select().from(departments).where(eq(departments.branchId, branchId));
    }
    return await db.select().from(departments);
  }
  async createDepartment(dept: any): Promise<Department> {
    const [d] = await db.insert(departments).values(dept).returning();
    return d;
  }
  async deleteDepartment(id: number): Promise<void> {
    await db.delete(departments).where(eq(departments.id, id));
  }

  // Events
  async getEvents(branchId?: number): Promise<Event[]> {
    if (branchId) {
      return await db.select().from(events).where(eq(events.branchId, branchId)).orderBy(desc(events.eventDate));
    }
    return await db.select().from(events).orderBy(desc(events.eventDate));
  }
  async createEvent(event: any): Promise<Event> {
    const [e] = await db.insert(events).values(event).returning();
    return e;
  }
  async updateEvent(id: number, updates: any): Promise<Event> {
    const [event] = await db.update(events).set(updates).where(eq(events.id, id)).returning();
    return event;
  }
  async deleteEvent(id: number): Promise<void> {
    await db.delete(events).where(eq(events.id, id));
  }

  // Donations
  async getDonations(branchId?: number): Promise<Donation[]> {
    if (branchId) {
      return await db.select().from(donations).where(eq(donations.branchId, branchId)).orderBy(desc(donations.donationDate));
    }
    return await db.select().from(donations).orderBy(desc(donations.donationDate));
  }
  async createDonation(donation: any): Promise<Donation> {
    const [d] = await db.insert(donations).values(donation).returning();
    return d;
  }
  async createDonationType(dt: any): Promise<DonationType> {
    const [d] = await db.insert(donationTypes).values(dt).returning();
    return d;
  }

  // Announcements
  async getAnnouncements(branchId?: number): Promise<Announcement[]> {
    if (branchId) {
      return await db.select().from(announcements).where(eq(announcements.branchId, branchId)).orderBy(desc(announcements.publishDate));
    }
    return await db.select().from(announcements).orderBy(desc(announcements.publishDate));
  }
  async createAnnouncement(ann: any): Promise<Announcement> {
    const [a] = await db.insert(announcements).values(ann).returning();
    return a;
  }

  // Prayer Requests
  async getPrayerRequests(branchId?: number): Promise<PrayerRequest[]> {
    if (branchId) {
      return await db.select().from(prayerRequests).where(eq(prayerRequests.branchId, branchId)).orderBy(desc(prayerRequests.createdAt));
    }
    return await db.select().from(prayerRequests).orderBy(desc(prayerRequests.createdAt));
  }
  async createPrayerRequest(req: any): Promise<PrayerRequest> {
    const [p] = await db.insert(prayerRequests).values(req).returning();
    return p;
  }

  // User
  async getUserByReplitId(replitId: string): Promise<AppUser | undefined> {
    const [user] = await db.select().from(appUsers).where(eq(appUsers.replitId, replitId));
    return user;
  }
  async getAppUserById(id: number): Promise<AppUser | undefined> {
    const [user] = await db.select().from(appUsers).where(eq(appUsers.id, id));
    return user;
  }
  async getUserByUsername(username: string): Promise<AppUser | undefined> {
    const [user] = await db.select().from(appUsers).where(eq(appUsers.username, username));
    return user;
  }
  async getUserByEmail(email: string): Promise<AppUser | undefined> {
    const [user] = await db.select().from(appUsers).where(ilike(appUsers.email, email.trim().toLowerCase()));
    return user;
  }
  async updateAppUser(id: number, updates: Partial<AppUser>): Promise<AppUser> {
    const [user] = await db.update(appUsers).set(updates).where(eq(appUsers.id, id)).returning();
    return user;
  }
  async createAppUser(insertUser: any): Promise<AppUser> {
    const [user] = await db.insert(appUsers).values(insertUser).returning();
    return user;
  }

  // First Timers
  async getFirstTimers(branchId?: number): Promise<FirstTimer[]> {
    if (branchId) {
      return await db.select().from(firstTimers).where(eq(firstTimers.branchId, branchId)).orderBy(desc(firstTimers.createdAt));
    }
    return await db.select().from(firstTimers).orderBy(desc(firstTimers.createdAt));
  }

  async createFirstTimer(ft: InsertFirstTimer): Promise<FirstTimer> {
    const [newFt] = await db.insert(firstTimers).values(ft).returning();
    return newFt;
  }
}

export const storage = new DatabaseStorage();
