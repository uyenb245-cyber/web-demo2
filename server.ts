import express, { Request, Response, NextFunction } from "express";
import path from "path";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { Database, User, Book, Category, BorrowRequest, Favorite, Notification, Announcement } from "./server/database";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || "smart-library-secret-2026-key";

app.use(express.json());

// Real-Time Notification (SSE Queue)
const sseClients: Response[] = [];

const broadcastUpdate = (type: "CATALOG_UPDATE" | "BORROW_UPDATE") => {
  const payload = JSON.stringify({ type, timestamp: Date.now() });
  // Send data to all active SSE subscribers
  sseClients.forEach((client) => {
    try {
      client.write(`data: ${payload}\n\n`);
    } catch (e) {
      // ignore
    }
  });
};

// SSE Subscriber Endpoint
app.get("/api/updates/subscribe", (req: Request, res: Response) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
  });
  res.write("\n");

  sseClients.push(res);

  // Send connected event
  res.write(`data: ${JSON.stringify({ type: "CONNECTED" })}\n\n`);

  const interval = setInterval(() => {
    try {
      res.write(`data: ${JSON.stringify({ type: "HEARTBEAT" })}\n\n`);
    } catch (e) {
      clearInterval(interval);
    }
  }, 20000);

  req.on("close", () => {
    clearInterval(interval);
    const idx = sseClients.indexOf(res);
    if (idx !== -1) {
      sseClients.splice(idx, 1);
    }
  });
});

// Initialize active databases inside the system boot sequence


// Helper to generate a unique ID
const generateId = (prefix: string): string => {
  return `${prefix}-${Math.random().toString(36).substr(2, 9)}`;
};

// Authentication Middleware
interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: "admin" | "librarian" | "user";
  };
}

const authenticateJWT = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.split(" ")[1];
    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err) {
        return res.status(403).json({ error: "Access token is invalid or expired" });
      }
      req.user = decoded as AuthenticatedRequest["user"];
      next();
    });
  } else {
    res.status(401).json({ error: "Authorization header is missing" });
  }
};

// Role-Based Access Control Middleware
const requireRole = (roles: Array<"admin" | "librarian" | "user">) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Access denied. Insufficient privileges" });
    }
    next();
  };
};

// ==========================================
// 1. AUTHENTICATION ENDPOINTS
// ==========================================

// Register
app.post("/api/auth/register", (req: Request, res: Response) => {
  try {
    const { full_name, email, password } = req.body;
    if (!full_name || !email || !password) {
      return res.status(400).json({ error: "Missing required registration details" });
    }

    const db = Database.read();
    const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      return res.status(400).json({ error: "Email already registered in the system" });
    }

    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password, salt);

    const newUser: User = {
      id: generateId("usr"),
      full_name,
      email,
      password: hashedPassword,
      role: "user", // Default registered as Student/User
      created_at: new Date().toISOString(),
    };

    db.users.push(newUser);
    Database.write(db);

    // Sign Token
    const token = jwt.sign({ id: newUser.id, email: newUser.email, role: newUser.role }, JWT_SECRET, {
      expiresIn: "24h",
    });

    const userProfile = { id: newUser.id, full_name: newUser.full_name, email: newUser.email, role: newUser.role, created_at: newUser.created_at };
    res.status(201).json({ message: "Registration successful", token, user: userProfile });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Internal server error" });
  }
});

// Login
app.post("/api/auth/login", (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const db = Database.read();
    const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    
    if (!user || !user.password || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (user.status === "locked") {
      return res.status(403).json({ error: "Your account is currently locked or suspended. Please contact Sarah Librarian." });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, {
      expiresIn: "24h",
    });

    const userProfile = { id: user.id, full_name: user.full_name, email: user.email, role: user.role, created_at: user.created_at };
    res.status(200).json({ message: "Login successful", token, user: userProfile });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Internal server error" });
  }
});

