import "server-only";
import mongoose from "mongoose";
import { connectMongoose } from "@/lib/db/mongoose";
import { UserModel, type UserRole, type UserStatus } from "@/models/user.model";

export interface AuthUserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  role: UserRole;
  status: UserStatus;
}

export interface ActiveUserAuthState {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

export class UserRepository {
  async findByEmailForAuth(email: string): Promise<AuthUserRecord | null> {
    await connectMongoose();
    const doc = await UserModel.findOne({ email: email.toLowerCase().trim() })
      .select("+passwordHash email name role status")
      .lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      email: doc.email,
      name: doc.name,
      passwordHash: doc.passwordHash ?? null,
      role: doc.role,
      status: doc.status,
    };
  }

  async findByIdForAuth(userId: string): Promise<AuthUserRecord | null> {
    if (!mongoose.isValidObjectId(userId)) return null;
    await connectMongoose();
    const doc = await UserModel.findById(userId)
      .select("+passwordHash email name role status")
      .lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      email: doc.email,
      name: doc.name,
      passwordHash: doc.passwordHash ?? null,
      role: doc.role,
      status: doc.status,
    };
  }

  async findAuthStateById(userId: string): Promise<ActiveUserAuthState | null> {
    if (!mongoose.isValidObjectId(userId)) return null;
    await connectMongoose();
    const doc = await UserModel.findById(userId)
      .select("email role status")
      .lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      email: doc.email,
      role: doc.role,
      status: doc.status,
    };
  }

  async createCredentialsUser(input: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<{ id: string; email: string; role: UserRole }> {
    await connectMongoose();
    const created = await UserModel.create({
      email: input.email.toLowerCase().trim(),
      name: input.name.trim(),
      passwordHash: input.passwordHash,
      role: "user",
      status: "active",
    });
    return {
      id: created._id.toString(),
      email: created.email,
      role: created.role,
    };
  }

  async deleteById(userId: string): Promise<void> {
    if (!mongoose.isValidObjectId(userId)) return;
    await connectMongoose();
    await UserModel.deleteOne({ _id: userId });
  }

  async setStatusById(userId: string, status: UserStatus): Promise<boolean> {
    if (!mongoose.isValidObjectId(userId)) return false;
    await connectMongoose();
    const res = await UserModel.updateOne(
      { _id: userId, status: { $ne: "deleted" } },
      { $set: { status } }
    );
    return res.matchedCount > 0;
  }
}

export const userRepository = new UserRepository();
