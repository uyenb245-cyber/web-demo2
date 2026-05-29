import { User, Book, Category, BorrowRequest, Favorite, Notification, Announcement, SystemSetting } from "../types";

const getHeaders = () => {
  const token = localStorage.getItem("smart_library_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const api = {
  // Authentication
  auth: {
    login: async (email: string, password: string) => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      return data;
    },
    register: async (full_name: string, email: string, password: string) => {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      return data;
    },
    me: async (): Promise<{ user: User }> => {
      const res = await fetch("/api/auth/me", {
        method: "GET",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch profile");
      return data;
    },
    updateProfile: async (full_name: string, email: string): Promise<{ message: string; user: User }> => {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ full_name, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update profile");
      return data;
    },
    changePassword: async (current_password: string, new_password: string): Promise<{ message: string }> => {
      const res = await fetch("/api/auth/change-password", {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ current_password, new_password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to change password");
      return data;
    },
  },

  // Books Catalog
  books: {
    list: async (filters?: { search?: string; category_id?: string; availableOnly?: boolean }): Promise<Book[]> => {
      const params = new URLSearchParams();
      if (filters?.search) params.append("search", filters.search);
      if (filters?.category_id) params.append("category_id", filters.category_id);
      if (filters?.availableOnly) params.append("availableOnly", "true");

      const res = await fetch(`/api/books?${params.toString()}`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load books catalog");
      return res.json();
    },
    get: async (id: string): Promise<Book> => {
      const res = await fetch(`/api/books/${id}`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Book not found");
      return res.json();
    },
    create: async (book: Omit<Book, "id" | "created_at">): Promise<{ message: string; book: Book }> => {
      const res = await fetch("/api/books", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(book),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create book record");
      return data;
    },
    update: async (id: string, book: Partial<Book>): Promise<{ message: string; book: Book }> => {
      const res = await fetch(`/api/books/${id}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify(book),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update book record");
      return data;
    },
    delete: async (id: string): Promise<{ message: string }> => {
      const res = await fetch(`/api/books/${id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete book");
      return data;
    },
    importCsv: async (csvText: string): Promise<{ message: string; importedCount: number; errors: string[] | null }> => {
      const res = await fetch("/api/books/import/csv", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ csvText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to import books database");
      return data;
    },
    exportCsv: async (): Promise<string> => {
      const res = await fetch("/api/books/export/csv", {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to export books catalog");
      return res.text();
    },
  },

  // Categories
  categories: {
    list: async (): Promise<Category[]> => {
      const res = await fetch("/api/categories", {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load categories list");
      return res.json();
    },
    create: async (category_name: string): Promise<{ message: string; category: Category }> => {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ category_name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Category generation failed");
      return data;
    },
    update: async (id: string, category_name: string): Promise<{ message: string; category: Category }> => {
      const res = await fetch(`/api/categories/${id}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ category_name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Rename failed");
      return data;
    },
    delete: async (id: string): Promise<{ message: string }> => {
      const res = await fetch(`/api/categories/${id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      return data;
    },
  },

  // Borrow Manager
  borrow: {
    list: async (): Promise<BorrowRequest[]> => {
      const res = await fetch("/api/borrow", {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load borrowing logs");
      return res.json();
    },
    create: async (payload: { book_id: string; borrow_date: string; return_date: string }): Promise<{ message: string; borrow_request: BorrowRequest }> => {
      const res = await fetch("/api/borrow", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to make request");
      return data;
    },
    updateStatus: async (id: string, status: "approved" | "borrowed" | "rejected" | "returning" | "returned" | "overdue" | "fined"): Promise<{ message: string; request: BorrowRequest }> => {
      const res = await fetch(`/api/borrow/${id}/status`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      return data;
    },
    returnBook: async (id: string): Promise<{ message: string; request: BorrowRequest }> => {
      const res = await fetch(`/api/borrow/${id}/return`, {
        method: "POST",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to make return request");
      return data;
    },
    renewBook: async (id: string): Promise<{ message: string; request: BorrowRequest }> => {
      const res = await fetch(`/api/borrow/${id}/renew`, {
        method: "POST",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to renew book");
      return data;
    },
    payFine: async (id: string): Promise<{ message: string; request: BorrowRequest }> => {
      const res = await fetch(`/api/borrow/${id}/pay-fine`, {
        method: "POST",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process fine payment");
      return data;
    },
    waiveFine: async (id: string): Promise<{ message: string; request: BorrowRequest }> => {
      const res = await fetch(`/api/borrow/${id}/waive-fine`, {
        method: "POST",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to waive fine amount");
      return data;
    },
    importCsv: async (csvText: string): Promise<{ message: string; importedCount: number; errors: string[] | null }> => {
      const res = await fetch("/api/borrow/import/csv", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ csvText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to import borrow records catalog");
      return data;
    },
  },

  // Favorites
  favorites: {
    list: async (): Promise<Favorite[]> => {
      const res = await fetch("/api/favorites", {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to fetch favorites");
      return res.json();
    },
    add: async (book_id: string): Promise<{ favorite: Favorite }> => {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ book_id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add favorite");
      return data;
    },
    delete: async (id: string): Promise<{ message: string }> => {
      const res = await fetch(`/api/favorites/${id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to unfavorite");
      return data;
    },
  },

  // Notifications
  notifications: {
    list: async (): Promise<Notification[]> => {
      const res = await fetch("/api/notifications", {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load logs");
      return res.json();
    },
    markRead: async (id: string): Promise<any> => {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: "PUT",
        headers: getHeaders(),
      });
      return res.json();
    },
    clearAll: async (): Promise<any> => {
      const res = await fetch("/api/notifications", {
        method: "DELETE",
        headers: getHeaders(),
      });
      return res.json();
    },
  },

  // Announcements
  announcements: {
    list: async (): Promise<Announcement[]> => {
      const res = await fetch("/api/announcements", {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load announcements");
      return res.json();
    },
    create: async (title: string, content: string): Promise<{ message: string; announcement: Announcement }> => {
      const res = await fetch("/api/announcements", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ title, content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Announcement post failed");
      return data;
    },
    delete: async (id: string): Promise<{ message: string }> => {
      const res = await fetch(`/api/announcements/${id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete announcement");
      return data;
    },
  },

  // User & Member Management
  users: {
    list: async (): Promise<User[]> => {
      const res = await fetch("/api/users", {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load system accounts");
      return res.json();
    },
    create: async (payload: { full_name: string; email: string; password?: string; role?: "admin" | "librarian" | "user" }): Promise<{ message: string; user: User }> => {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ ...payload, password: payload.password || "student123" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create user / member");
      return data;
    },
    update: async (id: string, payload: { full_name?: string; email?: string; role?: "admin" | "librarian" | "user" }): Promise<{ message: string; user: User }> => {
      const res = await fetch(`/api/users/${id}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update member profile");
      return data;
    },
    updateStatus: async (id: string, status: "active" | "locked"): Promise<{ message: string }> => {
      const res = await fetch(`/api/users/${id}/status`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to edit account lock status");
      return data;
    },
    resetPassword: async (id: string, passwordString: string): Promise<{ message: string }> => {
      const res = await fetch(`/api/users/${id}/reset-password`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ password: passwordString }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Password reset failed");
      return data;
    },
    delete: async (id: string): Promise<{ message: string }> => {
      const res = await fetch(`/api/users/${id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "User termination failed");
      return data;
    },
    importCsv: async (csvText: string): Promise<{ message: string; importedCount: number; errors: string[] | null }> => {
      const res = await fetch("/api/users/import/csv", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ csvText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to import members dataset");
      return data;
    },
    exportCsv: async (): Promise<string> => {
      const res = await fetch("/api/users/export/csv", {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to export members roster");
      return res.text();
    },
  },

  // System Tools
  system: {
    getSettings: async (): Promise<SystemSetting[]> => {
      const res = await fetch("/api/system/settings", {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load environment variables");
      return res.json();
    },
    updateSettings: async (settings: SystemSetting[]): Promise<{ message: string; settings: SystemSetting[] }> => {
      const res = await fetch("/api/system/settings", {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to updates configuration");
      return data;
    },
    restore: async (backupObject: any): Promise<{ message: string }> => {
      const res = await fetch("/api/system/restore", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(backupObject),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Database recovery failed");
      return data;
    },
  },

  // AI Chat integration
  ai: {
    chat: async (prompt: string, history?: any[]): Promise<{ text: string }> => {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, history }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI assistant remains busy");
      return data;
    },
  },
};
