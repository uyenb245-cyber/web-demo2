export interface User {
  id: string;
  full_name: string;
  email: string;
  role: "admin" | "librarian" | "user";
  created_at: string;
  status?: "active" | "locked";
}

export interface Book {
  id: string;
  title: string;
  author: string;
  category_id: string;
  quantity: number;
  image: string;
  description: string;
  created_at: string;
  floor?: string;
  row?: string;
  shelf?: string;
  position_code?: string;
}

export interface Category {
  id: string;
  category_name: string;
}

export interface BorrowRequest {
  id: string;
  user_id: string;
  book_id: string;
  borrow_date: string;
  return_date: string; // acts as standard return_date
  due_date?: string;
  overdue_days?: number;
  status: "pending" | "approved" | "borrowed" | "rejected" | "returning" | "returned" | "overdue" | "fined";
  user_name?: string;
  user_email?: string;
  book_title?: string;
  book_author?: string;
  book_image?: string;
  actual_return_date?: string;
  fine_amount?: number;
  fine_status?: "unpaid" | "paid" | "waived" | "none";
  created_at?: string;
}

export interface Favorite {
  id: string;
  book_id: string;
  title: string;
  author: string;
  image: string;
  category_name: string;
}

export interface Notification {
  id: string;
  user_id: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  created_at: string;
}

export interface SystemSetting {
  key: string;
  value: string;
}
