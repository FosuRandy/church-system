import bcrypt from "bcryptjs";

export async function hashPassword(password: string) {
  const salt = await bcrypt.genSalt(10);
  return await bcrypt.hash(password, salt);
}

export async function comparePasswords(supplied: string, hashed: string) {
  if (!supplied || !hashed) return false;
  return await bcrypt.compare(supplied, hashed);
}
