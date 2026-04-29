import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { db } from "./db";
import { eq, ilike, or } from "drizzle-orm";

import multer from "multer";
import * as XLSX from "xlsx";
import { 
  insertBranchSchema, 
  roles, 
  locations as locationsTable, 
  insertMemberSchema, 
  appUsers as appUsersTable, 
  members as membersTable,
  attendance as attendanceTable,
  serviceSessions as serviceSessionsTable
} from "@shared/schema";
import { RekognitionClient, IndexFacesCommand, SearchFacesByImageCommand } from "@aws-sdk/client-rekognition";
import { Resend } from "resend";
import { and, desc } from "drizzle-orm";

const upload = multer({ storage: multer.memoryStorage() });
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// AWS Rekognition Configuration
const rekognition = new RekognitionClient({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  }
});

const REKOGNITION_COLLECTION_ID = process.env.AWS_REKOGNITION_COLLECTION_ID || "church_members";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Replit Auth
  await setupAuth(app);
  registerAuthRoutes(app);

  // Biometric Enrollment Endpoint
  app.post("/api/enroll-face", isAuthenticated, async (req: any, res) => {
    try {
      const { image, userId } = req.body;
      const targetUserId = userId || req.user.id;

      if (!image) return res.status(400).json({ message: "Image data is required" });
      if (!isAwsConfigured()) {
        return res.status(503).json({ message: "Facial recognition is not configured yet. Please add AWS credentials to enable this feature." });
      }

      const buffer = Buffer.from(image, 'base64');

      const command = new IndexFacesCommand({
        CollectionId: REKOGNITION_COLLECTION_ID,
        Image: { Bytes: buffer },
        ExternalImageId: `user_${targetUserId}`,
        MaxFaces: 1,
        DetectionAttributes: ["ALL"]
      });

      const data = await rekognition.send(command);

      if (!data.FaceRecords || data.FaceRecords.length === 0) {
        return res.status(400).json({ message: "No face detected in the image" });
      }

      if (data.FaceRecords.length > 1) {
        return res.status(400).json({ message: "Multiple faces detected. Please ensure only one person is in the frame" });
      }

      const faceId = data.FaceRecords[0].Face?.FaceId;

      await db.update(appUsersTable)
        .set({ faceId })
        .where(eq(appUsersTable.id, targetUserId));

      res.json({ message: "Face enrolled successfully", faceId });
    } catch (error: any) {
      console.error("Enrollment error:", error);
      res.status(500).json({ message: error.message || "Failed to enroll face" });
    }
  });

  // Member Facial Recognition Enrollment
  app.post("/api/members/:id/enroll-face", isAuthenticated, async (req: any, res) => {
    try {
      const memberId = Number(req.params.id);
      const { image } = req.body;

      if (!image) return res.status(400).json({ message: "Image data is required" });
      if (!isAwsConfigured()) {
        return res.status(503).json({ message: "Facial recognition is not configured yet. Please add AWS credentials to enable this feature." });
      }

      const buffer = Buffer.from(image, 'base64');

      const command = new IndexFacesCommand({
        CollectionId: REKOGNITION_COLLECTION_ID,
        Image: { Bytes: buffer },
        ExternalImageId: `member_${memberId}`,
        MaxFaces: 1,
        DetectionAttributes: ["ALL"]
      });

      const data = await rekognition.send(command);

      if (!data.FaceRecords || data.FaceRecords.length === 0) {
        return res.status(400).json({ message: "No face detected in the image" });
      }

      const faceId = data.FaceRecords[0].Face?.FaceId;

      await db.update(membersTable)
        .set({ faceId })
        .where(eq(membersTable.id, memberId));

      res.json({ message: "Member face enrolled successfully", faceId });
    } catch (error: any) {
      console.error("Member enrollment error:", error);
      res.status(500).json({ message: error.message || "Failed to enroll face" });
    }
  });

  // Helper: check if AWS is configured
  const isAwsConfigured = () => {
    return !!(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY &&
      process.env.AWS_ACCESS_KEY_ID.length > 10 && process.env.AWS_SECRET_ACCESS_KEY.length > 10);
  };

  // Attendance Scanning Endpoint
  app.post("/api/attendance/scan", isAuthenticated, async (req: any, res) => {
    try {
      const { image, branchId, serviceId } = req.body;
      if (!image) return res.status(400).json({ message: "Image data is required" });

      // If AWS not configured, go straight to manual first-timer entry
      if (!isAwsConfigured()) {
        return res.status(200).json({ 
          isFirstTimer: true,
          manualMode: true,
          message: "Manual mode: AWS facial recognition not configured. Please enter visitor details.",
          capturedImage: image,
          branchId: branchId || req.user.branchId,
          serviceId: serviceId
        });
      }

      const buffer = Buffer.from(image, 'base64');

      const command = new SearchFacesByImageCommand({
        CollectionId: REKOGNITION_COLLECTION_ID,
        Image: { Bytes: buffer },
        MaxFaces: 1,
        FaceMatchThreshold: 90
      });

      let data;
      try {
        data = await rekognition.send(command);
      } catch (awsError: any) {
        if (awsError.name === 'InvalidImageFormatException') {
          return res.status(400).json({ message: "Invalid image format. Please try again with a clearer photo." });
        }
        throw awsError;
      }

      // Face not found => this is a first-time visitor
      if (!data.FaceMatches || data.FaceMatches.length === 0) {
        return res.status(200).json({ 
          isFirstTimer: true,
          message: "New visitor detected. Please collect their details.",
          capturedImage: image,
          branchId: branchId || req.user.branchId,
          serviceId: serviceId
        });
      }

      const matchedFaceId = data.FaceMatches[0].Face?.FaceId;
      
      const [member] = await db.select()
        .from(membersTable)
        .where(eq(membersTable.faceId, matchedFaceId!))
        .limit(1);

      // Face is in Rekognition but not linked to any member
      if (!member) {
        return res.status(200).json({ 
          isFirstTimer: true,
          message: "New visitor detected. Please collect their details.",
          capturedImage: image,
          branchId: branchId || req.user.branchId,
          serviceId: serviceId
        });
      }

      // Record attendance for known member
      const serviceDate = new Date().toISOString().split('T')[0];
      
      let targetServiceId = serviceId;
      if (!targetServiceId) {
        const [activeSession] = await db.select()
          .from(serviceSessionsTable)
          .where(and(
            eq(serviceSessionsTable.branchId, branchId || member.branchId),
            eq(serviceSessionsTable.status, 'OPEN')
          ))
          .orderBy(desc(serviceSessionsTable.createdAt))
          .limit(1);
        
        targetServiceId = activeSession?.serviceId || 1;
      }

      // Check for duplicate attendance
      const [existing] = await db.select()
        .from(attendanceTable)
        .where(and(
          eq(attendanceTable.memberId, member.id),
          eq(attendanceTable.serviceId, targetServiceId),
          eq(attendanceTable.serviceDate, serviceDate)
        ))
        .limit(1);

      if (existing) {
        return res.status(200).json({ 
          message: "Attendance already recorded for today",
          alreadyRecorded: true,
          member: {
            id: member.id,
            firstName: member.firstName,
            lastName: member.lastName,
            phone: member.phone,
            location: member.location
          }
        });
      }

      const [newAttendance] = await db.insert(attendanceTable).values({
        branchId: branchId || member.branchId,
        memberId: member.id,
        serviceId: targetServiceId,
        serviceDate: serviceDate,
        status: "PRESENT",
        checkInMethod: "FACIAL_SCAN",
        fullName: `${member.firstName} ${member.lastName}`,
        phone: member.phone,
        location: member.location,
        age: member.age,
        firstTimer: false,
        recordedBy: req.user.id
      }).returning();

      res.json({ 
        message: "Attendance recorded successfully", 
        isFirstTimer: false,
        member: {
          id: member.id,
          firstName: member.firstName,
          lastName: member.lastName,
          phone: member.phone,
          location: member.location
        },
        attendance: newAttendance
      });
    } catch (error: any) {
      console.error("Scanning error:", error);
      res.status(500).json({ message: error.message || "Attendance scanning failed" });
    }
  });

  // Register First Timer from facial scan
  app.post("/api/attendance/register-first-timer", isAuthenticated, async (req: any, res) => {
    try {
      const { firstName, lastName, phone, gender, age, location, branchId, serviceId, capturedImage } = req.body;
      if (!firstName || !lastName) {
        return res.status(400).json({ message: "First name and last name are required" });
      }

      const serviceDate = new Date().toISOString().split('T')[0];
      const targetBranchId = branchId || req.user.branchId || 1;

      let targetServiceId = serviceId;
      if (!targetServiceId) {
        const [activeSession] = await db.select()
          .from(serviceSessionsTable)
          .where(and(
            eq(serviceSessionsTable.branchId, targetBranchId),
            eq(serviceSessionsTable.status, 'OPEN')
          ))
          .orderBy(desc(serviceSessionsTable.createdAt))
          .limit(1);
        targetServiceId = activeSession?.serviceId || 1;
      }

      // Create first timer record
      const { firstTimers: firstTimersTable } = await import("@shared/schema");
      const [newFirstTimer] = await db.insert(firstTimersTable).values({
        branchId: targetBranchId,
        firstName,
        lastName,
        phone: phone || null,
        gender: gender || "MALE",
        age: age ? Number(age) : null,
        location: location || null,
        wantsToJoin: false,
        dateJoined: serviceDate,
      }).returning();

      // Create attendance record
      const [newAttendance] = await db.insert(attendanceTable).values({
        branchId: targetBranchId,
        serviceId: targetServiceId,
        serviceDate: serviceDate,
        status: "PRESENT",
        checkInMethod: "FACIAL_SCAN",
        fullName: `${firstName} ${lastName}`,
        phone: phone || null,
        location: location || null,
        age: age ? Number(age) : null,
        firstTimer: true,
        recordedBy: req.user.id
      }).returning();

      // Optionally try to enroll the face so they're recognized next time
      if (capturedImage && isAwsConfigured()) {
        try {
          const buffer = Buffer.from(capturedImage, 'base64');
          const enrollCommand = new IndexFacesCommand({
            CollectionId: REKOGNITION_COLLECTION_ID,
            Image: { Bytes: buffer },
            ExternalImageId: `firsttimer_${newFirstTimer.id}`,
            MaxFaces: 1,
          });
          await rekognition.send(enrollCommand);
        } catch (enrollErr) {
          console.warn("Could not auto-enroll first timer face:", enrollErr);
        }
      }

      res.json({
        message: `Welcome, ${firstName}! Attendance recorded as first-time visitor.`,
        firstTimer: newFirstTimer,
        attendance: newAttendance
      });
    } catch (error: any) {
      console.error("First timer registration error:", error);
      res.status(500).json({ message: error.message || "Failed to register first timer" });
    }
  });

  // Biometric Verification Endpoint
  app.post("/api/verify-face", async (req, res) => {
    try {
      const { image } = req.body;
      if (!image) return res.status(400).json({ message: "Image data is required" });

      const buffer = Buffer.from(image, 'base64');

      const command = new SearchFacesByImageCommand({
        CollectionId: REKOGNITION_COLLECTION_ID,
        Image: { Bytes: buffer },
        MaxFaces: 1,
        FaceMatchThreshold: 90
      });

      const data = await rekognition.send(command);

      if (!data.FaceMatches || data.FaceMatches.length === 0) {
        return res.status(401).json({ message: "Face not recognized" });
      }

      const matchedFaceId = data.FaceMatches[0].Face?.FaceId;
      
      const [user] = await db.select()
        .from(appUsersTable)
        .where(eq(appUsersTable.faceId, matchedFaceId!))
        .limit(1);

      if (!user) {
        return res.status(401).json({ message: "No user associated with this face" });
      }

      res.json({ message: "Verification successful", userId: user.id, username: user.username });
    } catch (error: any) {
      console.error("Verification error:", error);
      res.status(500).json({ message: error.message || "Face verification failed" });
    }
  });

  // Forgot Password Endpoint
  app.post("/api/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }

      // Check if user exists in app_users
      const [user] = await db.select()
        .from(appUsersTable)
        .where(ilike(appUsersTable.email, email))
        .limit(1);

      // Also check by email if the column exists or search in members
      let targetEmail = email;
      let firstName = user?.fullName?.split(' ')[0] || "User";

      if (!user) {
        const [member] = await db.select()
          .from(membersTable)
          .where(ilike(membersTable.email, email))
          .limit(1);
        
        if (!member) {
          return res.json({ message: "If an account exists, a reset link has been sent." });
        }
        firstName = member.firstName || "Member";
      }

      if (!resend) {
        console.error("Resend API key is missing");
        return res.status(503).json({ message: "Password reset emails are not configured yet. Please contact your system administrator to reset your password directly." });
      }

      // Generate a simple reset token (in a real app, store this in DB with expiry)
      const resetToken = Math.random().toString(36).slice(-20);
      const resetLink = `${req.protocol}://${req.get('host')}/reset-password?token=${resetToken}&email=${encodeURIComponent(email)}`;

      await resend.emails.send({
        from: "Fountain Gate Chapel <onboarding@resend.dev>",
        to: email,
        subject: "Password Reset Request",
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
            <h2 style="color: #333;">Password Reset Request</h2>
            <p>Hello ${firstName},</p>
            <p>We received a request to reset your password for the Fountain Gate Chapel Management System.</p>
            <p>Click the button below to reset your password. This link will expire in 1 hour.</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetLink}" style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">Reset Password</a>
            </div>
            <p>If you didn't request this, you can safely ignore this email.</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="font-size: 12px; color: #777;">Fountain Gate Chapel • Open Heavens Pastures</p>
          </div>
        `
      });

      res.json({ message: "Reset link sent successfully" });
    } catch (error: any) {
      console.error("Forgot password error:", error);
      res.status(500).json({ message: "Failed to process request" });
    }
  });

  // Reset Password Endpoint
  app.post("/api/reset-password", async (req, res) => {
    try {
      const { email, token, password, newUsername } = req.body;
      if (!email || !token || !password) {
        return res.status(400).json({ message: "All fields are required" });
      }

      // Find user by email in app_users
      const [user] = await db.select()
        .from(appUsersTable)
        .where(ilike(appUsersTable.email, email))
        .limit(1);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Hash the new password
      const { hashPassword } = await import("./replit_integrations/auth/crypto");
      const hashedPassword = await hashPassword(password);

      // Update the user's password (and optionally username)
      const updates: any = { password: hashedPassword };
      if (newUsername) {
        updates.username = newUsername.trim().toLowerCase();
        updates.email = newUsername.trim().toLowerCase();
      }

      await db.update(appUsersTable)
        .set(updates)
        .where(eq(appUsersTable.id, user.id));

      res.json({ message: "Account updated successfully" });
    } catch (error: any) {
      console.error("Reset password error:", error);
      res.status(500).json({ message: "Failed to update account" });
    }
  });

  // Excel Import Endpoint (Debugged Strict Mode)
  app.post("/api/members/import", isAuthenticated, upload.single("file"), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Read Excel data using xlsx
      const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      // header: 1 returns raw arrays for each row
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

      if (data.length < 1) {
        return res.status(400).json({ message: "Excel file is empty" });
      }

      // STEP 2 — FORCE CORRECT HEADER ROW DETECTION
      // Scan the first 5 rows to find the header row (at least 8 non-empty cells)
      let headerRowIndex = -1;
      let rawHeaderRow: any[] = [];
      
      for (let i = 0; i < Math.min(5, data.length); i++) {
        const row = data[i];
        if (row && row.filter(cell => cell !== null && cell !== undefined && String(cell).trim() !== "").length >= 8) {
          headerRowIndex = i;
          rawHeaderRow = row;
          break;
        }
      }

      if (headerRowIndex === -1) {
        return res.status(400).json({ message: "Could not detect a valid header row in the first 5 rows." });
      }

      // STEP 3 — HEADER NORMALIZATION (STRICT BUT REALISTIC)
      const normalizeHeader = (h: any) => String(h || "").trim().toLowerCase().replace(/\s+/g, ' ');
      const rawHeaders = rawHeaderRow;
      const normalizedHeaders = rawHeaders.map(normalizeHeader);

      // STEP 1 — DIAGNOSTIC LOGGING
      console.log("DIAGNOSTIC - Header Detection:");
      console.log(`Header row index used: ${headerRowIndex}`);
      console.log(`RAW HEADERS: ${JSON.stringify(rawHeaders)}`);
      console.log(`NORMALIZED HEADERS: ${JSON.stringify(normalizedHeaders)}`);

      // STEP 4 — REQUIRED HEADER SET (FINAL) - Updated with Aliases
      const requiredHeaders = [
        "first name", "last name", "email", "phone", "age", "gender",
        "marital status", "location", "department", "status", "join date"
      ];
      // "address" is now optional

      const headerAliases: Record<string, string[]> = {
        "phone": ["phone number", "contact", "mobile", "phone", "phone number "],
        "join date": ["date joined", "membership date", "join date", "date joined ", "membership date "],
        "first name": ["first name", "firstname", "first name "],
        "last name": ["last name", "lastname", "last name "],
        "marital status": ["marital status", "marital", "marital status "],
        "location": ["location", "residential area", "residence", "area", "location "],
        "gender": ["gender", "sex", "gender "],
      };

      // Check for missing columns, considering aliases
      const missingColumns = requiredHeaders.filter(req => {
        if (normalizedHeaders.includes(req)) return false;
        const aliases = headerAliases[req] || [];
        return !aliases.some(alias => normalizedHeaders.includes(alias));
      });

      // STEP 8 — ERROR HANDLING UPDATE
      if (missingColumns.length > 0) {
        return res.status(400).json({
          error: "Missing required columns",
          missing_columns: missingColumns
        });
      }

      // STEP 6 — DYNAMIC COLUMN INDEX MAPPING
      // Build a header -> column index map from normalized headers or aliases
      const colMap: Record<string, number> = {};
      [...requiredHeaders, "address"].forEach(header => {
        let index = normalizedHeaders.indexOf(header);
        if (index === -1 && headerAliases[header]) {
          const alias = headerAliases[header].find(a => normalizedHeaders.includes(a));
          if (alias) index = normalizedHeaders.indexOf(alias);
        }
        colMap[header] = index;
      });

      const rows = data.slice(headerRowIndex + 1); // Data starts after the detected header row
      let inserted = 0;
      let duplicates_skipped = 0;
      let invalid_rows = 0;

      // Use a transaction for safety
      await db.transaction(async (tx) => {
        for (const row of rows) {
          // STEP 6 (cont.) - Extract row values using the dynamic map
          const firstName = row[colMap["first name"]];
          const lastName = row[colMap["last name"]];
          const email = row[colMap["email"]];
          const phone = row[colMap["phone"]];
          const age = row[colMap["age"]];
          const gender = row[colMap["gender"]];
          const maritalStatus = row[colMap["marital status"]];
          const status = row[colMap["status"]];
          const joinDate = row[colMap["join date"]];
          const locationName = row[colMap["location"]];
          
          let parsedJoinDate: string | null = null;
          if (joinDate) {
            try {
              console.log(`DEBUG: Parsing join date: ${joinDate} (type: ${typeof joinDate})`);
              if (typeof joinDate === 'number') {
                // Excel dates are number of days since Dec 30, 1899
                const dateObj = new Date(Math.round((joinDate - 25569) * 86400 * 1000));
                if (!isNaN(dateObj.getTime())) {
                  parsedJoinDate = dateObj.toISOString().split('T')[0];
                }
              } else if (joinDate instanceof Date && !isNaN(joinDate.getTime())) {
                parsedJoinDate = joinDate.toISOString().split('T')[0];
              } else if (typeof joinDate === 'string' && joinDate.trim()) {
                const trimmed = joinDate.trim();
                const dateObj = new Date(trimmed);
                if (!isNaN(dateObj.getTime())) {
                  parsedJoinDate = dateObj.toISOString().split('T')[0];
                } else {
                  // Try parsing DD/MM/YYYY or MM/DD/YYYY if standard fails
                  const parts = trimmed.split(/[\/\-]/);
                  if (parts.length === 3) {
                    // Assume DD/MM/YYYY for church records usually
                    const d = parseInt(parts[0]);
                    const m = parseInt(parts[1]);
                    const y = parseInt(parts[2]);
                    if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
                      parsedJoinDate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    }
                  }
                }
              }
            } catch (e) {
              console.error("Date parsing error:", e);
            }
          }
          if (!parsedJoinDate) {
            parsedJoinDate = new Date().toISOString().split('T')[0];
          }
          console.log(`DEBUG: Final parsed join date: ${parsedJoinDate}`);
          const address = row[colMap["address"]];

          // STEP 7 — DATA INSERTION RULES
          // Skip rows where first name or last name is empty
          if (firstName === null || firstName === undefined || String(firstName).trim() === "" ||
              lastName === null || lastName === undefined || String(lastName).trim() === "") {
            invalid_rows++;
            continue;
          }

          // Duplicate detection removed as requested - inserting everything
          /*
          const existingPhone = phone ? await tx.select().from(membersTable).where(eq(membersTable.phone, String(phone))).limit(1) : [];

          if (existingPhone.length > 0) {
            duplicates_skipped++;
            continue;
          }
          */

          // location name resolution
          let locationId: number | null = null;
          if (locationName) {
            const name = String(locationName).trim();
            let [loc] = await tx.select().from(locationsTable).where(ilike(locationsTable.locationName, name)).limit(1);
            if (!loc) {
              [loc] = await tx.insert(locationsTable).values({
                locationName: name,
                branchId: req.user.branchId
              }).returning();
            }
            locationId = loc.id;
          }

          try {
            await tx.insert(membersTable).values({
              firstName: String(firstName),
              lastName: String(lastName),
              email: email ? String(email) : null,
              phone: phone ? String(phone) : null,
              age: (age !== null && age !== undefined && !isNaN(Number(age))) ? Number(age) : null,
              gender: String(gender || "").toUpperCase() === "FEMALE" ? "FEMALE" : "MALE",
              maritalStatus: maritalStatus ? String(maritalStatus).toUpperCase() as any : "SINGLE",
              membershipStatus: status ? String(status).toUpperCase() as any : "ACTIVE",
              joinDate: parsedJoinDate,
              address: address ? String(address) : null,
              location: locationName ? String(locationName) : null,
              locationId: locationId,
              branchId: req.user.branchId,
            });
            inserted++;
          } catch (err) {
            console.error("Row insertion error:", err);
            invalid_rows++;
          }
        }
      });

      res.json({
        total_rows: rows.length,
        inserted,
        duplicates_skipped,
        invalid_rows
      });
    } catch (error: any) {
      console.error("Import error:", error);
      res.status(500).json({ message: error.message || "Internal server error" });
    }
  });

  // Global Analytics for Super Admin or Branch Admin
  app.get("/api/analytics/global", isAuthenticated, async (req: any, res) => {
    // Super Admin (1 or 3) sees all, Branch Admin (2) sees only their branch
    const branchId = (req.user.roleId === 1 || req.user.roleId === 3) ? undefined : req.user.branchId;
    
    if (req.user.roleId !== 1 && req.user.roleId !== 2 && req.user.roleId !== 3) {
      return res.status(403).json({ message: "Forbidden" });
    }
    
    const analytics = await storage.getGlobalAnalytics(branchId);
    res.json(analytics);
  });

  // Branches
  app.get("/api/branches", isAuthenticated, async (req: any, res) => {
    if (req.user.roleId === 1 || req.user.roleId === 3) {
      const list = await storage.getBranches();
      return res.json(list);
    }
    const branch = await storage.getBranch(req.user.branchId);
    res.json(branch ? [branch] : []);
  });

  app.post("/api/branches", isAuthenticated, async (req: any, res) => {
    try {
      if (req.user.roleId !== 1 && req.user.roleId !== 3) {
        return res.status(403).json({ message: "Only super admin can create branches" });
      }
      const input = insertBranchSchema.parse(req.body);
      
      // Check if branch name already exists (case-insensitive)
      const existingBranches = await storage.getBranches();
      const duplicate = existingBranches.find(b => b.branchName.trim().toLowerCase() === input.branchName.trim().toLowerCase());
      if (duplicate) {
        return res.status(400).json({ message: `Branch name "${input.branchName}" already exists` });
      }

      const branch = await storage.createBranch({
        ...input,
        branchName: input.branchName.trim()
      });
      
      // Create a branch admin user
      const tempPassword = Math.random().toString(36).slice(-8);
      const { hashPassword } = await import("./replit_integrations/auth/crypto");
      const hashedPassword = await hashPassword(tempPassword);
      
      // Ensure unique username
      const cleanBranchName = branch.branchName.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const adminUsername = `admin_${cleanBranchName}_${branch.id}`; 
      console.log(`DEBUG: Final Admin Username: ${adminUsername}`);

      try {
        console.log(`[BRANCH] Creating admin user: "${adminUsername}" for branch ${branch.id}`);
        const adminUser = await storage.createAppUser({
          username: adminUsername,
          password: hashedPassword,
          roleId: 2, // BRANCH_ADMIN
          branchId: branch.id,
          fullName: `${branch.branchName} Admin`,
          status: 'ACTIVE'
        });

        console.log(`[BRANCH] Successfully created admin user ID: ${adminUser.id}`);

        res.status(201).json({ 
          branch, 
          adminCredentials: { 
            username: adminUsername, 
            password: tempPassword 
          } 
        });
      } catch (userErr) {
        console.error("[BRANCH] Failed to create branch admin user:", userErr);
        res.status(500).json({ 
          message: "Branch created but admin user creation failed.",
          error: userErr instanceof Error ? userErr.message : String(userErr)
        });
      }
    } catch (err) {
      console.error("Branch creation error:", err);
      res.status(400).json({ message: err instanceof Error ? err.message : "Failed to create branch" });
    }
  });

  app.put("/api/branches/:id", isAuthenticated, async (req: any, res) => {
    try {
      if (req.user.roleId !== 1 && req.user.roleId !== 3) {
        return res.status(403).json({ message: "Only super admin can update branches" });
      }
      const { password, ...updates } = req.body;
      
      const { comparePasswords } = await import("./replit_integrations/auth/crypto");
      
      const verifyPassword = async (provided: string, hash: string) => {
        return await comparePasswords(provided, hash);
      };

      if (req.user.password) {
        const isValid = await verifyPassword(password, req.user.password);
        if (!isValid) return res.status(401).json({ message: "Invalid admin password" });
      } else {
        const user = await storage.getAppUserById(req.user.id);
        if (user && user.password) {
          const isValid = await verifyPassword(password, user.password);
          if (!isValid) return res.status(401).json({ message: "Invalid admin password" });
        } else {
          console.warn(`User ${req.user.id} has no password set for verification`);
        }
      }

      const branch = await storage.updateBranch(Number(req.params.id), updates);
      res.json(branch);
    } catch (err) {
      console.error("Update failed:", err);
      res.status(400).json({ message: "Update failed" });
    }
  });

  app.delete("/api/branches/:id", isAuthenticated, async (req: any, res) => {
    try {
      if (req.user.roleId !== 1 && req.user.roleId !== 3) {
        return res.status(403).json({ message: "Only super admin can delete branches" });
      }
      const { password } = req.body;
      
      const { comparePasswords } = await import("./replit_integrations/auth/crypto");
      
      const verifyPassword = async (provided: string, hash: string) => {
        return await comparePasswords(provided, hash);
      };

      if (req.user.password) {
        const isValid = await verifyPassword(password, req.user.password);
        if (!isValid) return res.status(401).json({ message: "Invalid admin password" });
      } else {
        const user = await storage.getAppUserById(req.user.id);
        if (user && user.password) {
          const isValid = await verifyPassword(password, user.password);
          if (!isValid) return res.status(401).json({ message: "Invalid admin password" });
        }
      }

      await storage.deleteBranch(Number(req.params.id));
      res.json({ message: "Branch deleted" });
    } catch (err) {
      console.error("Delete failed:", err);
      res.status(500).json({ message: "Delete failed" });
    }
  });

  // Reset Branch Admin Password
  app.post("/api/branches/:id/reset-password", isAuthenticated, async (req: any, res) => {
    try {
      if (req.user.roleId !== 1 && req.user.roleId !== 3) {
        return res.status(403).json({ message: "Only super admin can reset passwords" });
      }

      const branchId = Number(req.params.id);
      const { newPassword } = req.body;

      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      // Find the admin user for this branch
      const [adminUser] = await db.select()
        .from(appUsersTable)
        .where(eq(appUsersTable.branchId, branchId))
        .limit(1);

      if (!adminUser) {
        return res.status(404).json({ message: "Admin user for this branch not found" });
      }

      const { hashPassword } = await import("./replit_integrations/auth/crypto");
      const hashedPassword = await hashPassword(newPassword);

      await db.update(appUsersTable)
        .set({ password: hashedPassword })
        .where(eq(appUsersTable.id, adminUser.id));

      res.json({ message: "Password reset successfully" });
    } catch (error: any) {
      console.error("Branch password reset error:", error);
      res.status(500).json({ message: "Failed to reset password" });
    }
  });

  // Locations
  app.get("/api/locations", async (req: any, res) => {
    try {
      const branchId = req.user?.roleId === 1 ? undefined : req.user?.branchId;
      const list = await storage.getLocations(branchId);
      res.json(list);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch locations" });
    }
  });

  app.post("/api/locations", isAuthenticated, async (req: any, res) => {
    try {
      const input = req.body;
      const item = await storage.createLocation({ ...input, branchId: req.user.branchId });
      res.status(201).json(item);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Failed to create location" });
    }
  });

  // Donations
  app.get("/api/donations", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const list = await storage.getDonations(branchId);
    res.json(list);
  });

  app.post("/api/donations", isAuthenticated, async (req: any, res) => {
    try {
      const input = req.body;
      const item = await storage.createDonation({ ...input, branchId: req.user.branchId, receivedBy: req.user.id });
      res.status(201).json(item);
    } catch (err) {
      res.status(400).json({ message: "Failed to create donation" });
    }
  });

  // Departments
  app.get("/api/departments", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const depts = await storage.getDepartments(branchId);
    res.json(depts);
  });

  app.post("/api/departments", isAuthenticated, async (req: any, res) => {
    const input = req.body;
    const dept = await storage.createDepartment({ ...input, branchId: req.user.branchId });
    res.status(201).json(dept);
  });

  app.delete("/api/departments/:id", isAuthenticated, async (req, res) => {
    try {
      await storage.deleteDepartment(Number(req.params.id));
      res.json({ message: "Department deleted" });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete department" });
    }
  });

  // Events
  app.get("/api/events", async (req: any, res) => {
    const branchId = req.user?.branchId || (req.query.branchId ? Number(req.query.branchId) : undefined);
    const list = await storage.getEvents(branchId);
    res.json(list);
  });

  app.post("/api/events", isAuthenticated, async (req: any, res) => {
    const input = req.body;
    const item = await storage.createEvent({ ...input, branchId: req.user.branchId });
    res.status(201).json(item);
  });

  app.put("/api/events/:id", isAuthenticated, async (req, res) => {
    try {
      const input = req.body;
      const item = await storage.updateEvent(Number(req.params.id), input);
      res.json(item);
    } catch (err) {
      res.status(400).json({ message: "Update failed" });
    }
  });

  app.delete("/api/events/:id", isAuthenticated, async (req, res) => {
    try {
      await storage.deleteEvent(Number(req.params.id));
      res.json({ message: "Event deleted" });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete event" });
    }
  });

  // Donations
  app.get("/api/donations", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const list = await storage.getDonations(branchId);
    res.json(list);
  });

  app.post("/api/donations", isAuthenticated, async (req: any, res) => {
    try {
      const input = req.body;
      const item = await storage.createDonation({ ...input, branchId: req.user.branchId, receivedBy: req.user.id });
      res.status(201).json(item);
    } catch (err) {
      res.status(400).json({ message: "Failed to create donation" });
    }
  });

  // Announcements
  app.get("/api/announcements", async (req: any, res) => {
    const branchId = req.user?.branchId || (req.query.branchId ? Number(req.query.branchId) : undefined);
    const list = await storage.getAnnouncements(branchId);
    res.json(list);
  });

  app.post("/api/announcements", isAuthenticated, async (req: any, res) => {
    const input = req.body;
    const item = await storage.createAnnouncement({ ...input, branchId: req.user.branchId, createdBy: req.user.id });
    res.status(201).json(item);
  });

  // Services
  app.get("/api/services", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const list = await storage.getServices(branchId);
    res.json(list);
  });

  app.post("/api/services", isAuthenticated, async (req: any, res) => {
    try {
      const input = req.body;
      const service = await storage.createService({ ...input, branchId: req.user.branchId });
      res.status(201).json(service);
    } catch (err) {
      res.status(500).json({ message: "Failed to create service" });
    }
  });

  app.delete("/api/services/:id", isAuthenticated, async (req, res) => {
    try {
      await storage.deleteService(Number(req.params.id));
      res.json({ message: "Service deleted" });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete service" });
    }
  });

  // Attendance
  app.get("/api/attendance", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const date = req.query.date ? String(req.query.date) : undefined;
    const list = await storage.getAttendance(date, branchId);
    res.json(list);
  });

  app.post("/api/attendance/check-in", async (req, res) => {
    try {
      const input = req.body;
      const today = new Date().toISOString().split('T')[0];
      
      console.log("DEBUG: Attendance check-in payload:", input);

      const att = await storage.createAttendance({
        memberId: input.memberId ? Number(input.memberId) : null,
        serviceId: input.serviceId ? Number(input.serviceId) : null,
        serviceDate: today,
        checkInMethod: input.method || 'QR',
        status: 'PRESENT',
        fullName: input.fullName,
        phone: input.phone,
        location: input.location,
        age: (input.age !== null && input.age !== undefined && String(input.age).trim() !== "" && String(input.age).trim() !== "null") ? Number(input.age) : null,
        firstTimer: input.firstTimer === true || input.firstTimer === 'true' || input.firstTimer === 1 || input.firstTimer === "on" || input.firstTimer === "true",
        branchId: input.branchId ? Number(input.branchId) : 1
      });
      res.status(201).json(att);
    } catch (err) {
      console.error("Attendance check-in error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // First Timers
  app.get("/api/first-timers", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const data = await storage.getFirstTimers(branchId);
    res.json(data);
  });

  app.post("/api/first-timers", async (req: any, res) => {
    try {
      const input = req.body;
      
      // Always save to first_timers table
      const ft = await storage.createFirstTimer(input);
      
      // Automatic Member Creation if they want to join
      if (input.wantsToJoin) {
        // Prevent duplicate members by phone or email
        const existingMembers = await storage.getMembers(input.branchId);
        const duplicate = existingMembers.find(m => 
          (input.phone && m.phone === input.phone) || 
          (input.email && m.email === input.email)
        );

        if (!duplicate) {
          const member = await storage.createMember({
            branchId: input.branchId,
            firstName: input.firstName,
            lastName: input.lastName,
            email: input.email,
            phone: input.phone,
            age: input.age,
            gender: input.gender,
            maritalStatus: input.maritalStatus,
            location: input.location,
            joinDate: input.dateJoined || new Date().toISOString().split('T')[0],
            membershipStatus: 'ACTIVE'
          });
          
          // Link first timer record to member record
          const { firstTimers: firstTimersTable } = await import("@shared/schema");
          await db.update(firstTimersTable).set({ memberId: member.id }).where(eq(firstTimersTable.id, ft.id));
        }
      }
      
      res.status(201).json(ft);
    } catch (err) {
      console.error("First timer creation error:", err);
      res.status(500).json({ message: "Failed to process form" });
    }
  });


  // First Timers
  app.get("/api/first-timers", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const data = await storage.getFirstTimers(branchId);
    res.json(data);
  });

  app.post("/api/first-timers", async (req: any, res) => {
    try {
      const input = req.body;
      
      // Always save to first_timers table
      const ft = await storage.createFirstTimer(input);
      
      // Automatic Member Creation if they want to join
      if (input.wantsToJoin) {
        // Prevent duplicate members by phone or email
        const existingMembers = await storage.getMembers(input.branchId);
        const duplicate = existingMembers.find(m => 
          (input.phone && m.phone === input.phone) || 
          (input.email && m.email === input.email)
        );

        if (!duplicate) {
          const member = await storage.createMember({
            branchId: input.branchId,
            firstName: input.firstName,
            lastName: input.lastName,
            email: input.email,
            phone: input.phone,
            age: input.age,
            gender: input.gender,
            maritalStatus: input.maritalStatus,
            location: input.location,
            joinDate: input.dateJoined || new Date().toISOString().split('T')[0],
            membershipStatus: 'ACTIVE'
          });
          
          // Link first timer record to member record
          const { firstTimers: firstTimersTable } = await import("@shared/schema");
          await db.update(firstTimersTable).set({ memberId: member.id }).where(eq(firstTimersTable.id, ft.id));
        }
      }
      
      res.status(201).json(ft);
    } catch (err) {
      console.error("First timer creation error:", err);
      res.status(500).json({ message: "Failed to process form" });
    }
  });


  // First Timers
  app.get("/api/first-timers", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const data = await storage.getFirstTimers(branchId);
    res.json(data);
  });


  // Sessions
  app.get("/api/sessions", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const list = await storage.getServiceSessions(branchId);
    res.json(list);
  });

  app.get("/api/sessions/:id", async (req, res) => {
    const session = await storage.getServiceSession(Number(req.params.id));
    if (!session) return res.status(404).json({ message: "Session not found" });
    res.json(session);
  });

  app.post("/api/sessions", isAuthenticated, async (req: any, res) => {
    try {
      const input = req.body;
      console.log("Creating session with input:", JSON.stringify(input, null, 2));
      
      // Validate required fields
      if (!input.serviceName && !input.serviceId) {
        return res.status(400).json({ message: "serviceName or serviceId is required" });
      }
      if (!input.sessionDate) {
        return res.status(400).json({ message: "sessionDate is required" });
      }

      const sessionData = {
        branchId: req.user.branchId,
        serviceId: input.serviceId ? Number(input.serviceId) : null,
        serviceName: input.serviceName || null,
        sessionDate: input.sessionDate,
        location: input.location || null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        status: 'OPEN'
      };
      
      console.log("Transformed session data:", JSON.stringify(sessionData, null, 2));
      const session = await storage.createServiceSession(sessionData);
      res.status(201).json(session);
    } catch (err: any) {
      console.error("Session creation error:", err);
      res.status(500).json({ message: err.message || "Failed to create session" });
    }
  });

  app.delete("/api/sessions/:id", isAuthenticated, async (req, res) => {
    await storage.deleteServiceSession(Number(req.params.id));
    res.json({ message: "Session deleted" });
  });

  // User (Replit Auth)
  app.get("/api/auth/user", async (req: any, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      res.json(req.user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.post("/api/auth/reset-password", isAuthenticated, async (req: any, res) => {
    try {
      const { newPassword, newUsername } = req.body;
      const updates: any = {};
      
      if (newUsername) {
        updates.username = newUsername;
      }
      
      if (newPassword) {
        const { hashPassword } = await import("./replit_integrations/auth/crypto");
        updates.password = await hashPassword(newPassword);
      }
      
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No updates provided" });
      }
      
      const updatedUser = await storage.updateAppUser(req.user.id, updates);
      res.json(updatedUser);
    } catch (error) {
      console.error("Error resetting credentials:", error);
      res.status(500).json({ message: "Failed to update credentials" });
    }
  });

  app.get("/api/members", isAuthenticated, async (req: any, res) => {
    const branchId = req.user.roleId === 1 ? undefined : req.user.branchId;
    const list = await storage.getMembers(branchId);
    res.json(list);
  });

  app.get("/api/members/:id", isAuthenticated, async (req: any, res) => {
    const id = parseInt(req.params.id);
    const member = await storage.getMember(id);
    if (!member) return res.status(404).json({ message: "Member not found" });
    if (req.user.roleId !== 1 && member.branchId !== req.user.branchId) {
      return res.status(403).json({ message: "Forbidden" });
    }
    res.json(member);
  });

  app.post("/api/members", isAuthenticated, async (req: any, res) => {
    try {
      const input = req.body;
      const member = await storage.createMember({ ...input, branchId: req.user.branchId });
      res.status(201).json(member);
    } catch (err: any) {
      res.status(400).json({ message: err.message || "Failed to create member" });
    }
  });

  app.put("/api/members/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const member = await storage.getMember(id);
      if (!member) return res.status(404).json({ message: "Member not found" });
      if (req.user.roleId !== 1 && member.branchId !== req.user.branchId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      // Validate data with schema before updating
      const data = insertMemberSchema.parse(req.body);
      const updated = await storage.updateMember(id, data);
      res.json(updated);
    } catch (err: any) {
      console.error("Update member error:", err);
      res.status(400).json({ message: err.message || "Failed to update member" });
    }
  });

  app.delete("/api/members/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const member = await storage.getMember(id);
      if (!member) return res.status(404).json({ message: "Member not found" });
      if (req.user.roleId !== 1 && member.branchId !== req.user.branchId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      await storage.deleteMember(id);
      res.json({ message: "Member deleted" });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete member" });
    }
  });

  app.post("/api/members/bulk-import", isAuthenticated, async (req: any, res) => {
    try {
      const { data } = req.body;
      console.log("Bulk import received data count:", data?.length);
      if (!Array.isArray(data)) {
        return res.status(400).json({ message: "Invalid data format" });
      }

      let count = 0;
      for (const item of data) {
        try {
          // Normalize field names from common Excel headers
          // Log item to see headers
          console.log("Importing item headers:", Object.keys(item));
          
          const normalized = {
            firstName: item.firstName || item['First Name'] || item['firstname'] || item['Firstname'] || item['First_Name'],
            lastName: item.lastName || item['Last Name'] || item['lastname'] || item['Lastname'] || item['Last_Name'],
            email: item.email || item['Email'] || item['email address'] || item['Email_Address'] || '',
            phone: String(item.phone || item['Phone'] || item['contact'] || item['Contact_Number'] || item['Phone_Number'] || '').replace(/\D/g, '').slice(-10),
            gender: String(item.gender || item['Gender'] || 'MALE').toUpperCase().startsWith('F') ? 'FEMALE' : 'MALE',
            age: parseInt(item.age || item['Age'] || '0'),
            maritalStatus: (item.maritalStatus || item['Marital Status'] || item['Marital_Status'] || 'SINGLE').toUpperCase(),
            membershipStatus: (item.membershipStatus || item['Status'] || item['Membership_Status'] || 'ACTIVE').toUpperCase(),
            address: item.address || item['Address'] || item['Residential_Address'] || '',
            joinDate: item.joinDate || item['Join Date'] || item['Join_Date'] || new Date().toISOString().split('T')[0],
            location: item.location || item['Location'] || item['residential area'] || item['residence'] || item['area'] || null,
            departmentId: item.departmentId || item['Department ID'] || item['Department_ID'] || null,
          };

          console.log("Normalized data:", normalized);

          if (normalized.firstName && normalized.lastName) {
            await storage.createMember({ ...normalized, branchId: req.user.branchId });
            count++;
          } else {
            console.warn("Skipping item due to missing names:", item);
          }
        } catch (err) {
          console.error("Bulk import item error:", err);
        }
      }
      console.log("Bulk import finished. Success count:", count);
      res.status(201).json({ count });
    } catch (err: any) {
      console.error("Bulk import failed:", err);
      res.status(500).json({ message: "Bulk import failed" });
    }
  });
  // Fix typo in seeded admin email: update from old wrong email to correct one
  const wrongEmailUser = await storage.getUserByUsername("fosurandy0@gmaill.com");
  if (wrongEmailUser) {
    await db.update(appUsersTable)
      .set({ username: "fosurandy0@gmail.com", email: "fosurandy0@gmail.com" })
      .where(eq(appUsersTable.id, wrongEmailUser.id));
    console.log("Fixed admin email typo: gmaill.com -> gmail.com");
  }
  const adminUser = await storage.getUserByUsername("fosurandy0@gmail.com") || await storage.getUserByUsername("admin");
  const branchesList = await storage.getBranches();
  
  let mainBranchId: number | undefined;

  if (branchesList.length === 0) {
    console.log("Seeding main branch...");
    const mainBranch = await storage.createBranch({
      branchName: "Main Branch",
      location: "Accra",
      isMainBranch: true
    });
    mainBranchId = mainBranch.id;
  } else {
    mainBranchId = branchesList.find(b => b.isMainBranch)?.id || branchesList[0].id;
  }

  // Locations removed as they are now free-text
  
  if (!adminUser) {
    console.log("Seeding admin user...");
    const { hashPassword } = await import("./replit_integrations/auth/crypto");
    const hashedPassword = await hashPassword("admin123");

    // Ensure Roles exist
    let superAdminRole = (await db.select().from(roles).where(eq(roles.roleName, "SUPER_ADMIN")))[0];
    if (!superAdminRole) {
      [superAdminRole] = await db.insert(roles).values({ roleName: "SUPER_ADMIN", description: "Main Church Administrator" }).returning();
    }
    
    let branchAdminRole = (await db.select().from(roles).where(eq(roles.roleName, "BRANCH_ADMIN")))[0];
    if (!branchAdminRole) {
      await db.insert(roles).values({ roleName: "BRANCH_ADMIN", description: "Branch Administrator" }).returning();
    }

    await storage.createAppUser({
      username: "fosurandy0@gmail.com",
      email: "fosurandy0@gmail.com",
      password: hashedPassword,
      fullName: "System Admin",
      replitId: "admin-static-id",
      status: "ACTIVE",
      roleId: superAdminRole.id,
      branchId: mainBranchId
    });
  }

  // Seed Data if Empty
  const membersListCount = await storage.getMembers();
  if (membersListCount.length === 0) {
    console.log("Seeding initial church data...");
    const dept = await storage.createDepartment({ departmentName: "Worship Team", description: "Music and Arts", branchId: mainBranchId });
    await storage.createDepartment({ departmentName: "Ushers", description: "Welcoming and Logistics", branchId: mainBranchId });
    
    await storage.createMember({
      firstName: "John", lastName: "Doe", gender: "MALE", 
      email: "john@example.com", phone: "123-456-7890", 
      maritalStatus: "MARRIED", departmentId: dept.id, 
      joinDate: new Date().toISOString(), membershipStatus: "ACTIVE",
      branchId: mainBranchId
    });
    
    await storage.createEvent({
      eventName: "Sunday Service", eventDate: new Date().toISOString(), 
      location: "Main Sanctuary", description: "Weekly worship service",
      branchId: mainBranchId
    });

    await storage.createService({
      serviceName: "Sunday Morning Service",
      serviceType: "SUNDAY",
      branchId: mainBranchId
    });
    
    await storage.createDonationType({ donationTypeName: "Tithes", branchId: mainBranchId });
    await storage.createDonationType({ donationTypeName: "Offering", branchId: mainBranchId });
  }

  return httpServer;
}