// Profile / Me
app.get("/api/auth/me", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    const user = db.users.find((u) => u.id === req.user?.id);
    if (!user) {
      return res.status(404).json({ error: "User profile not found" });
    }
    const { password, ...safeUser } = user;
    res.status(200).json({ user: safeUser });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Change Password
app.put("/api/auth/change-password", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password) {
      return res.status(400).json({ error: "Current and new passwords are required" });
    }

    const db = Database.read();
    const idx = db.users.findIndex((u) => u.id === req.user?.id);
    if (idx === -1) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = db.users[idx];
    if (!user.password || !bcrypt.compareSync(current_password, user.password)) {
      return res.status(400).json({ error: "Incorrect current password" });
    }

    const salt = bcrypt.genSaltSync(10);
    db.users[idx].password = bcrypt.hashSync(new_password, salt);
    Database.write(db);

    res.status(200).json({ message: "Password updated successfully" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Edit current user profile
app.put("/api/auth/profile", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { full_name, email } = req.body;
    if (!full_name || !email) {
      return res.status(400).json({ error: "Name and email are required" });
    }

    const db = Database.read();
    const idx = db.users.findIndex((u) => u.id === req.user?.id);
    if (idx === -1) {
      return res.status(404).json({ error: "User not found" });
    }

    // Check email clash
    const existing = db.users.find((u) => u.id !== req.user?.id && u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      return res.status(400).json({ error: "Email is already taken by another user" });
    }

    db.users[idx].full_name = full_name;
    db.users[idx].email = email;
    Database.write(db);

    const updatedUser = { ...db.users[idx] };
    delete updatedUser.password;

    res.status(200).json({ message: "Profile updated successfully", user: updatedUser });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 2. BOOKS ENDPOINTS
// ==========================================

// Get All Books
app.get("/api/books", (req: Request, res: Response) => {
  try {
    const db = Database.read();
    const { search, category_id, availableOnly } = req.query;
    
    let filtered = [...db.books];

    if (search) {
      const q = String(search).toLowerCase();
      filtered = filtered.filter(
        (b) => 
          b.title.toLowerCase().includes(q) || 
          b.author.toLowerCase().includes(q) || 
          b.description.toLowerCase().includes(q) ||
          (b.position_code && b.position_code.toLowerCase().includes(q)) ||
          (b.floor && b.floor.toLowerCase().includes(q)) ||
          (b.row && b.row.toLowerCase().includes(q)) ||
          (b.shelf && b.shelf.toLowerCase().includes(q))
      );
    }

    if (category_id) {
      filtered = filtered.filter((b) => b.category_id === String(category_id));
    }

    if (availableOnly === "true") {
      filtered = filtered.filter((b) => b.quantity > 0);
    }

    res.status(200).json(filtered);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get Book Details
app.get("/api/books/:id", (req: Request, res: Response) => {
  try {
    const db = Database.read();
    const book = db.books.find((b) => b.id === req.params.id);
    if (!book) {
      return res.status(404).json({ error: "Book not found" });
    }
    res.status(200).json(book);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Manage Books: Create (Librarian, Admin Only)
app.post("/api/books", authenticateJWT, requireRole(["librarian", "admin"]), (req: Request, res: Response) => {
  try {
    const { title, author, category_id, quantity, image, description, floor, row, shelf, position_code } = req.body;
    if (!title || !author || !category_id || quantity === undefined) {
      return res.status(400).json({ error: "Missing required fields for book registration" });
    }

    const db = Database.read();
    
    const floor_val = floor || "";
    const row_val = row || "";
    const shelf_val = shelf || "";
    const derived_code = position_code || (floor_val && row_val && shelf_val ? `F${floor_val}-${row_val}-${shelf_val}` : "");

    const newBook: Book = {
      id: generateId("book"),
      title,
      author,
      category_id,
      quantity: Number(quantity),
      image: image || "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&q=80",
      description: description || "",
      created_at: new Date().toISOString(),
      floor: floor_val,
      row: row_val,
      shelf: shelf_val,
      position_code: derived_code,
    };

    db.books.push(newBook);
    Database.write(db);
    broadcastUpdate("CATALOG_UPDATE");

    res.status(201).json({ message: "Book registered successfully", book: newBook });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Manage Books: Edit (Librarian, Admin Only)
app.put("/api/books/:id", authenticateJWT, requireRole(["librarian", "admin"]), (req: Request, res: Response) => {
  try {
    const { title, author, category_id, quantity, image, description, floor, row, shelf, position_code } = req.body;
    const db = Database.read();
    const bookIdx = db.books.findIndex((b) => b.id === req.params.id);

    if (bookIdx === -1) {
      return res.status(404).json({ error: "Book not found" });
    }

    const currentBook = db.books[bookIdx];
    const floor_val = floor !== undefined ? floor : (currentBook.floor || "");
    const row_val = row !== undefined ? row : (currentBook.row || "");
    const shelf_val = shelf !== undefined ? shelf : (currentBook.shelf || "");
    const derived_code = position_code !== undefined ? position_code : (floor_val && row_val && shelf_val ? `F${floor_val}-${row_val}-${shelf_val}` : (currentBook.position_code || ""));

    db.books[bookIdx] = {
      ...currentBook,
      title: title || currentBook.title,
      author: author || currentBook.author,
      category_id: category_id || currentBook.category_id,
      quantity: quantity !== undefined ? Number(quantity) : currentBook.quantity,
      image: image !== undefined ? image : currentBook.image,
      description: description !== undefined ? description : currentBook.description,
      floor: floor_val,
      row: row_val,
      shelf: shelf_val,
      position_code: derived_code,
    };

    Database.write(db);
    broadcastUpdate("CATALOG_UPDATE");
    res.status(200).json({ message: "Book updated successfully", book: db.books[bookIdx] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Manage Books: Delete (Librarian, Admin Only)
app.delete("/api/books/:id", authenticateJWT, requireRole(["librarian", "admin"]), (req: Request, res: Response) => {
  try {
    const db = Database.read();
    const exists = db.books.some((b) => b.id === req.params.id);
    if (!exists) {
      return res.status(404).json({ error: "Book not found" });
    }

    db.books = db.books.filter((b) => b.id !== req.params.id);
    db.borrow_requests = db.borrow_requests.filter((r) => r.book_id !== req.params.id);
    db.favorites = db.favorites.filter((f) => f.book_id !== req.params.id);

    Database.write(db);
    broadcastUpdate("CATALOG_UPDATE");
    res.status(200).json({ message: "Book removed successfully from system grid" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// CSV Book Management: Export CSV Books
app.get("/api/books/export/csv", authenticateJWT, requireRole(["librarian", "admin"]), (req: Request, res: Response) => {
  try {
    const db = Database.read();
    let csv = "title,author,category,quantity\n";
    db.books.forEach((b) => {
      const cat = db.categories.find((c) => c.id === b.category_id)?.category_name || "Uncategorized";
      const escape = (val: string | number) => {
        const s = String(val).replace(/"/g, '""');
        return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s}"` : s;
      };
      csv += `${escape(b.title)},${escape(b.author)},${escape(cat)},${b.quantity}\n`;
    });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=books_dump.csv");
    res.status(200).send(csv);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// CSV Book Management: Import CSV Books
app.post("/api/books/import/csv", authenticateJWT, requireRole(["librarian", "admin"]), (req: Request, res: Response) => {
  try {
    const { csvText } = req.body;
    if (!csvText) {
      return res.status(400).json({ error: "CSV data is missing or empty" });
    }

    const lines = csvText.split(/\r?\n/).filter((l: string) => l.trim() !== "");
    if (lines.length < 2) {
      return res.status(400).json({ error: "Empty or invalid CSV file format" });
    }

    const db = Database.read();
    let importedCount = 0;
    const errors: string[] = [];

    const parseCsvLine = (line: string): string[] => {
      const result = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    // Track existing books to skip duplicates
    const existingBooks = new Set(
      db.books.map((b) => `${b.title.trim().toLowerCase()}||${b.author.trim().toLowerCase()}`)
    );

    for (let i = 1; i < lines.length; i++) {
      const parts = parseCsvLine(lines[i]);
      if (parts.length === 0 || (parts.length === 1 && !parts[0])) {
        // empty row
        continue;
      }

      // Check for duplicated header row (skip silently)
      const firstColumnLower = parts[0]?.toLowerCase().trim();
      const lastColumnLower = parts[parts.length - 1]?.toLowerCase().trim();
      const secondColumnLower = parts[1]?.toLowerCase().trim();
      if (
        firstColumnLower === "title" ||
        lastColumnLower === "quantity" ||
        secondColumnLower === "author"
      ) {
        continue;
      }

      if (parts.length < 4) {
        errors.push(`Line ${i + 1}: Column miscount. Expected 4, got ${parts.length} columns.`);
        continue;
      }

      const [title, author, categoryName, quantityStr] = parts;
      
      // Secondary check for header keywords
      if (title.toLowerCase().trim() === "title" || quantityStr.toLowerCase().trim() === "quantity") {
        continue;
      }

      if (!title.trim() || !author.trim() || !categoryName.trim()) {
        errors.push(`Line ${i + 1}: Empty values in required field(s). "Title", "Author", and "Category" are required.`);
        continue;
      }

      const quantity = parseInt(quantityStr, 10);
      if (isNaN(quantity) || quantity < 0) {
        errors.push(`Line ${i + 1}: Invalid volume "${quantityStr}" for "${title}". Quantity must be 0 or higher.`);
        continue;
      }

      // Skip duplicate checks
      const bookKey = `${title.trim().toLowerCase()}||${author.trim().toLowerCase()}`;
      if (existingBooks.has(bookKey)) {
        errors.push(`Line ${i + 1}: Core record skipped. Book "${title}" by ${author} already exists in the catalog.`);
        continue;
      }

      // Dynamic Auto Shelf classification matching
      let cat = db.categories.find(c => c.category_name.toLowerCase() === categoryName.toLowerCase().trim());
      if (!cat) {
        cat = {
          id: generateId("cat"),
          category_name: categoryName.trim(),
        };
        db.categories.push(cat);
      }

      db.books.push({
        id: generateId("book"),
        title: title.trim(),
        author: author.trim(),
        category_id: cat.id,
        quantity,
        image: "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&q=80",
        description: `Imported via system CSV catalog upload on ${new Date().toLocaleDateString()}`,
        created_at: new Date().toISOString(),
      });
      existingBooks.add(bookKey);
      importedCount++;
    }

    if (importedCount > 0) {
      Database.write(db);
      broadcastUpdate("CATALOG_UPDATE");
    }

    res.status(200).json({
      message: `Successfully imported ${importedCount} books into system catalog index.`,
      importedCount,
      skippedCount: errors.length,
      errors: errors.length > 0 ? errors : null,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 3. CATEGORIES ENDPOINTS
// ==========================================

app.get("/api/categories", (req: Request, res: Response) => {
  try {
    const db = Database.read();
    res.status(200).json(db.categories);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/categories", authenticateJWT, requireRole(["librarian", "admin"]), (req: Request, res: Response) => {
  try {
    const { category_name } = req.body;
    if (!category_name) {
      return res.status(400).json({ error: "Category name is required" });
    }

    const db = Database.read();
    if (db.categories.some((c) => c.category_name.toLowerCase() === category_name.toLowerCase())) {
      return res.status(400).json({ error: "Category already exists" });
    }

    const newCategory: Category = {
      id: generateId("cat"),
      category_name,
    };

    db.categories.push(newCategory);
    Database.write(db);

    res.status(201).json({ message: "Category added successfully", category: newCategory });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/categories/:id", authenticateJWT, requireRole(["librarian", "admin"]), (req: Request, res: Response) => {
  try {
    const { category_name } = req.body;
    if (!category_name) {
      return res.status(400).json({ error: "Category name is required" });
    }

    const db = Database.read();
    const idx = db.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: "Category not found" });
    }

    db.categories[idx].category_name = category_name;
    Database.write(db);

    res.status(200).json({ message: "Category renamed successfully", category: db.categories[idx] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/categories/:id", authenticateJWT, requireRole(["librarian", "admin"]), (req: Request, res: Response) => {
  try {
    const db = Database.read();
    const idx = db.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: "Category not found" });
    }

    // Set referencing books to uncategorized/null or standard category
    db.books = db.books.map((b) => {
      if (b.category_id === req.params.id) {
        return { ...b, category_id: "" };
      }
      return b;
    });

    db.categories.splice(idx, 1);
    Database.write(db);

    res.status(200).json({ message: "Category deleted; referencing books set to uncategorized" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 4. BORROW REQUESTS ENDPOINTS
// ==========================================

function updateOverdueFines(db: any) {
  const todayStr = new Date().toISOString().split("T")[0];
  const todayDate = new Date(todayStr + "T00:00:00");
  const fineSetting = db.system_settings.find((s: any) => s.key === "fine_per_day");
  const finePerDay = fineSetting ? parseFloat(fineSetting.value) : 0.50;

  let changed = false;

  db.borrow_requests.forEach((r: any) => {
    // Populate requested properties for consistent schema alignment
    if (!r.due_date) {
      r.due_date = r.return_date;
      changed = true;
    }
    if (!r.created_at) {
      r.created_at = new Date().toISOString();
      changed = true;
    }

    // Check active checkouts & returned ones for fine bookkeeping
    const dueDate = r.due_date ? new Date(r.due_date + "T00:00:00") : new Date(r.return_date + "T00:00:00");
    let refDate = todayDate;
    
    // If book is returned, we freeze fine calculations to actual return date
    if (r.actual_return_date) {
      refDate = new Date(r.actual_return_date + "T00:00:00");
    }

    const diffTime = refDate.getTime() - dueDate.getTime();
    const overdueDays = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    if (overdueDays > 0) {
      if (r.overdue_days !== overdueDays) {
        r.overdue_days = overdueDays;
        changed = true;
      }

      // If the fine has been waived, keep fine_amount at 0 and do not recalculate.
      if (r.fine_status === "waived") {
        if (r.fine_amount !== 0) {
          r.fine_amount = 0;
          changed = true;
        }
      } else if (r.fine_status !== "paid") {
        const calculatedFine = Number((overdueDays * finePerDay).toFixed(2));
        if (r.fine_amount !== calculatedFine) {
          r.fine_amount = calculatedFine;
          changed = true;
        }

        if ((!r.fine_status || r.fine_status === "none" || r.fine_status === "") && calculatedFine > 0) {
          r.fine_status = "unpaid";
          changed = true;
        }
      }
    } else {
      if (r.overdue_days !== 0) {
        r.overdue_days = 0;
        changed = true;
      }
      if (!r.fine_amount && r.fine_status !== "paid" && r.fine_status !== "waived") {
        r.fine_amount = 0;
        r.fine_status = "none";
        changed = true;
      }
    }

    // Rule 2: Automatic Status Logic
    if (!r.actual_return_date) {
      if (todayDate > dueDate && r.status !== "overdue" && r.status !== "pending" && r.status !== "rejected") {
        r.status = "overdue";
        changed = true;

        // Alert student of overdue
        const book = db.books.find((b: any) => b.id === r.book_id);
        const title = book ? book.title : "Library asset";

        db.notifications.push({
          id: "not-" + Math.random().toString(36).substr(2, 9),
          user_id: r.user_id,
          message: `OVERDUE WARNING: "${title}" is past return date. Fine accumulated: $${(r.fine_amount || 0).toFixed(2)}. Please hand it in.`,
          is_read: false,
          created_at: new Date().toISOString()
        });
      }
    } else {
      if (r.status !== "returned") {
        r.status = "returned";
        changed = true;
      }
    }
  });

  if (changed) {
    Database.write(db);
  }
}

// Get Borrow Log & History
app.get("/api/borrow", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    updateOverdueFines(db);
    let requests = [];

    // Librarians and Admins see everything
    if (req.user?.role === "librarian" || req.user?.role === "admin") {
      requests = db.borrow_requests.map((r) => {
        const u = db.users.find((user) => user.id === r.user_id);
        const b = db.books.find((book) => book.id === r.book_id);
        return {
          ...r,
          user_name: u?.full_name || "Unknown User",
          user_email: u?.email || "Unknown Email",
          book_title: b?.title || "Unknown Book",
          book_author: b?.author || "Unknown Author",
        };
      });
    } else {
      // Students see only their own borrowing
      requests = db.borrow_requests
        .filter((r) => r.user_id === req.user?.id)
        .map((r) => {
          const b = db.books.find((book) => book.id === r.book_id);
          return {
            ...r,
            book_title: b?.title || "Unknown Book",
            book_author: b?.author || "Unknown Author",
            book_image: b?.image || "",
          };
        });
    }

    res.status(200).json(requests);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// User places raw Borrow Request
app.post("/api/borrow", authenticateJWT, requireRole(["user"]), (req: AuthenticatedRequest, res: Response) => {
  try {
    const { book_id, borrow_date, return_date } = req.body;
    if (!book_id || !borrow_date || !return_date) {
      return res.status(400).json({ error: "Book ID, return date and borrow date are required" });
    }

    const db = Database.read();
    const bookIdx = db.books.findIndex((b) => b.id === book_id);
    if (bookIdx === -1) {
      return res.status(404).json({ error: "Requested book does not exist" });
    }

    // Check if duplicate pending or approved request is present for this exact book
    const duplicate = db.borrow_requests.find(
      (r) => r.user_id === req.user?.id && r.book_id === book_id && (r.status === "pending" || r.status === "approved")
    );
    if (duplicate) {
      return res.status(400).json({ error: "You already have an active or pending request for this book" });
    }

    const newRequest: BorrowRequest = {
      id: generateId("req"),
      user_id: req.user!.id,
      book_id,
      borrow_date,
      return_date,
      status: "pending",
    };

    db.borrow_requests.push(newRequest);

    // Dynamic auto alert/notification for student
    db.notifications.push({
      id: generateId("not"),
      user_id: req.user!.id,
      message: `Your borrow request for "${db.books[bookIdx].title}" remains pending approval by the librarians.`,
      is_read: false,
      created_at: new Date().toISOString(),
    });

    Database.write(db);
    broadcastUpdate("CATALOG_UPDATE");
    res.status(201).json({ message: "Borrow request created successfully", borrow_request: newRequest });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Librarian updates Status: Approved, Borrowed, Rejected, Returned, Overdue, Fined
app.put("/api/borrow/:id/status", authenticateJWT, requireRole(["librarian", "admin"]), (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status } = req.body;
    if (!status || !["approved", "borrowed", "rejected", "returning", "returned", "overdue", "fined"].includes(status)) {
      return res.status(400).json({ error: "Invalid status value provided" });
    }

    const db = Database.read();
    const reqIdx = db.borrow_requests.findIndex((r) => r.id === req.params.id);
    if (reqIdx === -1) {
      return res.status(404).json({ error: "Borrow request not found" });
    }

    const request = db.borrow_requests[reqIdx];
    const bookIdx = db.books.findIndex((b) => b.id === request.book_id);
    if (bookIdx === -1) {
      return res.status(404).json({ error: "Matching book for borrowing not found" });
    }

    const prevStatus = request.status;
    let finalStatus = status;

    // Logic transitions
    if ((status === "approved" || status === "borrowed") && prevStatus !== "approved" && prevStatus !== "borrowed") {
      if (db.books[bookIdx].quantity <= 0) {
        return res.status(400).json({ error: "Insufficient inventory! All copies of this book are currently borrowed." });
      }
      db.books[bookIdx].quantity -= 1;
    } else if (status === "returned" && (prevStatus === "approved" || prevStatus === "borrowed" || prevStatus === "returning" || prevStatus === "overdue" || prevStatus === "fined")) {
      // Physically returned book increment (avoid duplicate increases if already marked as fined)
      if (prevStatus !== "fined") {
        db.books[bookIdx].quantity += 1;
      }
      
      const todayStr = new Date().toISOString().split("T")[0];
      db.borrow_requests[reqIdx].actual_return_date = todayStr;

      // Overdue fine routing check
      const fineAmt = request.fine_amount || 0;
      const fStatus = request.fine_status || "none";
      if (fineAmt > 0 && fStatus === "unpaid") {
        finalStatus = "fined";
      } else {
        finalStatus = "returned";
      }
    }

    db.borrow_requests[reqIdx].status = finalStatus;

    // Send high-priority custom in-app notifications
    let notifMessage = "";
    if (finalStatus === "approved" || finalStatus === "borrowed") {
      notifMessage = `Your borrow request for "${db.books[bookIdx].title}" is active! Expected return: ${request.return_date}.`;
    } else if (finalStatus === "rejected") {
      notifMessage = `Your borrow request for "${db.books[bookIdx].title}" was declined by the librarian.`;
    } else if (finalStatus === "returning") {
      notifMessage = `Your return request for "${db.books[bookIdx].title}" is in process. Please hand it in at the desk.`;
    } else if (finalStatus === "fined") {
      notifMessage = `Received physical copy of "${db.books[bookIdx].title}". Outstanding unpaid fine: $${(request.fine_amount || 0).toFixed(2)}. This log is pending payment.`;
    } else if (finalStatus === "returned") {
      notifMessage = `Confirmed return and checkout closure of "${db.books[bookIdx].title}". Thank you!`;
    } else if (finalStatus === "overdue") {
      notifMessage = `ALERT: The return deadline for "${db.books[bookIdx].title}" has passed. Please return it immediately to avoid cumulative fines!`;
    }

    db.notifications.push({
      id: generateId("not"),
      user_id: request.user_id,
      message: notifMessage,
      is_read: false,
      created_at: new Date().toISOString(),
    });

    Database.write(db);
    broadcastUpdate("CATALOG_UPDATE");
    res.status(200).json({ message: `Request status successfully set to ${finalStatus}`, request: db.borrow_requests[reqIdx] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// User places raw return request sequence
app.post("/api/borrow/:id/return", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    const reqIdx = db.borrow_requests.findIndex((r) => r.id === req.params.id);
    if (reqIdx === -1) {
      return res.status(404).json({ error: "Borrow request not found" });
    }

    const request = db.borrow_requests[reqIdx];
    if (request.user_id !== req.user?.id) {
      return res.status(403).json({ error: "Unauthorized. You cannot return books borrow by others." });
    }

    if (request.status !== "approved" && request.status !== "overdue") {
      return res.status(400).json({ error: "Book borrowing can only be returned if approved or overdue." });
    }

    const prev = request.status;
    db.borrow_requests[reqIdx].status = "returning";

    const book = db.books.find((b) => b.id === request.book_id);
    const bookTitle = book ? book.title : "Library asset";

    // Create notifications
    db.notifications.push({
      id: generateId("not"),
      user_id: req.user!.id,
      message: `Return sequence for "${bookTitle}" initiated. Please bring the physical copy to Sarah Librarian at study desk.`,
      is_read: false,
      created_at: new Date().toISOString(),
    });

    // Alert librarians
    db.users.filter(u => u.role === "librarian" || u.role === "admin").forEach(adminUser => {
      db.notifications.push({
        id: generateId("not"),
        user_id: adminUser.id,
        message: `Member checkout alert: ${req.user?.email} submitted return processing for book "${bookTitle}".`,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    });

    Database.write(db);
    broadcastUpdate("CATALOG_UPDATE");
    res.status(200).json({ message: "Return request submitted successfully", request: db.borrow_requests[reqIdx] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// User or librarian renews borrowing (extends due date by 7 days automatically)
app.post("/api/borrow/:id/renew", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    const reqIdx = db.borrow_requests.findIndex((r) => r.id === req.params.id);
    if (reqIdx === -1) {
      return res.status(404).json({ error: "Borrow request not found" });
    }

    const request = db.borrow_requests[reqIdx];
    if (request.user_id !== req.user?.id && req.user?.role !== "librarian" && req.user?.role !== "admin") {
      return res.status(403).json({ error: "Unauthorized." });
    }

    if (request.status !== "approved" && request.status !== "overdue" && request.status !== "borrowed") {
      return res.status(400).json({ error: "Renewal/Extension is only valid on active checkouts." });
    }

    const curDeadDate = new Date(request.return_date || request.due_date);
    // Add 7 days
    curDeadDate.setDate(curDeadDate.getDate() + 7);
    const renewedDateStr = curDeadDate.toISOString().split("T")[0];

    db.borrow_requests[reqIdx].return_date = renewedDateStr;
    db.borrow_requests[reqIdx].due_date = renewedDateStr;
    if (db.borrow_requests[reqIdx].status === "overdue") {
      db.borrow_requests[reqIdx].status = "borrowed"; // reinstate active status upon renewal
    }

    const book = db.books.find((b) => b.id === request.book_id);
    const bookTitle = book ? book.title : "Library asset";

    db.notifications.push({
      id: generateId("not"),
      user_id: request.user_id,
      message: `Your loan duration for "${bookTitle}" has been extended. New expected return date: ${renewedDateStr}.`,
      is_read: false,
      created_at: new Date().toISOString(),
    });

    Database.write(db);
    broadcastUpdate("CATALOG_UPDATE");
    res.status(200).json({ message: "Success. Borrowing tenure extended by 7 days.", request: db.borrow_requests[reqIdx] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Confirm fine payment (Librarian, Admin Only)
app.post("/api/borrow/:id/pay-fine", authenticateJWT, requireRole(["librarian", "admin"]), (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    const reqIdx = db.borrow_requests.findIndex((r) => r.id === req.params.id);
    if (reqIdx === -1) {
      return res.status(404).json({ error: "Borrow request not found" });
    }

    const request = db.borrow_requests[reqIdx];
    db.borrow_requests[reqIdx].fine_status = "paid";

    // If already physically returned (status fined) or in overdue state, transition to returned once paid
    if (request.status === "fined" || request.status === "overdue") {
      db.borrow_requests[reqIdx].status = "returned";
    }

    db.notifications.push({
      id: generateId("not"),
      user_id: request.user_id,
      message: `Fine of $${(request.fine_amount || 0).toFixed(2)} was successfully recorded as PAID. Thank you!`,
      is_read: false,
      created_at: new Date().toISOString(),
    });

    Database.write(db);
    broadcastUpdate("CATALOG_UPDATE");
    res.status(200).json({ message: "Fine marked as paid successfully.", request: db.borrow_requests[reqIdx] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Waive fine completely (Librarian, Admin Only)
app.post("/api/borrow/:id/waive-fine", authenticateJWT, requireRole(["librarian", "admin"]), (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    const reqIdx = db.borrow_requests.findIndex((r) => r.id === req.params.id);
    if (reqIdx === -1) {
      return res.status(404).json({ error: "Borrow request not found" });
    }

    const request = db.borrow_requests[reqIdx];
    db.borrow_requests[reqIdx].fine_amount = 0;
    db.borrow_requests[reqIdx].fine_status = "waived";

    if (request.status === "fined" || request.status === "overdue") {
      db.borrow_requests[reqIdx].status = "returned";
    }

    db.notifications.push({
      id: generateId("not"),
      user_id: request.user_id,
      message: `Your outstanding library fine has been waived/cleared by the librarian.`,
      is_read: false,
      created_at: new Date().toISOString(),
    });

    Database.write(db);
    broadcastUpdate("CATALOG_UPDATE");
    res.status(200).json({ message: "Fine waived successfully.", request: db.borrow_requests[reqIdx] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 5. FAVORITES ENDPOINTS
// ==========================================

app.get("/api/favorites", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    const favs = db.favorites
      .filter((f) => f.user_id === req.user?.id)
      .map((f) => {
        const b = db.books.find((book) => book.id === f.book_id);
        const category = db.categories.find((c) => c.id === b?.category_id);
        return {
          id: f.id,
          book_id: f.book_id,
          title: b?.title || "Unknown Book",
          author: b?.author || "Unknown Author",
          image: b?.image || "",
          category_name: category?.category_name || "General",
        };
      });
    res.status(200).json(favs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/favorites", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { book_id } = req.body;
    if (!book_id) {
      return res.status(400).json({ error: "Book ID is required" });
    }

    const db = Database.read();
    const alreadyFav = db.favorites.find((f) => f.user_id === req.user?.id && f.book_id === book_id);
    if (alreadyFav) {
      return res.status(200).json({ message: "Already added to your favorites list", favorite: alreadyFav });
    }

    const newFav: Favorite = {
      id: generateId("fav"),
      user_id: req.user!.id,
      book_id,
    };

    db.favorites.push(newFav);
    Database.write(db);

    res.status(201).json({ message: "Added to favorites", favorite: newFav });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/favorites/:id", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    const idx = db.favorites.findIndex((f) => f.id === req.params.id && f.user_id === req.user?.id);
    if (idx === -1) {
      return res.status(404).json({ error: "Favorite item not found" });
    }

    db.favorites.splice(idx, 1);
    Database.write(db);
    res.status(200).json({ message: "Book removed from favorites list successfully" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 6. NOTIFICATIONS ENDPOINTS
// ==========================================

app.get("/api/notifications", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    const list = db.notifications
      .filter((n) => n.user_id === req.user?.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    res.status(200).json(list);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/notifications/:id/read", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    const idx = db.notifications.findIndex((n) => n.id === req.params.id && n.user_id === req.user?.id);
    if (idx !== -1) {
      db.notifications[idx].is_read = true;
      Database.write(db);
    }
    res.status(200).json({ message: "Notification marked read" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/notifications", authenticateJWT, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = Database.read();
    db.notifications = db.notifications.filter((n) => n.user_id !== req.user?.id);
    Database.write(db);
    res.status(200).json({ message: "Notifications cleared" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 7. USER & MEMBER MANAGEMENT (Admin and Librarian Access)
// ==========================================

// Get All Users / Members
app.get("/api/users", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const db = Database.read();
    const safeUsers = db.users.map((u) => {
      const { password, ...safe } = u;
      return safe;
    });
    res.status(200).json(safeUsers);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create Member Account manually
app.post("/api/users", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const { full_name, email, password, role } = req.body;
    if (!full_name || !email || !password) {
      return res.status(400).json({ error: "Name, email and password are required to register a member manually" });
    }

    const db = Database.read();
    const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      return res.status(400).json({ error: "Email is already registered in the system" });
    }

    // Security boundary: only admins can create admin/librarians
    const currentActorRole = (req as any).user?.role;
    let targetRole: "admin" | "librarian" | "user" = "user";
    if (role === "admin" || role === "librarian") {
      if (currentActorRole !== "admin") {
        return res.status(403).json({ error: "Permission denied. Only Admins can register Librarians or System Admins." });
      }
      targetRole = role;
    }

    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password, salt);

    const newUser: User = {
      id: generateId("usr"),
      full_name,
      email: email.toLowerCase(),
      password: hashedPassword,
      role: targetRole,
      created_at: new Date().toISOString(),
      status: "active"
    };

    db.users.push(newUser);
    Database.write(db);

    const { password: _, ...safeUser } = newUser;
    res.status(201).json({ message: "Member account provisioned successfully", user: safeUser });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Edit Member Account details
app.put("/api/users/:id", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const { full_name, email, role } = req.body;
    const db = Database.read();
    const idx = db.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      return res.status(444).json({ error: "User account not indexed" });
    }

    // Lock roles changes for non-admins
    const currentActor = (req as any).user;
    if (role && role !== db.users[idx].role) {
      if (currentActor.role !== "admin") {
        return res.status(403).json({ error: "Only System Administrators can re-assign credentials or roles." });
      }
      // Cannot self-demote
      if (db.users[idx].id === currentActor.id) {
        return res.status(400).json({ error: "Account suicide guard: Cannot modify your own administrative authorization level" });
      }
      db.users[idx].role = role;
    }

    if (full_name) db.users[idx].full_name = full_name;
    if (email) {
      const emailNormalized = email.toLowerCase();
      const duplicate = db.users.find(u => u.id !== req.params.id && u.email.toLowerCase() === emailNormalized);
      if (duplicate) {
        return res.status(400).json({ error: "Email already exists in database" });
      }
      db.users[idx].email = emailNormalized;
    }

    Database.write(db);
    const { password, ...safeUser } = db.users[idx];
    res.status(200).json({ message: "Representative file edited successfully", user: safeUser });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Update Member Status Lock / Unlock
app.put("/api/users/:id/status", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const { status } = req.body;
    if (!status || !["active", "locked"].includes(status)) {
      return res.status(400).json({ error: "Valid status ('active' | 'locked') required" });
    }

    const db = Database.read();
    const idx = db.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: "Member profile not found" });
    }

    // Do not allow self-locking
    const currentActor = (req as any).user;
    if (db.users[idx].id === currentActor.id) {
      return res.status(400).json({ error: "Account lock safety block: You cannot lock your own logged-in account!" });
    }

    db.users[idx].status = status;
    Database.write(db);

    res.status(200).json({ message: `Member account status set to ${status} successfully` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Reset Password by Librarian/Admin
app.put("/api/users/:id/reset-password", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ error: "New password value cannot be blank" });
    }

    const db = Database.read();
    const idx = db.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: "User not found" });
    }

    const salt = bcrypt.genSaltSync(10);
    db.users[idx].password = bcrypt.hashSync(password, salt);
    Database.write(db);

    res.status(200).json({ message: "User password reset successfully" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Delete account by Librarian/Admin
app.delete("/api/users/:id", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const db = Database.read();
    const idx = db.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: "User not found" });
    }

    const currentActor = (req as any).user;
    if (db.users[idx].id === currentActor.id) {
      return res.status(400).json({ error: "Self deletion prevention: You cannot delete your own session account." });
    }

    // Non-admins cannot dump libraries admins or librarians
    if (currentActor.role !== "admin" && (db.users[idx].role === "admin" || db.users[idx].role === "librarian")) {
      return res.status(403).json({ error: "Permission denied. Only managers can purge personnel logs." });
    }

    // Cascade deletions
    db.borrow_requests = db.borrow_requests.filter((r) => r.user_id !== req.params.id);
    db.favorites = db.favorites.filter((f) => f.user_id !== req.params.id);
    db.notifications = db.notifications.filter((n) => n.user_id !== req.params.id);

    db.users.splice(idx, 1);
    Database.write(db);

    res.status(200).json({ message: "User deleted and cascade logs cleaned" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Export Users CSV List
app.get("/api/users/export/csv", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const db = Database.read();
    let csv = "full_name,email,role,status\n";
    db.users.forEach((u) => {
      const escape = (val: string) => {
        const s = String(val).replace(/"/g, '""');
        return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s}"` : s;
      };
      csv += `${escape(u.full_name)},${escape(u.email)},${u.role},${u.status || "active"}\n`;
    });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=members_dump.csv");
    res.status(200).send(csv);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Import Users CSV List
app.post("/api/users/import/csv", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const { csvText } = req.body;
    if (!csvText) {
      return res.status(400).json({ error: "CSV text dataset required" });
    }

    const lines = csvText.split(/\r?\n/).filter((l: string) => l.trim() !== "");
    if (lines.length < 2) {
      return res.status(400).json({ error: "CSV roster dataset is empty" });
    }

    const db = Database.read();
    let importedCount = 0;
    const errors: string[] = [];

    const parseCsvLine = (line: string): string[] => {
      const result = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const salt = bcrypt.genSaltSync(10);
    const defaultPassword = bcrypt.hashSync("student123", salt);

    const existingEmails = new Set(
      db.users.map((u) => u.email.trim().toLowerCase())
    );

    for (let i = 1; i < lines.length; i++) {
      const parts = parseCsvLine(lines[i]);
      if (parts.length === 0 || (parts.length === 1 && !parts[0])) {
        // empty row
        continue;
      }

      // Check for duplicated header row (skip silently)
      const firstColumnLower = parts[0]?.toLowerCase().trim();
      const secondColumnLower = parts[1]?.toLowerCase().trim();
      const thirdColumnLower = parts[2]?.toLowerCase().trim();
      if (
        firstColumnLower === "full_name" ||
        firstColumnLower === "fullname" ||
        secondColumnLower === "email" ||
        thirdColumnLower === "role"
      ) {
        continue;
      }

      if (parts.length < 3) {
        errors.push(`Line ${i + 1}: Expected 3 columns (full_name, email, role), got ${parts.length}`);
        continue;
      }

      const [full_name, email, roleInput] = parts;

      // Secondary header keywords skip
      if (full_name.toLowerCase().trim() === "full_name" || email.toLowerCase().trim() === "email") {
        continue;
      }

      if (!full_name.trim() || !email.trim()) {
        errors.push(`Line ${i + 1}: Name and Email fields are required`);
        continue;
      }

      const normalizedEmail = email.toLowerCase().trim();
      if (!normalizedEmail.includes("@")) {
        errors.push(`Line ${i + 1}: Contact email "${email}" lacks domain '@' qualifier`);
        continue;
      }

      if (existingEmails.has(normalizedEmail)) {
        errors.push(`Line ${i + 1}: Registration skipped. Email "${email}" is already registered (duplicate).`);
        continue;
      }

      let role: "user" | "librarian" | "admin" = "user";
      const normalizedRole = roleInput?.toLowerCase().trim();
      if (normalizedRole === "admin" || normalizedRole === "librarian") {
        if ((req as any).user?.role !== "admin") {
          errors.push(`Line ${i + 1}: Authorization error. Librarians cannot batch insert administrative level roles`);
          continue;
        }
        role = normalizedRole;
      }

      db.users.push({
        id: generateId("usr"),
        full_name: full_name.trim(),
        email: normalizedEmail,
        password: defaultPassword,
        role,
        created_at: new Date().toISOString(),
        status: "active",
      });
      existingEmails.add(normalizedEmail);
      importedCount++;
    }

    if (importedCount > 0) {
      Database.write(db);
    }

    res.status(200).json({
      message: `Successfully imported ${importedCount} member profiles. Standard default login password set to "student123".`,
      importedCount,
      skippedCount: errors.length,
      errors: errors.length > 0 ? errors : null,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Import Borrow / Loan Records CSV
app.post("/api/borrow/import/csv", authenticateJWT, requireRole(["librarian", "admin"]), (req: Request, res: Response) => {
  try {
    const { csvText } = req.body;
    if (!csvText) {
      return res.status(400).json({ error: "CSV data is missing or empty" });
    }

    const lines = csvText.split(/\r?\n/).map((l: string) => l.trim()).filter((l: string) => l !== "");
    if (lines.length < 2) {
      return res.status(400).json({ error: "Empty or invalid CSV file format. It must contain at least a header row and one data row." });
    }

    const parseCsvLine = (line: string): string[] => {
      const result = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseCsvLine(lines[0]).map(h => h.trim().toLowerCase());
    const expectedHeaders = ["member_email", "book_title", "borrow_date", "due_date", "actual_return_date", "status"];

    // Validate headers exactly
    for (let idx = 0; idx < expectedHeaders.length; idx++) {
      if (!headers[idx]) {
        return res.status(400).json({ error: `Header validation failed: Missing column at position ${idx + 1}. Expected "${expectedHeaders[idx]}".` });
      }
      if (headers[idx] !== expectedHeaders[idx]) {
        return res.status(400).json({ error: `Header validation failed: Malformed column header at position ${idx + 1}. Got "${headers[idx]}", expected "${expectedHeaders[idx]}".` });
      }
    }
    if (headers.length > expectedHeaders.length) {
      return res.status(400).json({ error: `Header validation failed: Extra columns found in CSV. Expected exactly 6 columns: ${expectedHeaders.join(", ")}.` });
    }

    const db = Database.read();
    let importedCount = 0;
    const errors: string[] = [];

    const fineSetting = db.system_settings.find((s: any) => s.key === "fine_per_day");
    const finePerDay = fineSetting ? parseFloat(fineSetting.value) : 0.50;

    const todayStr = new Date().toISOString().split("T")[0];
    const todayDate = new Date(todayStr + "T00:00:00");

    const sanitizeEmail = (emailStr: string): string => {
      let cleaned = emailStr.trim();
      const markdownMatch = cleaned.match(/\[([^\]]+)\]\(([^)]+)\)/);
      if (markdownMatch) {
         cleaned = markdownMatch[1].trim();
      }
      if (cleaned.toLowerCase().startsWith("mailto:")) {
         cleaned = cleaned.substring(7).trim();
      }
      return cleaned;
    };

    for (let i = 1; i < lines.length; i++) {
      const parts = parseCsvLine(lines[i]);
      if (parts.length === 0 || (parts.length === 1 && !parts[0])) {
        continue;
      }

      if (parts.length < 6) {
        errors.push(`Line ${i + 1}: Column miscount. Expected 6 columns, got ${parts.length}.`);
        continue;
      }

      const [raw_email, raw_title, borrow_date_str, due_date_str, actual_return_date_str, status_str] = parts;

      const member_email = sanitizeEmail(raw_email);
      const book_title = raw_title.trim();

      if (!member_email || !book_title || !borrow_date_str.trim() || !due_date_str.trim()) {
        errors.push(`Line ${i + 1}: Empty values in required field(s). Member email, Book title, Borrow date, and Due date are required.`);
        continue;
      }

      // Check dates are valid
      const borrowDate = new Date(borrow_date_str.trim() + "T00:00:00");
      const dueDate = new Date(due_date_str.trim() + "T00:00:00");

      if (isNaN(borrowDate.getTime())) {
        errors.push(`Line ${i + 1}: Invalid Borrow Date format "${borrow_date_str}". Use YYYY-MM-DD.`);
        continue;
      }
      if (isNaN(dueDate.getTime())) {
        errors.push(`Line ${i + 1}: Invalid Due Date format "${due_date_str}". Use YYYY-MM-DD.`);
        continue;
      }

      // Check users exist
      const user = db.users.find(u => u.email.toLowerCase() === member_email.toLowerCase());
      if (!user) {
        errors.push(`Line ${i + 1}: Student with email "${member_email}" was not found in register.`);
        continue;
      }

      // Check books exist
      const book = db.books.find(b => b.title.toLowerCase() === book_title.toLowerCase());
      if (!book) {
        errors.push(`Line ${i + 1}: Book titled "${book_title}" was not found in catalog.`);
        continue;
      }

      // Check for duplicate rows
      const isDuplicate = db.borrow_requests.some(
        r => r.user_id === user.id && r.book_id === book.id && r.borrow_date === borrow_date_str.trim()
      );
      if (isDuplicate) {
        errors.push(`Line ${i + 1}: Skipped duplication. This circulation record is already registered.`);
        continue;
      }

      let actualReturnDate = null;
      if (actual_return_date_str.trim()) {
        const retDate = new Date(actual_return_date_str.trim() + "T00:00:00");
        if (isNaN(retDate.getTime())) {
          errors.push(`Line ${i + 1}: Invalid Actual Return Date format "${actual_return_date_str}".`);
          continue;
        }
        actualReturnDate = actual_return_date_str.trim();
      }

      // 2. Automatic Status Logic
      let parsedStatus = status_str.toLowerCase().trim() as any;
      const validStatuses = ["pending", "approved", "borrowed", "returned", "overdue", "fined", "returning", "rejected"];
      if (!validStatuses.includes(parsedStatus)) {
        parsedStatus = "borrowed";
      }

      if (!actualReturnDate) {
        if (todayDate > dueDate) {
          parsedStatus = "overdue";
        }
      } else {
        parsedStatus = "returned";
      }

      // 3. Automatic Overdue & Fine Calculation
      let overdueDays = 0;
      let fineAmount = 0;
      let fineStatus: any = "none";

      if (actualReturnDate) {
        const retDate = new Date(actualReturnDate + "T00:00:00");
        if (retDate > dueDate) {
          const diffTime = Math.abs(retDate.getTime() - dueDate.getTime());
          overdueDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        }
      } else {
        if (todayDate > dueDate) {
          const diffTime = Math.abs(todayDate.getTime() - dueDate.getTime());
          overdueDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        }
      }

      if (overdueDays > 0) {
        fineAmount = Number((overdueDays * finePerDay).toFixed(2));
        fineStatus = "unpaid";
      }

      const newRequest = {
        id: "req-" + Math.random().toString(36).substr(2, 9),
        user_id: user.id,
        book_id: book.id,
        user_name: user.full_name || "Student Reader",
        user_email: user.email || member_email,
        book_title: book.title,
        book_image: book.image,
        borrow_date: borrow_date_str.trim(),
        return_date: due_date_str.trim(), // matches return_date parameter dynamically
        due_date: due_date_str.trim(),
        actual_return_date: actualReturnDate || undefined,
        overdue_days: overdueDays,
        fine_amount: fineAmount,
        fine_status: fineAmount > 0 ? "unpaid" as const : "none" as const,
        status: parsedStatus,
        created_at: new Date().toISOString()
      };

      db.borrow_requests.push(newRequest);
      importedCount++;
    }

    if (importedCount > 0) {
      Database.write(db);
      broadcastUpdate("CATALOG_UPDATE");
    }

    res.status(200).json({
      message: `Successfully imported ${importedCount} borrow/loan records.`,
      importedCount,
      errors: errors.length > 0 ? errors : null
    });

  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to parse and import records" });
  }
});

// ==========================================
// 8. SYSTEM & ANNOUNCEMENT MANAGEMENT
// ==========================================

// Get settings
app.get("/api/system/settings", (req: Request, res: Response) => {
  try {
    const db = Database.read();
    res.status(200).json(db.system_settings);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Write settings (Admin)
app.put("/api/system/settings", authenticateJWT, requireRole(["admin"]), (req: Request, res: Response) => {
  try {
    const settingsArray = req.body; // Expect array of key-value maps
    if (!Array.isArray(settingsArray)) {
      return res.status(400).json({ error: "Expected JSON array of configuration variables" });
    }

    const db = Database.read();
    db.system_settings = settingsArray;
    Database.write(db);

    res.status(200).json({ message: "System configurations updated successfully", settings: db.system_settings });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Download SQL dump for server (Admin/Librarian)
app.get("/api/system/sql-dump", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const sql = Database.getSQLDump();
    res.setHeader("Content-Type", "text/plain");
    res.setHeader("Content-Disposition", "attachment; filename=library_backup.sql");
    res.status(200).send(sql);
  } catch (err: any) {
    res.status(500).send(`-- Error generating dump: ${err.message}`);
  }
});

// Download JSON State / Database backup (Admin)
app.get("/api/system/backup", authenticateJWT, requireRole(["admin"]), (req: Request, res: Response) => {
  try {
    const db = Database.read();
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", "attachment; filename=db_backup.json");
    res.status(200).json(db);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Database Restore JSON states (Admin)
app.post("/api/system/restore", authenticateJWT, requireRole(["admin"]), (req: Request, res: Response) => {
  try {
    const importedSchema = req.body;
    if (!importedSchema || !importedSchema.users || !importedSchema.books) {
      return res.status(400).json({ error: "Invalid backup format. Users and books fields are mandatory." });
    }

    Database.write(importedSchema);
    res.status(200).json({ message: "Database state restored successfully!", count: importedSchema.books.length });
  } catch (err: any) {
    res.status(405).json({ error: err.message });
  }
});

// Re-seed database with default demo data (Admin only)
// Use this if your deployed database is empty and you cannot log in
app.post("/api/system/seed", authenticateJWT, requireRole(["admin"]), async (req: Request, res: Response) => {
  try {
    const db = Database.read();
    const { force } = req.body;

    if (!force && db.users.length > 4) {
      return res.status(400).json({
        error: "Database already has data. Pass { \"force\": true } to re-seed and overwrite existing records.",
        userCount: db.users.length,
      });
    }

    // Re-initialize the database with fresh demo data
    await (Database as any).seedToPrisma(require("./server/database").generateFullDemoData
      ? require("./server/database").generateFullDemoData()
      : (() => { throw new Error("generateFullDemoData not accessible"); })()
    );
    await Database.loadFromPrisma();

    res.status(200).json({ message: "Database re-seeded successfully with default demo data." });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Emergency seed endpoint (no auth required) - ONLY works when database has 0 users
// This allows you to recover when you cannot log in at all
app.post("/api/system/emergency-seed", async (req: Request, res: Response) => {
  try {
    const db = Database.read();

    if (db.users.length > 0) {
      return res.status(403).json({
        error: "Emergency seed blocked: database already has users. Use /api/system/seed with admin credentials.",
        userCount: db.users.length,
      });
    }

    // Only seed if completely empty
    await Database.init();
    const freshDb = Database.read();

    res.status(200).json({
      message: "Emergency seed complete. Default accounts created.",
      accounts: [
        { email: "admin@library.com", password: "admin123", role: "admin" },
        { email: "librarian@library.com", password: "librarian123", role: "librarian" },
        { email: "student@library.com", password: "student123", role: "user" },
      ],
      userCount: freshDb.users.length,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Announcements CRUD
app.get("/api/announcements", (req: Request, res: Response) => {
  try {
    const db = Database.read();
    res.status(200).json(db.announcements.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/announcements", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const { title, content } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: "Title and content cannot be empty" });
    }

    const db = Database.read();
    const newAnnouncement: Announcement = {
      id: generateId("ann"),
      title,
      content,
      created_at: new Date().toISOString(),
    };

    db.announcements.push(newAnnouncement);
    
    // Broadcast notification to ALL active users
    db.users.forEach((u) => {
      db.notifications.push({
        id: generateId("not"),
        user_id: u.id,
        message: `New General announcement posted: "${title}"`,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    });

    Database.write(db);
    res.status(201).json({ message: "Announcement broadcasted successfully", announcement: newAnnouncement });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/announcements/:id", authenticateJWT, requireRole(["admin", "librarian"]), (req: Request, res: Response) => {
  try {
    const db = Database.read();
    db.announcements = db.announcements.filter((a) => a.id !== req.params.id);
    Database.write(db);
    res.status(200).json({ message: "Announcement removed from system list" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 9. AI CONSULTANT CHAT ENDPOINT (Gemini API SDK)
// ==========================================

let googleAIInstance: GoogleGenAI | null = null;

const getAIInstance = (): GoogleGenAI | null => {
  if (!googleAIInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (key && key !== "MY_GEMINI_API_KEY") {
      googleAIInstance = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    }
  }
  return googleAIInstance;
};

app.post("/api/ai/chat", async (req: Request, res: Response) => {
  try {
    const { prompt, history } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Your query is empty." });
    }

    const ai = getAIInstance();
    const db = Database.read();

    // Compile library statistics catalog & details for model injection
    const activeBooks = db.books.map((b) => {
      const cat = db.categories.find((c) => c.id === b.category_id)?.category_name || "Uncategorized";
      return `- "${b.title}" written by ${b.author} (Category: ${cat}, Quantity Available: ${b.quantity})`;
    }).join("\n");

    const settings = db.system_settings.reduce((acc, curr) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {} as any);

    const systemInstruction = `You are "Socrates," a helpful and sophisticated AI Library Assistant for the Smart Library Management System.
The system is built on modern React/Node.js tech of 2026.
Here is the official catalogue of books currently on our shelves:
${activeBooks}

Additional facts and settings:
- Library Name: ${settings.library_name || "Smart Library System"}
- Maximum borrowing period allowed: ${settings.max_borrow_days || "14"} days
- Default fine per overdue day: $${settings.fine_per_day || "0.50"}
- Main librarian in charge: Sarah Librarian
- Core administrative rules: Students borrow books by submitting a request through the book page. It must be approved by the librarian. To retrieve or return, students visit Sarah at the counter.

Act as a warm, scholarly, and insightful consultant. If requested about book suggestions, refer exactly to the available list or recommend general books in our categories (Computer Science, Fiction, Science, Philosophy, Mathematics). Be concise. Format answers in markdown with elegant tone. Avoid mentions of database files, node environments, or coding. If a book is out of stock (quantity: 0), explain that they can still place a request and will stand in line.`;

    if (!ai) {
      // Return beautiful fallback answering system if no API key is specified so the app remains fully functional
      const fallbackReplies = [
        "Greetings! I am Socrates, your library consultant. It appears that my central neural AI core (GEMINI_API_KEY) is currently offline or not saved in Settings > Secrets. However, based on our local catalog, I can confirm we have premium titles such as *Clean Code*, *Meditations*, and *Introduction to Algorithms*! Sarah Librarian is available at the counter to help you check them out.",
        "A pleasant day to you! To access deep cognitive advice on philosophy and computing, please ask the system administrator to configure the official `GEMINI_API_KEY`. For now, I can let you know that our maximum borrowing period is set to exactly 14 days with an overdue charge of $0.50 per day.",
        "Hello reader! I am Socrates. While my advanced AI reasoning is currently offline, I can guide you through our standard categories: Computer Science, Fiction, Philosophy, Mathematics, and Science. Feel free to browse our catalogue and place a standard borrow request on any book you fancy!"
      ];
      const randomReply = fallbackReplies[Math.floor(Math.random() * fallbackReplies.length)];
      return res.status(200).json({ text: randomReply });
    }

    // Call Gemini API using modern SDK
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    const aiResponseText = response.text || "Socrates is currently reflecting. Please try asking again.";
    res.status(200).json({ text: aiResponseText });
  } catch (err: any) {
    console.error("[AI Chat Route Error]:", err);
    res.status(200).json({
      text: "I apologize, but my core processors encountered an unexpected neural event. I am happy to help you browse our local bookshelves instead!",
    });
  }
});

// ==========================================
// 10. VITE MULTIPLEXING AND PRODUCTION SERVER
// ==========================================

const startServer = async () => {
  // Initialize Relational JSON Schema Data Mock Database
  await Database.init();

  if (process.env.NODE_ENV !== "production") {
    // Development server leveraging Vite server as middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serving production bundles from /dist
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Smart Library Backend] Operating securely on http://localhost:${PORT}`);
  });
};

startServer().catch((err) => {
  console.error("[Smart Library Backend] Critical boot error:", err);
});
