import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import initSqlJs from 'sql.js';
import bcrypt from 'bcrypt';
import { Pool } from 'pg';
import { IDatabase } from './IDatabase.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, '../../story.db');

export class PostgresDatabase extends IDatabase {
  constructor() {
    super();
    this.pool = null;
  }

  async init() {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error('DATABASE_URL is required');
    }

    const url = new URL(connectionString);
    const ssl = url.hostname.includes('supabase') ? { rejectUnauthorized: false } : undefined;

    this.pool = new Pool({
      connectionString,
      ssl,
      max: 20,
      min: 2,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      keepAlives: true,
      keepAlivesIdleTimeout: 30000,
    });

    await this._createTables();
    await this._makeMobileNumberNullable();
    await this._makeCountryCodeNullable();
    await this._syncCountryCodeWithMobileNumber();
    await this._ensureUsersColumnOrder();
    await this._migrateFromSQLiteIfNeeded();
    await this._cleanupGoogleJunkMobileNumbers();

    console.log('✅ Connected to PostgreSQL database');
  }

  async _query(text, params = []) {
    return this.pool.query(text, params);
  }

  async _withClient(callback) {
    const client = await this.pool.connect();
    try {
      return await callback(client);
    } finally {
      client.release();
    }
  }

  _toBoolean(value) {
    return value === true || value === 1 || value === '1' || value === 'true';
  }

  _normalizeBooleanUpdate(key, value) {
    if (key === 'testimonialAllowed' || key === 'isSuspended' || key === 'isVisible') {
      return this._toBoolean(value);
    }

    return value;
  }

  _mapUserRow(row) {
    return {
      id: row.id,
      fullName: row.full_name,
      email: row.email,
      role: row.role,
      mobileNumber: row.mobile_number,
      countryCode: row.country_code,
      testimonialAllowed: row.testimonial_allowed,
      isSuspended: row.is_suspended,
      signupDate: row.signup_date,
      phoneLastChangedAt: row.phone_last_changed_at,
      gender: row.gender,
      dateOfBirth: row.date_of_birth,
      age: row.age,
      nationality: row.nationality,
      maritalStatus: row.marital_status,
      anniversary: row.anniversary,
      state: row.state,
      district: row.district,
      passportNumber: row.passport_number,
      passportExpiryDate: row.passport_expiry_date,
      passportIssuingCountry: row.passport_issuing_country,
      panCardNumber: row.pan_card_number,
      aadhaarCardNo: row.aadhaar_card_no,
      documents: row.documents,
    };
  }

  _mapBookingRow(row) {
    return {
      id: row.id,
      userId: row.user_id,
      tripName: row.trip_name,
      status: row.status,
      bookingDate: row.booking_date,
      tripDate: row.trip_date,
      details: row.details,
    };
  }

  _mapTestimonialRow(row) {
    return {
      id: row.id,
      userId: row.user_id,
      userName: row.user_name,
      email: row.email,
      tripName: row.trip_name,
      quote: row.quote,
      rating: row.rating,
      role: row.role,
      location: row.location,
      highlight: row.highlight,
      submittedDate: row.submitted_date,
      isVisible: row.is_visible,
    };
  }

  async _createTables() {
    await this._query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        country_code TEXT,
        mobile_number TEXT UNIQUE,
        role TEXT NOT NULL DEFAULT 'user',
        password TEXT NOT NULL,
        signup_date TEXT NOT NULL,
        testimonial_allowed BOOLEAN NOT NULL DEFAULT FALSE,
        is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
        phone_last_changed_at TEXT,
        gender TEXT,
        date_of_birth TEXT,
        age INTEGER,
        nationality TEXT,
        marital_status TEXT,
        anniversary TEXT,
        state TEXT,
        district TEXT,
        passport_number TEXT,
        passport_expiry_date TEXT,
        passport_issuing_country TEXT,
        pan_card_number TEXT,
        aadhaar_card_no TEXT,
        documents TEXT
      )
    `);

    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_last_changed_at TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS gender TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS date_of_birth TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS age INTEGER`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS nationality TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS marital_status TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS anniversary TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS state TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS district TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS passport_number TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS passport_expiry_date TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS passport_issuing_country TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS pan_card_number TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS aadhaar_card_no TEXT`);
    await this._query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS documents TEXT`);

    await this._query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        trip_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        booking_date TEXT NOT NULL,
        trip_date TEXT NOT NULL,
        details TEXT
      )
    `);

    await this._query(`
      CREATE TABLE IF NOT EXISTS testimonials (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        user_name TEXT NOT NULL,
        email TEXT NOT NULL,
        trip_name TEXT NOT NULL,
        quote TEXT NOT NULL,
        rating INTEGER NOT NULL,
        role TEXT,
        location TEXT,
        highlight TEXT,
        submitted_date TEXT NOT NULL,
        is_visible BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);

    await this._query(`
      CREATE TABLE IF NOT EXISTS coupons (
        id SERIAL PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        discount INTEGER NOT NULL,
        discount_type TEXT NOT NULL,
        max_uses INTEGER NOT NULL,
        used_count INTEGER NOT NULL DEFAULT 0,
        expiry_date TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_date TEXT NOT NULL,
        applicable_packages TEXT NOT NULL
      )
    `);

    await this._query(`
      CREATE TABLE IF NOT EXISTS otp_verifications (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        otp TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        purpose TEXT NOT NULL DEFAULT 'signup'
      )
    `);

    await this._query(`
      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL,
        token_hash TEXT UNIQUE NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    await this._query(`CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_email ON password_reset_tokens(email)`);

    await this._query(`
      CREATE TABLE IF NOT EXISTS otp_send_history (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL,
        purpose TEXT NOT NULL,
        sent_at TEXT NOT NULL
      )
    `);

    await this._query(`
      CREATE TABLE IF NOT EXISTS otp_attempts (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL,
        otp_id INTEGER NOT NULL,
        purpose TEXT NOT NULL,
        attempted_at TEXT NOT NULL,
        is_correct BOOLEAN NOT NULL DEFAULT FALSE
      )
    `);

    await this._query(`
      CREATE TABLE IF NOT EXISTS otp_blocks (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL,
        block_reason TEXT NOT NULL,
        blocked_at TEXT NOT NULL,
        unblock_at TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);

    await this._query(`
      CREATE TABLE IF NOT EXISTS package_price_overrides (
        slug TEXT PRIMARY KEY,
        base_price INTEGER,
        old_price INTEGER,
        markup_percent DOUBLE PRECISION,
        gst_percent DOUBLE PRECISION,
        bike_prices TEXT,
        updated_at TEXT NOT NULL
      )
    `);
    await this._query(`ALTER TABLE package_price_overrides ADD COLUMN IF NOT EXISTS old_price INTEGER`);
    await this._query(`ALTER TABLE package_price_overrides ADD COLUMN IF NOT EXISTS markup_percent DOUBLE PRECISION`);
    await this._query(`ALTER TABLE package_price_overrides ADD COLUMN IF NOT EXISTS gst_percent DOUBLE PRECISION`);
    await this._query(`ALTER TABLE package_price_overrides ADD COLUMN IF NOT EXISTS bike_prices TEXT`);
    await this._query(`ALTER TABLE package_price_overrides ALTER COLUMN base_price DROP NOT NULL`);

    await this._query(`
      CREATE TABLE IF NOT EXISTS destination_markup_overrides (
        destination_name TEXT PRIMARY KEY,
        markup_percent DOUBLE PRECISION NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);

    await this._query(`
      CREATE TABLE IF NOT EXISTS pricing_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);

    await this._query(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
    // getUserByEmail/emailExists use LOWER(email); this expression index avoids a table scan.
    await this._query(`CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email))`);
    await this._query(`CREATE INDEX IF NOT EXISTS idx_users_mobile_number ON users(mobile_number)`);
    await this._query(`CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id)`);
    await this._query(`CREATE INDEX IF NOT EXISTS idx_testimonials_user_id ON testimonials(user_id)`);
    await this._query(`CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code)`);
    await this._query(`
      CREATE TABLE IF NOT EXISTS otp_email_outbox (
        id BIGSERIAL PRIMARY KEY,
        email TEXT NOT NULL,
        encrypted_otp TEXT NOT NULL,
        purpose TEXT NOT NULL DEFAULT 'signup',
        expires_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        attempts INTEGER NOT NULL DEFAULT 0,
        next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        locked_at TIMESTAMPTZ,
        last_error TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        sent_at TIMESTAMPTZ
      )
    `);
    await this._query(`CREATE INDEX IF NOT EXISTS idx_otp_email_outbox_pending ON otp_email_outbox(status, next_attempt_at, created_at)`);

    await this._query(`CREATE INDEX IF NOT EXISTS idx_otp_verifications_email ON otp_verifications(email)`);
    await this._query(`CREATE INDEX IF NOT EXISTS idx_otp_send_history_email_purpose ON otp_send_history(email, purpose)`);
    await this._query(`CREATE INDEX IF NOT EXISTS idx_otp_attempts_email ON otp_attempts(email)`);
    await this._query(`CREATE INDEX IF NOT EXISTS idx_otp_blocks_email ON otp_blocks(email)`);
  }

  async _makeMobileNumberNullable() {
    try {
      await this._query(`ALTER TABLE users ALTER COLUMN mobile_number DROP NOT NULL`);
      console.log('✅ Made mobile_number nullable');
    } catch (error) {
      if (error.message.includes('does not exist') || error.message.includes('already')) {
        console.log('ℹ️  mobile_number is already nullable');
      } else {
        console.warn(`⚠️ Failed to make mobile_number nullable: ${error.message}`);
      }
    }
  }

  async _makeCountryCodeNullable() {
    try {
      await this._query(`ALTER TABLE users ALTER COLUMN country_code DROP NOT NULL`);
      console.log('✅ Made country_code nullable');
    } catch (error) {
      if (error.message.includes('does not exist') || error.message.includes('already')) {
        console.log('ℹ️  country_code is already nullable');
      } else {
        console.warn(`⚠️ Failed to make country_code nullable: ${error.message}`);
      }
    }
  }

  async _syncCountryCodeWithMobileNumber() {
    try {
      const result = await this._query(
        `UPDATE users SET country_code = NULL WHERE mobile_number IS NULL AND country_code IS NOT NULL`
      );
      if (result.rowCount > 0) {
        console.log(`✅ Synced country_code to NULL for ${result.rowCount} users with NULL mobile_number`);
      }
    } catch (error) {
      console.warn(`⚠️ Failed to sync country_code with mobile_number: ${error.message}`);
    }
  }

  async _cleanupGoogleJunkMobileNumbers() {
    try {
      const result = await this._query(
        `UPDATE users SET mobile_number = NULL WHERE mobile_number LIKE 'GOOGLE_%' AND mobile_number IS NOT NULL`
      );
      if (result.rowCount > 0) {
        console.log(`✅ Cleaned up ${result.rowCount} junk Google mobile numbers`);
      }
    } catch (error) {
      console.warn(`⚠️ Failed to cleanup Google junk mobile numbers: ${error.message}`);
    }
  }

  async _ensureUsersColumnOrder() {
    const result = await this._query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users'
      ORDER BY ordinal_position
    `);

    const currentOrder = result.rows.map((row) => row.column_name);
    const desiredOrder = [
      'id',
      'full_name',
      'email',
      'country_code',
      'mobile_number',
      'role',
      'password',
      'signup_date',
      'testimonial_allowed',
      'is_suspended',
      'phone_last_changed_at',
      'gender',
      'date_of_birth',
      'age',
      'nationality',
      'marital_status',
      'anniversary',
      'state',
      'district',
      'passport_number',
      'passport_expiry_date',
      'passport_issuing_country',
      'pan_card_number',
      'aadhaar_card_no',
      'documents'
    ];

    const needsRebuild =
      currentOrder.length !== desiredOrder.length ||
      currentOrder.some((column, index) => column !== desiredOrder[index]);

    if (!needsRebuild) {
      return;
    }

    console.log('🔧 Rebuilding users table to swap country_code and mobile_number columns');

    await this._withClient(async (client) => {
      await client.query('BEGIN');
      try {
        await client.query('ALTER TABLE users RENAME TO users_old');

        await client.query(`
          CREATE TABLE users (
            id SERIAL PRIMARY KEY,
            full_name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            country_code TEXT,
            mobile_number TEXT UNIQUE,
            role TEXT NOT NULL DEFAULT 'user',
            password TEXT NOT NULL,
            signup_date TEXT NOT NULL,
            testimonial_allowed BOOLEAN NOT NULL DEFAULT FALSE,
            is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
            phone_last_changed_at TEXT,
            gender TEXT,
            date_of_birth TEXT,
            age INTEGER,
            nationality TEXT,
            marital_status TEXT,
            anniversary TEXT,
            state TEXT,
            district TEXT,
            passport_number TEXT,
            passport_expiry_date TEXT,
            passport_issuing_country TEXT,
            pan_card_number TEXT,
            aadhaar_card_no TEXT,
            documents TEXT
          )
        `);

        await client.query(`
          INSERT INTO users (
            id, full_name, email, country_code, mobile_number, role, password, signup_date,
            testimonial_allowed, is_suspended, phone_last_changed_at, gender, date_of_birth,
            age, nationality, marital_status, anniversary, state, district, passport_number,
            passport_expiry_date, passport_issuing_country, pan_card_number, aadhaar_card_no, documents
          )
          SELECT
            id, full_name, email, country_code, mobile_number, role, password, signup_date,
            testimonial_allowed, is_suspended, phone_last_changed_at, gender, date_of_birth,
            age, nationality, marital_status, anniversary, state, district, passport_number,
            passport_expiry_date, passport_issuing_country, pan_card_number, aadhaar_card_no, documents
          FROM users_old
          ORDER BY id
        `);

        await client.query(`
          SELECT setval(
            pg_get_serial_sequence('users', 'id'),
            COALESCE((SELECT MAX(id) FROM users), 1),
            EXISTS (SELECT 1 FROM users)
          )
        `);

        await client.query('DROP TABLE users_old CASCADE');

        await client.query(`
          ALTER TABLE bookings
          ADD CONSTRAINT bookings_user_id_fkey
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        `);

        await client.query(`
          ALTER TABLE testimonials
          ADD CONSTRAINT testimonials_user_id_fkey
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        `);

        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    });
  }

  async _migrateFromSQLiteIfNeeded() {
    if (!fs.existsSync(dbPath)) {
      return;
    }

    const counts = await this._query(`
      SELECT
        (SELECT COUNT(*)::int FROM users) AS users_count,
        (SELECT COUNT(*)::int FROM bookings) AS bookings_count,
        (SELECT COUNT(*)::int FROM testimonials) AS testimonials_count
    `);

    const { users_count: usersCount, bookings_count: bookingsCount, testimonials_count: testimonialsCount } = counts.rows[0];

    if (usersCount > 0 || bookingsCount > 0 || testimonialsCount > 0) {
      return;
    }

    const sqlJs = await initSqlJs();
    const data = fs.readFileSync(dbPath);
    const sqliteDb = new sqlJs.Database(new Uint8Array(data));

    const sqliteQuery = (query) => {
      const result = sqliteDb.exec(query);
      if (!result || result.length === 0) {
        return [];
      }
      return result[0].values;
    };

    const users = sqliteQuery(`SELECT id, fullName, email, password, mobileNumber, countryCode, role, signupDate, testimonialAllowed, isSuspended FROM users ORDER BY id`);
    const bookings = sqliteQuery(`SELECT id, userId, tripName, status, bookingDate, tripDate, details FROM bookings ORDER BY id`);
    const testimonials = sqliteQuery(`SELECT id, userId, userName, email, tripName, quote, rating, role, location, highlight, submittedDate, isVisible FROM testimonials ORDER BY id`);

    await this._withClient(async (client) => {
      await client.query('BEGIN');
      try {
        for (const row of users) {
          await client.query(
            `INSERT INTO users (id, full_name, email, password, country_code, mobile_number, role, signup_date, testimonial_allowed, is_suspended)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [
              row[0],
              row[1],
              row[2].toLowerCase(),
              row[3],
              row[4],
              row[5],
              row[6],
              row[7],
              this._toBoolean(row[8]),
              this._toBoolean(row[9]),
            ]
          );
        }

        for (const row of bookings) {
          await client.query(
            `INSERT INTO bookings (id, user_id, trip_name, status, booking_date, trip_date, details)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [row[0], row[1], row[2], row[3], row[4], row[5], row[6]]
          );
        }

        for (const row of testimonials) {
          await client.query(
            `INSERT INTO testimonials (id, user_id, user_name, email, trip_name, quote, rating, role, location, highlight, submitted_date, is_visible)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
            [
              row[0],
              row[1],
              row[2],
              row[3],
              row[4],
              row[5],
              row[6],
              row[7],
              row[8],
              row[9],
              row[10],
              this._toBoolean(row[11]),
            ]
          );
        }

        await client.query(`SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1), false)`);
        await client.query(`SELECT setval(pg_get_serial_sequence('bookings', 'id'), COALESCE((SELECT MAX(id) FROM bookings), 1), false)`);
        await client.query(`SELECT setval(pg_get_serial_sequence('testimonials', 'id'), COALESCE((SELECT MAX(id) FROM testimonials), 1), false)`);

        await client.query('COMMIT');
        console.log(`📦 Migrated SQLite data from ${dbPath} to PostgreSQL`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    });

    sqliteDb.close();
  }

  async createUser(userData) {
    try {
      const {
        fullName,
        email,
        password,
        mobileNumber,
        countryCode,
        role = 'user',
        testimonialAllowed = false,
        isSuspended = false,
      } = userData;

      const emailLower = email.toLowerCase();
      const hashedPassword = await bcrypt.hash(password, 10);

      await this._query(
        `INSERT INTO users (full_name, email, password, country_code, mobile_number, role, signup_date, testimonial_allowed, is_suspended)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [fullName, emailLower, hashedPassword, countryCode, mobileNumber, role, new Date().toISOString(), this._toBoolean(testimonialAllowed), this._toBoolean(isSuspended)]
      );

      return this.getUserByEmail(emailLower);
    } catch (error) {
      throw new Error(`Failed to create user: ${error.message}`);
    }
  }

  async getUserById(id) {
    try {
      const result = await this._query(
        `SELECT id, full_name, email, role, mobile_number, country_code, testimonial_allowed, is_suspended, signup_date, phone_last_changed_at, gender, date_of_birth, age, nationality, marital_status, anniversary, state, district, passport_number, passport_expiry_date, passport_issuing_country, pan_card_number, aadhaar_card_no, documents FROM users WHERE id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this._mapUserRow(result.rows[0]);
    } catch (error) {
      throw new Error(`Failed to get user by id: ${error.message}`);
    }
  }

  // Login only needs authentication and non-sensitive session fields.
  // Avoid transferring document/identity columns (which may contain large JSON) on every login.
  async getUserByEmail(email) {
    try {
      const result = await this._query(
        `SELECT id, full_name, email, password, role, mobile_number, country_code, testimonial_allowed, is_suspended, signup_date, phone_last_changed_at, gender, date_of_birth, age, nationality, marital_status, anniversary, state, district, passport_number, passport_expiry_date, passport_issuing_country, pan_card_number, aadhaar_card_no, documents FROM users WHERE LOWER(email) = $1`,
        [email.toLowerCase()]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return {
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        password: row.password,
        role: row.role,
        mobileNumber: row.mobile_number,
        countryCode: row.country_code,
        testimonialAllowed: row.testimonial_allowed,
        isSuspended: row.is_suspended,
        signupDate: row.signup_date,
        phoneLastChangedAt: row.phone_last_changed_at,
        gender: row.gender,
      dateOfBirth: row.date_of_birth,
      age: row.age,
      nationality: row.nationality,
        maritalStatus: row.marital_status,
        anniversary: row.anniversary,
        state: row.state,
        district: row.district,
        passportNumber: row.passport_number,
        passportExpiryDate: row.passport_expiry_date,
        passportIssuingCountry: row.passport_issuing_country,
        panCardNumber: row.pan_card_number,
        aadhaarCardNo: row.aadhaar_card_no,
        documents: row.documents,
      };
    } catch (error) {
      throw new Error(`Failed to get user by email: ${error.message}`);
    }
  }

  async getAllUsers() {
    try {
      const result = await this._query(
        `SELECT id, full_name, email, role, mobile_number, country_code, testimonial_allowed, is_suspended, signup_date, phone_last_changed_at, gender, date_of_birth, age, nationality, marital_status, anniversary, state, district, passport_number, passport_expiry_date, passport_issuing_country, pan_card_number, aadhaar_card_no, documents FROM users ORDER BY id`
      );

      return result.rows.map((row) => this._mapUserRow(row));
    } catch (error) {
      throw new Error(`Failed to get all users: ${error.message}`);
    }
  }

  async updateUser(id, updates) {
    try {
      const entries = Object.entries(updates);
      if (entries.length === 0) {
        return this.getUserById(id);
      }

      const fields = [];
      const values = [];

      entries.forEach(([key, value], index) => {
        const column = key
          .replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
          .replace(/^id$/, 'id');
        fields.push(`${column} = $${index + 1}`);
        values.push(this._normalizeBooleanUpdate(key, value));
      });

      values.push(id);

      const query = `UPDATE users SET ${fields.join(', ')} WHERE id = $${values.length}`;
      // Never log SQL parameter values: user profile updates may contain sensitive identity data.
      console.debug('📝 Updating user record');

      await this._query(query, values);
      console.log(`✅ User ${id} updated successfully`);
      return this.getUserById(id);
    } catch (error) {
      console.error(`❌ Error updating user ${id}:`, error.message);
      throw new Error(`Failed to update user: ${error.message}`);
    }
  }

  async deleteUser(id) {
    try {
      await this._query(`DELETE FROM users WHERE id = $1`, [id]);
      return true;
    } catch (error) {
      throw new Error(`Failed to delete user: ${error.message}`);
    }
  }

  async createBooking(bookingData) {
    try {
      const { userId, tripName, status = 'pending', bookingDate, tripDate, details } = bookingData;
      const result = await this._query(
        `INSERT INTO bookings (user_id, trip_name, status, booking_date, trip_date, details)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, user_id, trip_name, status, booking_date, trip_date, details`,
        [userId, tripName, status, bookingDate, tripDate, details]
      );

      return this._mapBookingRow(result.rows[0]);
    } catch (error) {
      throw new Error(`Failed to create booking: ${error.message}`);
    }
  }

  async createBookingWithCoupon(bookingData, couponId) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const couponUpdate = await client.query(
        `UPDATE coupons
         SET used_count = used_count + 1
         WHERE id = $1
           AND is_active = TRUE
           AND used_count < max_uses
           AND (expiry_date IS NULL OR expiry_date = '' OR expiry_date::timestamptz >= NOW())
         RETURNING id, code, discount, discount_type, max_uses, used_count, expiry_date, is_active, created_date, applicable_packages`,
        [couponId]
      );

      if (couponUpdate.rows.length === 0) {
        const existingResult = await client.query(
          `SELECT id, is_active, used_count, max_uses, expiry_date FROM coupons WHERE id = $1`,
          [couponId]
        );
        if (existingResult.rows.length === 0) {
          throw new Error('Coupon not found');
        }
        const existing = existingResult.rows[0];
        if (!existing.is_active) {
          throw new Error('Coupon is inactive');
        }
        if (existing.expiry_date && new Date(existing.expiry_date).getTime() < Date.now()) {
          throw new Error('Coupon has expired');
        }
        throw new Error('Coupon usage limit reached');
      }

      const { userId, tripName, status = 'pending', bookingDate, tripDate, details, detailsBuilder } = bookingData;
      const coupon = this._mapCouponRow(couponUpdate.rows[0]);
      const finalDetails = typeof detailsBuilder === 'function' ? detailsBuilder(coupon) : details;
      const bookingResult = await client.query(
        `INSERT INTO bookings (user_id, trip_name, status, booking_date, trip_date, details)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, user_id, trip_name, status, booking_date, trip_date, details`,
        [userId, tripName, status, bookingDate, tripDate, finalDetails]
      );

      await client.query('COMMIT');
      return {
        booking: this._mapBookingRow(bookingResult.rows[0]),
        coupon,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getAllBookings() {
    try {
      const result = await this._query(
        `SELECT id, user_id, trip_name, status, booking_date, trip_date, details FROM bookings ORDER BY booking_date DESC`
      );

      return result.rows.map((row) => this._mapBookingRow(row));
    } catch (error) {
      throw new Error(`Failed to get all bookings: ${error.message}`);
    }
  }

  async getBookingsByUserId(userId) {
    try {
      const result = await this._query(
        `SELECT id, user_id, trip_name, status, booking_date, trip_date, details FROM bookings WHERE user_id = $1 ORDER BY booking_date DESC`,
        [userId]
      );

      return result.rows.map((row) => this._mapBookingRow(row));
    } catch (error) {
      throw new Error(`Failed to get bookings by user id: ${error.message}`);
    }
  }

  async deleteBooking(id) {
    try {
      await this._query(`DELETE FROM bookings WHERE id = $1`, [id]);
      return true;
    } catch (error) {
      throw new Error(`Failed to delete booking: ${error.message}`);
    }
  }

  async createTestimonial(testimonialData) {
    try {
      const { userId, userName, email, tripName, quote, rating, role, location, highlight } = testimonialData;
      const result = await this._query(
        `INSERT INTO testimonials (user_id, user_name, email, trip_name, quote, rating, role, location, highlight, submitted_date, is_visible)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, user_id, user_name, email, trip_name, quote, rating, role, location, highlight, submitted_date, is_visible`,
        [userId, userName, email, tripName, quote, rating, role, location, highlight, new Date().toISOString(), true]
      );

      return this._mapTestimonialRow(result.rows[0]);
    } catch (error) {
      throw new Error(`Failed to create testimonial: ${error.message}`);
    }
  }

  async getAllTestimonials() {
    try {
      const result = await this._query(
        `SELECT id, user_id, user_name, email, trip_name, quote, rating, role, location, highlight, submitted_date, is_visible FROM testimonials WHERE is_visible = TRUE ORDER BY submitted_date DESC`
      );

      return result.rows.map((row) => this._mapTestimonialRow(row));
    } catch (error) {
      throw new Error(`Failed to get all testimonials: ${error.message}`);
    }
  }

  async getTestimonialsByUserId(userId) {
    try {
      const result = await this._query(
        `SELECT id, user_id, user_name, email, trip_name, quote, rating, role, location, highlight, submitted_date, is_visible FROM testimonials WHERE user_id = $1 ORDER BY submitted_date DESC`,
        [userId]
      );

      return result.rows.map((row) => this._mapTestimonialRow(row));
    } catch (error) {
      throw new Error(`Failed to get testimonials by user id: ${error.message}`);
    }
  }

  async deleteTestimonial(id) {
    try {
      await this._query(`DELETE FROM testimonials WHERE id = $1`, [id]);
      return true;
    } catch (error) {
      throw new Error(`Failed to delete testimonial: ${error.message}`);
    }
  }

  async updateTestimonial(id, updates) {
    try {
      const entries = Object.entries(updates);
      if (entries.length === 0) {
        return this.getTestimonialById(id);
      }

      const fields = [];
      const values = [];

      entries.forEach(([key, value], index) => {
        const column = key
          .replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
          .replace(/^id$/, 'id');
        fields.push(`${column} = $${index + 1}`);
        values.push(this._normalizeBooleanUpdate(key, value));
      });

      values.push(id);

      await this._query(`UPDATE testimonials SET ${fields.join(', ')} WHERE id = $${values.length}`, values);
      return this.getTestimonialById(id);
    } catch (error) {
      throw new Error(`Failed to update testimonial: ${error.message}`);
    }
  }

  async getTestimonialById(id) {
    try {
      const result = await this._query(
        `SELECT id, user_id, user_name, email, trip_name, quote, rating, role, location, highlight, submitted_date, is_visible FROM testimonials WHERE id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this._mapTestimonialRow(result.rows[0]);
    } catch (error) {
      throw new Error(`Failed to get testimonial by id: ${error.message}`);
    }
  }

  async toggleTestimonialVisibility(id) {
    try {
      const result = await this._query(`SELECT is_visible FROM testimonials WHERE id = $1`, [id]);

      if (result.rows.length === 0) {
        throw new Error('Testimonial not found');
      }

      const newValue = !result.rows[0].is_visible;
      await this._query(`UPDATE testimonials SET is_visible = $1 WHERE id = $2`, [newValue, id]);
      return newValue;
    } catch (error) {
      throw new Error(`Failed to toggle testimonial visibility: ${error.message}`);
    }
  }

  async emailExists(email) {
    try {
      const result = await this._query(`SELECT id FROM users WHERE LOWER(email) = $1`, [email.toLowerCase()]);
      return result.rows.length > 0;
    } catch (error) {
      throw new Error(`Failed to check email: ${error.message}`);
    }
  }

  async mobileNumberExists(mobileNumber) {
    try {
      if (!mobileNumber) {
        return false;
      }
      const result = await this._query(`SELECT id FROM users WHERE mobile_number = $1`, [mobileNumber]);
      return result.rows.length > 0;
    } catch (error) {
      throw new Error(`Failed to check mobile number: ${error.message}`);
    }
  }

  // ============ OTP Verifications Operations ============

  async storeOTP(email, otp, expiresAt, purpose = 'signup') {
    try {
      const emailLower = email.toLowerCase();
      // Delete existing OTP for this email if any
      await this._query(`DELETE FROM otp_verifications WHERE email = $1`, [emailLower]);

      // Insert new OTP
      await this._query(
        `INSERT INTO otp_verifications (email, otp, expires_at, created_at, purpose)
         VALUES ($1, $2, $3, $4, $5)`,
        [emailLower, otp, expiresAt, new Date().toISOString(), purpose]
      );

      // Record in send history
      await this._query(
        `INSERT INTO otp_send_history (email, purpose, sent_at)
         VALUES ($1, $2, $3)`,
        [emailLower, purpose, new Date().toISOString()]
      );

      return { email: emailLower, otp, expiresAt };
    } catch (error) {
      throw new Error(`Failed to store OTP: ${error.message}`);
    }
  }

  async enqueueOTPEmail(email, encryptedOtp, expiresAt, purpose = 'signup') {
    await this._query(
      `INSERT INTO otp_email_outbox (email, encrypted_otp, expires_at, purpose)
       VALUES ($1, $2, $3, $4)`,
      [email.toLowerCase(), encryptedOtp, expiresAt, purpose]
    );
    return true;
  }

  async claimOTPEmailJobs(limit = 10) {
    const result = await this._query(
      `WITH candidates AS (
         SELECT id FROM otp_email_outbox
         WHERE (status = 'pending' AND next_attempt_at <= NOW())
            OR (status = 'processing' AND locked_at < NOW() - INTERVAL '2 minutes')
         ORDER BY created_at
         FOR UPDATE SKIP LOCKED
         LIMIT $1
       )
       UPDATE otp_email_outbox AS jobs
       SET status = 'processing', locked_at = NOW()
       FROM candidates
       WHERE jobs.id = candidates.id
       RETURNING jobs.id, jobs.email, jobs.encrypted_otp, jobs.expires_at, jobs.purpose, jobs.attempts`,
      [limit]
    );
    return result.rows;
  }

  async markOTPEmailJobSent(id) {
    await this._query(
      `UPDATE otp_email_outbox
       SET status = 'sent', sent_at = NOW(), locked_at = NULL, last_error = NULL
       WHERE id = $1`,
      [id]
    );
  }

  async markOTPEmailJobFailed(id, errorMessage, nextAttemptAt, maxAttempts = 3) {
    await this._query(
      `UPDATE otp_email_outbox
       SET attempts = attempts + 1,
           status = CASE WHEN attempts + 1 >= $4 THEN 'failed' ELSE 'pending' END,
           next_attempt_at = $3,
           locked_at = NULL,
           last_error = LEFT($2, 1000)
       WHERE id = $1`,
      [id, String(errorMessage || 'Email delivery failed'), nextAttemptAt, maxAttempts]
    );
  }

  async getOTP(email) {
    try {
      const emailLower = email.toLowerCase();
      const result = await this._query(
        `SELECT id, email, otp, expires_at, purpose, created_at FROM otp_verifications WHERE email = $1`,
        [emailLower]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return {
        id: row.id,
        email: row.email,
        otp: row.otp,
        expiresAt: row.expires_at,
        purpose: row.purpose || 'signup',
        createdAt: row.created_at,
      };
    } catch (error) {
      throw new Error(`Failed to get OTP: ${error.message}`);
    }
  }

  async deleteOTP(email) {
    try {
      const emailLower = email.toLowerCase();
      await this._query(`DELETE FROM otp_verifications WHERE email = $1`, [emailLower]);
      return true;
    } catch (error) {
      throw new Error(`Failed to delete OTP: ${error.message}`);
    }
  }

  async storePasswordResetToken(email, tokenHash, expiresAt) {
    const emailLower = email.toLowerCase();
    await this._query('DELETE FROM password_reset_tokens WHERE email = $1', [emailLower]);
    await this._query(
      'INSERT INTO password_reset_tokens (email, token_hash, expires_at, created_at) VALUES ($1, $2, $3, $4)',
      [emailLower, tokenHash, expiresAt, new Date().toISOString()]
    );
  }

  async consumePasswordResetToken(tokenHash) {
    const result = await this._query(
      'DELETE FROM password_reset_tokens WHERE token_hash = $1 AND expires_at > $2 RETURNING email',
      [tokenHash, new Date().toISOString()]
    );
    return result.rows[0]?.email || null;
  }

  async deleteExpiredOTPs() {
    try {
      const now = new Date().toISOString();
      const result = await this._query(
        `DELETE FROM otp_verifications WHERE expires_at < $1`,
        [now]
      );
      return result.rowCount || 0;
    } catch (error) {
      throw new Error(`Failed to delete expired OTPs: ${error.message}`);
    }
  }

  // ============ OTP Tracking Operations ============

  async recordOTPAttempt(email, otpId, purpose, isCorrect = false) {
    try {
      const emailLower = email.toLowerCase();
      await this._query(
        `INSERT INTO otp_attempts (email, otp_id, purpose, attempted_at, is_correct)
         VALUES ($1, $2, $3, $4, $5)`,
        [emailLower, otpId, purpose, new Date().toISOString(), isCorrect]
      );
      return true;
    } catch (error) {
      throw new Error(`Failed to record OTP attempt: ${error.message}`);
    }
  }

  async getRecentOTPAttempts(email, otpId, limit = 10) {
    try {
      const emailLower = email.toLowerCase();
      const result = await this._query(
        `SELECT id, email, otp_id, purpose, attempted_at, is_correct FROM otp_attempts
         WHERE email = $1 AND otp_id = $2 ORDER BY attempted_at DESC LIMIT $3`,
        [emailLower, otpId, limit]
      );

      return result.rows.map(row => ({
        id: row.id,
        email: row.email,
        otpId: row.otp_id,
        purpose: row.purpose,
        attemptedAt: row.attempted_at,
        isCorrect: row.is_correct
      }));
    } catch (error) {
      throw new Error(`Failed to get OTP attempts: ${error.message}`);
    }
  }

  async getOTPSendHistory(email, purpose, hours = 24) {
    try {
      const emailLower = email.toLowerCase();
      const cutoffTime = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
      const result = await this._query(
        `SELECT id, email, purpose, sent_at FROM otp_send_history
         WHERE email = $1 AND purpose = $2 AND sent_at > $3 ORDER BY sent_at DESC`,
        [emailLower, purpose, cutoffTime]
      );

      return result.rows.map(row => ({
        id: row.id,
        email: row.email,
        purpose: row.purpose,
        sentAt: row.sent_at
      }));
    } catch (error) {
      throw new Error(`Failed to get OTP send history: ${error.message}`);
    }
  }

  async clearOTPSendHistory(email, purpose) {
    try {
      const emailLower = email.toLowerCase();
      console.log(`🗑️  Clearing OTP send history for ${emailLower} (${purpose})`);

      const result = await this._query(
        `DELETE FROM otp_send_history WHERE email = $1 AND purpose = $2`,
        [emailLower, purpose]
      );

      console.log(`✅ Cleared ${result.rowCount} OTP send history records for ${emailLower} (${purpose})`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to clear OTP send history: ${error.message}`);
      throw new Error(`Failed to clear OTP send history: ${error.message}`);
    }
  }

  async addOTPBlock(email, blockReason, blockDurationMinutes = 15) {
    try {
      const emailLower = email.toLowerCase();
      const blockedAt = new Date().toISOString();
      const unblockAt = new Date(Date.now() + blockDurationMinutes * 60 * 1000).toISOString();

      await this._query(
        `INSERT INTO otp_blocks (email, block_reason, blocked_at, unblock_at, is_active)
         VALUES ($1, $2, $3, $4, $5)`,
        [emailLower, blockReason, blockedAt, unblockAt, true]
      );
      return true;
    } catch (error) {
      throw new Error(`Failed to add OTP block: ${error.message}`);
    }
  }

  async getActiveOTPBlock(email) {
    try {
      const emailLower = email.toLowerCase();
      const now = new Date().toISOString();
      const result = await this._query(
        `SELECT id, email, block_reason, blocked_at, unblock_at FROM otp_blocks
         WHERE email = $1 AND is_active = true AND unblock_at > $2 ORDER BY unblock_at DESC LIMIT 1`,
        [emailLower, now]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return {
        id: row.id,
        email: row.email,
        blockReason: row.block_reason,
        blockedAt: row.blocked_at,
        unblockAt: row.unblock_at
      };
    } catch (error) {
      throw new Error(`Failed to get active OTP block: ${error.message}`);
    }
  }

  async removeOTPBlock(email) {
    try {
      const emailLower = email.toLowerCase();
      await this._query(
        `UPDATE otp_blocks SET is_active = false WHERE email = $1 AND is_active = true`,
        [emailLower]
      );
      return true;
    } catch (error) {
      throw new Error(`Failed to remove OTP block: ${error.message}`);
    }
  }

  async getFailedAttemptBlocksInDay(email) {
    try {
      const emailLower = email.toLowerCase();
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const result = await this._query(
        `SELECT COUNT(*) as count FROM otp_blocks
         WHERE email = $1 AND block_reason LIKE $2 AND blocked_at > $3`,
        [emailLower, '%wrong%', oneDayAgo]
      );

      return parseInt(result.rows[0].count, 10) || 0;
    } catch (error) {
      throw new Error(`Failed to get failed attempt blocks: ${error.message}`);
    }
  }

  // ============ Coupons Operations ============

  _mapCouponRow(row) {
    return {
      id: row.id,
      code: row.code,
      discount: row.discount,
      discountType: row.discount_type,
      maxUses: row.max_uses,
      usedCount: row.used_count,
      expiryDate: row.expiry_date,
      isActive: row.is_active,
      createdDate: row.created_date,
      applicablePackages: (() => {
        try {
          const parsed = JSON.parse(row.applicable_packages);
          return parsed;
        } catch {
          return row.applicable_packages;
        }
      })(),
    };
  }

  async createCoupon(couponData) {
    try {
      const { code, discount, discountType, maxUses, expiryDate, applicablePackages } = couponData;
      const result = await this._query(
        `INSERT INTO coupons (code, discount, discount_type, max_uses, used_count, expiry_date, is_active, created_date, applicable_packages)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, code, discount, discount_type, max_uses, used_count, expiry_date, is_active, created_date, applicable_packages`,
        [code.toUpperCase(), discount, discountType, maxUses, 0, expiryDate, true, new Date().toISOString(), applicablePackages]
      );

      return this._mapCouponRow(result.rows[0]);
    } catch (error) {
      throw new Error(`Failed to create coupon: ${error.message}`);
    }
  }

  async getAllCoupons() {
    try {
      const result = await this._query(
        `SELECT id, code, discount, discount_type, max_uses, used_count, expiry_date, is_active, created_date, applicable_packages FROM coupons ORDER BY created_date DESC`
      );

      return result.rows.map((row) => this._mapCouponRow(row));
    } catch (error) {
      throw new Error(`Failed to get all coupons: ${error.message}`);
    }
  }

  async getCouponByCode(code) {
    try {
      const result = await this._query(
        `SELECT id, code, discount, discount_type, max_uses, used_count, expiry_date, is_active, created_date, applicable_packages FROM coupons WHERE UPPER(code) = $1`,
        [code.toUpperCase()]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this._mapCouponRow(result.rows[0]);
    } catch (error) {
      throw new Error(`Failed to get coupon by code: ${error.message}`);
    }
  }

  async updateCoupon(id, updates) {
    try {
      const entries = Object.entries(updates);
      if (entries.length === 0) {
        return this.getCouponById(id);
      }

      const fields = [];
      const values = [];

      entries.forEach(([key, value], index) => {
        const column = key
          .replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
          .replace(/^id$/, 'id');
        fields.push(`${column} = $${index + 1}`);
        values.push(value);
      });

      values.push(id);

      await this._query(`UPDATE coupons SET ${fields.join(', ')} WHERE id = $${values.length}`, values);
      return this.getCouponById(id);
    } catch (error) {
      throw new Error(`Failed to update coupon: ${error.message}`);
    }
  }

  async deleteCoupon(id) {
    try {
      await this._query(`DELETE FROM coupons WHERE id = $1`, [id]);
      return true;
    } catch (error) {
      throw new Error(`Failed to delete coupon: ${error.message}`);
    }
  }

  async getCouponById(id) {
    try {
      const result = await this._query(
        `SELECT id, code, discount, discount_type, max_uses, used_count, expiry_date, is_active, created_date, applicable_packages FROM coupons WHERE id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this._mapCouponRow(result.rows[0]);
    } catch (error) {
      throw new Error(`Failed to get coupon by id: ${error.message}`);
    }
  }

  async incrementCouponUsageAtomic(id) {
    const result = await this._query(
      `UPDATE coupons
       SET used_count = used_count + 1
       WHERE id = $1
         AND is_active = TRUE
         AND used_count < max_uses
         AND (expiry_date IS NULL OR expiry_date = '' OR expiry_date::timestamptz >= NOW())
       RETURNING id, code, discount, discount_type, max_uses, used_count, expiry_date, is_active, created_date, applicable_packages`,
      [id]
    );
    if (result.rows.length === 0) {
      return null;
    }
    return this._mapCouponRow(result.rows[0]);
  }

  async getPackagePriceOverrides() {
    const result = await this._query(
      `SELECT slug, base_price, old_price, markup_percent, gst_percent, bike_prices, updated_at FROM package_price_overrides`
    );
    return result.rows.map((row) => ({
      slug: row.slug,
      basePrice: row.base_price !== null && row.base_price !== undefined ? Number(row.base_price) : null,
      oldPrice: row.old_price !== null && row.old_price !== undefined ? Number(row.old_price) : null,
      markupPercent: row.markup_percent !== null && row.markup_percent !== undefined ? Number(row.markup_percent) : null,
      gstPercent: row.gst_percent !== null && row.gst_percent !== undefined ? Number(row.gst_percent) : null,
      bikePrices: (() => {
        if (!row.bike_prices) return null;
        try {
          return JSON.parse(row.bike_prices);
        } catch {
          return null;
        }
      })(),
      updatedAt: row.updated_at,
    }));
  }

  async upsertPackagePriceOverride(slug, basePrice) {
    return this.upsertPackageOverride(slug, { basePrice });
  }

  async upsertPackageOverride(slug, { basePrice, oldPrice, markupPercent, gstPercent, bikePrices }) {
    const updatedAt = new Date().toISOString();
    const existingResult = await this._query(
      `SELECT base_price, old_price, markup_percent, gst_percent, bike_prices FROM package_price_overrides WHERE slug = $1`,
      [slug]
    );
    const existing = existingResult.rows[0] || {
      base_price: null,
      old_price: null,
      markup_percent: null,
      gst_percent: null,
      bike_prices: null,
    };

    const nextBase = basePrice !== undefined ? (basePrice === null ? null : Math.round(Number(basePrice))) : existing.base_price;
    const nextOld = oldPrice !== undefined ? (oldPrice === null ? null : Math.round(Number(oldPrice))) : existing.old_price;
    const nextMarkup = markupPercent !== undefined ? (markupPercent === null ? null : Number(markupPercent)) : existing.markup_percent;
    const nextGst = gstPercent !== undefined ? (gstPercent === null ? null : Number(gstPercent)) : existing.gst_percent;
    const nextBikes = bikePrices !== undefined
      ? (bikePrices === null || Object.keys(bikePrices).length === 0 ? null : JSON.stringify(bikePrices))
      : existing.bike_prices;

    if (nextBase === null && nextOld === null && nextMarkup === null && nextGst === null && nextBikes === null) {
      await this._query(`DELETE FROM package_price_overrides WHERE slug = $1`, [slug]);
      return null;
    }

    await this._query(
      `INSERT INTO package_price_overrides (slug, base_price, old_price, markup_percent, gst_percent, bike_prices, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (slug) DO UPDATE
       SET base_price = EXCLUDED.base_price,
           old_price = EXCLUDED.old_price,
           markup_percent = EXCLUDED.markup_percent,
           gst_percent = EXCLUDED.gst_percent,
           bike_prices = EXCLUDED.bike_prices,
           updated_at = EXCLUDED.updated_at`,
      [slug, nextBase, nextOld, nextMarkup, nextGst, nextBikes, updatedAt]
    );
    return {
      slug,
      basePrice: nextBase,
      oldPrice: nextOld,
      markupPercent: nextMarkup,
      gstPercent: nextGst,
      bikePrices: nextBikes ? JSON.parse(nextBikes) : null,
      updatedAt,
    };
  }

  async getDestinationMarkupOverrides() {
    const result = await this._query(
      `SELECT destination_name, markup_percent, updated_at FROM destination_markup_overrides`
    );
    return result.rows.map((row) => ({
      destinationName: row.destination_name,
      markupPercent: Number(row.markup_percent),
      updatedAt: row.updated_at,
    }));
  }

  async upsertDestinationMarkupOverride(destinationName, markupPercent) {
    const updatedAt = new Date().toISOString();
    await this._query(
      `INSERT INTO destination_markup_overrides (destination_name, markup_percent, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (destination_name) DO UPDATE
       SET markup_percent = EXCLUDED.markup_percent, updated_at = EXCLUDED.updated_at`,
      [destinationName, Number(markupPercent), updatedAt]
    );
    return { destinationName, markupPercent: Number(markupPercent), updatedAt };
  }

  async deleteDestinationMarkupOverride(destinationName) {
    await this._query(`DELETE FROM destination_markup_overrides WHERE destination_name = $1`, [destinationName]);
    return true;
  }

  async deletePackagePriceOverride(slug) {
    await this._query(`DELETE FROM package_price_overrides WHERE slug = $1`, [slug]);
    return true;
  }

  async getPricingSettings() {
    const result = await this._query(`SELECT key, value, updated_at FROM pricing_settings`);
    const settings = {};
    for (const row of result.rows) {
      settings[row.key] = row.value;
    }
    return settings;
  }

  async upsertPricingSetting(key, value) {
    const updatedAt = new Date().toISOString();
    await this._query(
      `INSERT INTO pricing_settings (key, value, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
      [key, String(value), updatedAt]
    );
    return { key, value: String(value), updatedAt };
  }
}
