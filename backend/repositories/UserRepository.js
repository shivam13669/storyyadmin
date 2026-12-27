import { hashUserPassword, verifyUserPassword } from '../utils/passwordHash.js';
import { getDB } from '../db/index.js';

export class UserRepository {
  /**
   * Create a new user
   */
  static async create(fullName, email, password, mobileNumber, countryCode) {
    const db = getDB();

    // These independent lookups can run concurrently; database unique constraints
    // remain the final protection against concurrent duplicate registrations.
    const [emailExists, mobileExists] = await Promise.all([
      db.emailExists(email),
      db.mobileNumberExists(mobileNumber),
    ]);

    if (emailExists) {
      throw new Error('Email already registered');
    }

    if (mobileExists) {
      throw new Error('Mobile number already registered');
    }

    const user = await this.createWithPassword({
      fullName,
      email,
      password,
      mobileNumber,
      countryCode,
      role: 'user',
      testimonialAllowed: 0,
      isSuspended: 0
    });

    return this._formatUserResponse(user);
  }

  /**
   * Create a user from a trusted server-side flow.
   * Accepts a plaintext password, hashes it exactly once, then persists only the hash.
   */
  static async createWithPassword(userData) {
    const db = getDB();
    const hashedPassword = await this.hashPassword(userData.password);

    return db.createUser({
      ...userData,
      password: hashedPassword
    });
  }

  /**
   * Get user by ID (without password)
   */
  static async getById(id) {
    const db = getDB();
    const user = await db.getUserById(id);

    if (!user) {
      throw new Error('User not found');
    }

    return this._formatUserResponse(user);
  }

  /**
   * Get user by email (with password for authentication)
   */
  static async getByEmail(email) {
    const db = getDB();
    const user = await db.getUserByEmail(email);

    if (!user) {
      return null;
    }

    return user;
  }

  /**
   * Get all users
   */
  static async getAll() {
    const db = getDB();
    const users = await db.getAllUsers();

    return users.map(user => this._formatUserResponse(user));
  }

  /**
   * Verify password for user
   */
  static async verifyPassword(hashedPassword, plainPassword) {
    return verifyUserPassword(plainPassword, hashedPassword);
  }

  /**
   * Hash password
   */
  static async hashPassword(password) {
    return hashUserPassword(password);
  }

  /**
   * Update user
   */
  static async update(id, updates) {
    const db = getDB();

    // Hash password if being updated
    if (updates.password) {
      updates.password = await this.hashPassword(updates.password);
    }

    const user = await db.updateUser(id, updates);

    if (!user) {
      throw new Error('User not found');
    }

    return this._formatUserResponse(user);
  }

  /**
   * Delete user
   */
  static async delete(id) {
    const db = getDB();
    
    // Check if user exists and is not admin
    const user = await db.getUserById(id);
    if (!user) {
      throw new Error('User not found');
    }

    if (user.role === 'admin') {
      throw new Error('Cannot delete admin user');
    }

    await db.deleteUser(id);
    return true;
  }

  /**
   * Toggle testimonial permission
   */
  static async toggleTestimonialPermission(id) {
    const db = getDB();
    const user = await db.getUserById(id);

    if (!user) {
      throw new Error('User not found');
    }

    const newValue = !user.testimonialAllowed;
    await db.updateUser(id, { testimonialAllowed: newValue ? 1 : 0 });

    return newValue;
  }

  /**
   * Suspend user
   */
  static async suspend(id) {
    const db = getDB();
    const user = await db.getUserById(id);

    if (!user) {
      throw new Error('User not found');
    }

    if (user.role === 'admin') {
      throw new Error('Cannot suspend admin user');
    }

    await db.updateUser(id, { isSuspended: 1 });
    return true;
  }

  /**
   * Unsuspend user
   */
  static async unsuspend(id) {
    const db = getDB();
    const user = await db.getUserById(id);

    if (!user) {
      throw new Error('User not found');
    }

    await db.updateUser(id, { isSuspended: 0 });
    return true;
  }

  /**
   * Reset user password (admin function)
   */
  static async resetPassword(id, newPassword) {
    const db = getDB();
    const user = await db.getUserById(id);

    if (!user) {
      throw new Error('User not found');
    }

    if (!newPassword || newPassword.length < 8) {
      throw new Error('Password must be at least 8 characters');
    }

    const hashedPassword = await this.hashPassword(newPassword);
    await db.updateUser(id, { password: hashedPassword });

    return true;
  }

  /**
   * Change user password
   */
  static async changePassword(userId, oldPassword, newPassword) {
    const db = getDB();
    const user = await db.getUserById(userId);

    if (!user) {
      throw new Error('User not found');
    }

    // Need to get the password hash from database
    const userWithPassword = await db.getUserByEmail(user.email);

    if (!userWithPassword) {
      throw new Error('User not found');
    }

    const isValidPassword = await this.verifyPassword(userWithPassword.password, oldPassword);

    if (!isValidPassword) {
      throw new Error('Old password is incorrect');
    }

    if (oldPassword === newPassword) {
      throw new Error('New password must be different from old password');
    }

    if (!newPassword || newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters');
    }

    const hashedPassword = await this.hashPassword(newPassword);
    await db.updateUser(userId, { password: hashedPassword });

    return true;
  }

  /**
   * Find or create user via Google OAuth
   */
  static async googleLogin(googleData) {
    const db = getDB();
    const email = googleData.email.trim().toLowerCase();

    // Check if user exists by email
    let user = await db.getUserByEmail(email);

    if (user) {
      // User exists, just verify they're not suspended
      if (user.isSuspended) {
        throw new Error('Your account has been suspended');
      }
      return this._formatUserResponse(user);
    }

    // Create new user from Google data
    // Generate a random password since Google users don't have one
    const randomPassword = Math.random().toString(36).slice(-12);

    // For Google users, use phone number from OAuth if available, otherwise null
    const mobileNumber = googleData.phone_number || null;

    const newUser = await this.createWithPassword({
      fullName: googleData.name || 'Google User',
      email,
      password: randomPassword,
      mobileNumber,
      countryCode: mobileNumber ? (googleData.locale ? googleData.locale.substring(3) : 'US') : null,
      role: 'user',
      testimonialAllowed: 0,
      isSuspended: 0
    });

    return this._formatUserResponse(newUser);
  }

  /**
   * Format user response (remove password and convert boolean fields)
   */
  static _formatUserResponse(user) {
    const { password, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
}
