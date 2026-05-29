import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";

// ==========================================
// 1. DATA ENTITY INTERFACES (MATCH ORIGINAL EXACTLY)
// ==========================================

export interface User {
  id: string;
  full_name: string;
  email: string;
  password?: string;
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
  return_date: string;
  due_date?: string;
  actual_return_date?: string;
  overdue_days?: number;
  fine_amount?: number;
  fine_status?: "unpaid" | "paid" | "waived" | "none";
  status: "pending" | "approved" | "borrowed" | "rejected" | "returning" | "returned" | "overdue" | "fined";
  created_at?: string;
}

export interface Favorite {
  id: string;
  user_id: string;
  book_id: string;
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

export interface DatabaseSchema {
  users: User[];
  books: Book[];
  categories: Category[];
  borrow_requests: BorrowRequest[];
  favorites: Favorite[];
  notifications: Notification[];
  announcements: Announcement[];
  system_settings: SystemSetting[];
  activity_logs?: any[];
  analytics?: any;
}

// ==========================================
// 2. PRISMA CLIENT LAZY INITIALIZATION
// ==========================================

let prismaClient: PrismaClient | null = null;

export function getPrisma(): PrismaClient {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error("DATABASE_URL is missing. Please configure it in Settings > Secrets to link Supabase.");
  }
  if (!prismaClient) {
    prismaClient = new PrismaClient({
      datasources: {
        db: {
          url: dbUrl,
        },
      },
    });
  }
  return prismaClient;
}

// ==========================================
// 3. SEEDS DICTIONARY OF 100+ BOOKS CATEGORIZED
// ==========================================

const BOOK_SEEDS: { [catId: string]: Array<{ title: string; author: string; description: string }> } = {
  "cat-1": [
    { title: "Clean Code", author: "Robert C. Martin", description: "A Handbook of Agile Software Craftsmanship. A must-read for any programmer who wants to write clean, maintainable code." },
    { title: "Design Patterns", author: "Erich Gamma", description: "Elements of Reusable Object-Oriented Software. The classic blueprint for software engineering architecture." },
    { title: "Introduction to Algorithms", author: "Thomas H. Cormen", description: "The industry standard book for fundamental computer algorithms, sorting, graph theory, and dynamic programming." },
    { title: "The Pragmatic Programmer", author: "Andrew Hunt", description: "Your journey to mastery. From journeyman to master, explores agile Software craftsmanship and best workflows." },
    { title: "Refactoring", author: "Martin Fowler", description: "Improving the Design of Existing Code. Learn the systematic techniques of refactoring codebases clean." },
    { title: "Code Complete", author: "Steve McConnell", description: "A practical handbook of software construction. Master programming languages and general compiler strategies." },
    { title: "SICP: Structure & Interpretation", author: "Harold Abelson", description: "The classic MIT functional programming curriculum based on the elegant Scheme language." },
    { title: "The C Programming Language", author: "Brian W. Kernighan", description: "The definitive guide to ANSI C, explaining pointer algebra, compiler strategies, and memory safety." },
    { title: "Compilers: Principles & Techniques", author: "Alfred V. Aho", description: "Commonly known as the Dragon Book. Landmark handbook detailing lexical analysis, parsing, and code codegen." },
    { title: "Operating System Concepts", author: "Abraham Silberschatz", description: "The core foundations of process threads, scheduling, virtual memory, paging, and deadlocks." },
    { title: "Computer Architecture: Quantitative Approach", author: "John L. Hennessy", description: "Seminal reference on pipelining, instruction-level parallelism, cache hierarchy, and hardware designs." },
    { title: "Algorithms", author: "Robert Sedgewick", description: "Surveys the most important algorithm routines for sorting, searching, graphs, and string parsing." },
    { title: "Software Engineering Foundations", author: "Ian Sommerville", description: "Comprehensive coverage of software requirements engineering, agile, and software architecture." }
  ],
  "cat-2": [
    { title: "Artificial Intelligence: A Modern Approach", author: "Stuart Russell", description: "The most popular introductory textbook on AI search, logic, constraint satisfaction, and machine learning." },
    { title: "Deep Learning", author: "Ian Goodfellow", description: "The bible of deep learning. Comprehensive math and conceptual reference covering neural networks, backpropagation, and CNNs." },
    { title: "Pattern Recognition and Machine Learning", author: "Christopher Bishop", description: "A classic textbook on statistical pattern classification, Bayesian probability, and modeling methods." },
    { title: "Neural Networks & Deep Learning", author: "Michael Nielsen", description: "An elegant interactive guide to coding feedforward neural nets from scratch using basic calculus." },
    { title: "Superintelligence", author: "Nick Bostrom", description: "Explores the paths, dangers, and strategy of creating superintelligent artificial general intelligence systems." },
    { title: "Life 3.0: Being Human in the Age of AI", author: "Max Tegmark", description: "Examines the future impact of AI on society, consciousness, jobs, warfare, and human space exploration." },
    { title: "The Master Algorithm", author: "Pedro Domingos", description: "Inside the quest for the ultimate learner that will rebuild our science, medicine, and human logic systems." },
    { title: "Human Compatible: AI and Control", author: "Stuart Russell", description: "Argues for the realignment of machine algorithms to ensure artificial intelligence engines remain human-friendly." },
    { title: "Reinforcement Learning: An Introduction", author: "Richard S. Sutton", description: "The landmark textbook mapping Markov decision processes, Q-learning, policy gradients, and temporal difference." },
    { title: "Hands-On Machine Learning", author: "Aurélien Géron", description: "Practical guide to constructing production machine learners using Scikit-Learn, Keras, and TensorFlow modules." },
    { title: "Speech & Language Processing", author: "Daniel Jurafsky", description: "Comprehensive reference detailing natural language processing, transformers, sequence models, and spelling correction." },
    { title: "Algorithms for Decision Making", author: "Mykel J. Kochenderfer", description: "Surveys math formulations for solving advanced reasoning and probabilistic planning under uncertainty." },
    { title: "Generative Deep Learning", author: "David Foster", description: "Learn how to build, train, and deploy generative models like GANs, VAEs, and diffusion code models." }
  ],
  "cat-3": [
    { title: "Python for Data Analysis", author: "Wes McKinney", description: "Written by the creator of Pandas. Essential instructions on data cleaning, processing, manipulation, and graphing." },
    { title: "Elements of Statistical Learning", author: "Trevor Hastie", description: "An authoritative mathematically rigorous reference on linear methods, regularizations, and random forests." },
    { title: "Data Science from Scratch", author: "Joel Grus", description: "Teaches data science principles by writing simple math, statistics, and modeling engines completely from scratch." },
    { title: "Data Smart: Using Data Science", author: "John W. Foreman", description: "Bridges complex cluster analysis, regressions, and naive Bayes calculations into practical business contexts." },
    { title: "Think Stats", author: "Allen B. Downey", description: "Introduction to probability and statistics for programmers using real datasets and Python code." },
    { title: "Introduction to Probability", author: "Joseph K. Blitzstein", description: "Provides a thorough conceptual framework of random variables, expectation, and conditional probability routines." },
    { title: "Mining of Massive Datasets", author: "Jure Leskovec", description: "Learn about MapReduce, PageRank, recommendation systems, and filtering massive streams of big datastore systems." },
    { title: "Designing Data-Intensive Applications", author: "Martin Kleppmann", description: "Crucial systems engineering reference covering SQL, NoSQL storage, messaging brokers, and serialization protocols." },
    { title: "Interactive Data Visualization", author: "Scott Murray", description: "Learn how to build custom responsive infographics, charts, and diagrams using D3.js." },
    { title: "Practical Statistics for Data Scientists", author: "Peter Bruce", description: "Translates classic statistical methods into practical coding recipes for data analysis and ML." },
    { title: "Feature Engineering for Machine Learning", author: "Alice Zheng", description: "Covers data engineering tricks for text, numeric, and categorical datasets to boost model performance." },
    { title: "Data Mining: Concepts and Techniques", author: "Jiawei Han", description: "Seminal work detailing association rule mining, data warehousing, OLAP, and outlier detection mechanisms." },
    { title: "Predictive Analytics", author: "Eric Siegel", description: "Examines how data mining predictions drive modern bank transactions, healthcare, and enterprise decision systems." }
  ],
  "cat-4": [
    { title: "Calculus", author: "James Stewart", description: "The definitive guide to limits, derivatives, integration, and multivariate vector calculus principles." },
    { title: "Linear Algebra and Its Applications", author: "David C. Lay", description: "Explores core concepts of matrices, vector spaces, eigenvalues, and linear transformations." },
    { title: "Discrete Mathematics & Applications", author: "Kenneth H. Rosen", description: "The premier handbook on logic, sets, graph structures, recursion, and combinatorics for computation." },
    { title: "Advanced Engineering Mathematics", author: "Erwin Kreyszig", description: "A comprehensive math text covering Fourier analysis, PDEs, complex analysis, and vector calculus." },
    { title: "Abstract Algebra", author: "David S. Dummit", description: "The gold standard text for group theory, ring structures, module algebra, and Galois fields." },
    { title: "Real Analysis", author: "Hose L. Royden", description: "Detailed look into measure theory, Lebesgue integration, metric spaces, and functional analysis." },
    { title: "Princeton Companion to Mathematics", author: "Timothy Gowers", description: "A comprehensive monumental compendium surveying branches of pure and applied mathematical science." },
    { title: "Mathematical Methods for Physicists", author: "George B. Arfken", description: "Detailed calculus, complex variables, tensor calculus, and special functions for modeling physical systems." },
    { title: "Introduction to Topology", author: "Bert Mendelson", description: "The foundational introduction to set theory, metric spaces, topological spaces, and connectedness." },
    { title: "Complex Variables with Applications", author: "James Ward Brown", description: "Introduction to analytic functions, contour integration, residues, and conformal mapping techniques." },
    { title: "Differential Equations and Linear Algebra", author: "Gilbert Strang", description: "Bridges the structures of system matrices with calculus derivatives to model physical change." },
    { title: "Numerical Analysis", author: "Richard L. Burden", description: "Theory and application of numerical approximation techniques for computing roots, integrals, and ODEs." },
    { title: "The Book of Proof", author: "Richard Hammack", description: "An elegant introduction to writing mathematical proofs, logical deduction, induction, and direct proof." }
  ],
  "cat-5": [
    { title: "The Lean Startup", author: "Eric Ries", description: "How continuous innovation and valid learning loops create stable and scalable modern business models." },
    { title: "Good to Great", author: "Jim Collins", description: "Why some companies make the leap and others do not. Learn about level 5 leadership and the flywheel effect." },
    { title: "Zero to One", author: "Peter Thiel", description: "Notes on startups, or how to build the future. Explores monopoly theory, technology growth, and distribution roles." },
    { title: "The Intelligent Investor", author: "Benjamin Graham", description: "The classic handbook of value investing, covering risk tolerance, asset allocation, and market fluctuations." },
    { title: "Thinking, Fast and Slow", author: "Daniel Kahneman", description: "Landmark psychology research charting the dual systems of human cognition, decision shortcuts, and biassed errors." },
    { title: "Blue Ocean Strategy", author: "W. Chan Kim", description: "How to create uncontested market space and make the competition irrelevant using value innovation." },
    { title: "Capital in the Twenty-First Century", author: "Thomas Piketty", description: "Detailed economic research into wealth concentration, capital returns, inequality, and public policy trends." },
    { title: "The Innovator's Dilemma", author: "Clayton M. Christensen", description: "Shows how market leaders crash when failing to embrace disruptive technological advances." },
    { title: "Outliers: The Story of Success", author: "Malcolm Gladwell", description: "Examines how culture, timing, family, and extraordinary opportunities compound into extreme human achievement." },
    { title: "First Things First", author: "Stephen R. Covey", description: "A time-management philosophy that prioritizes meaningful goals over immediate urgencies." },
    { title: "The Personal MBA", author: "Josh Kaufman", description: "A comprehensive masterclass summarizing the core principles of marketing, value creation, and operations." },
    { title: "Competitive Strategy", author: "Michael E. Porter", description: "Detailed lookup of the Five Forces framework and generic competitive advantages for corporate planning." },
    { title: "Principles: Life and Work", author: "Ray Dalio", description: "The foundational truths, systems, and algorithms driving Bridgewater Associates' investment management." }
  ],
  "cat-6": [
    { title: "The Great Gatsby", author: "F. Scott Fitzgerald", description: "Capture of the American roaring twenties, romance, excess, tragedy, and the pursuit of golden dreams." },
    { title: "Moby Dick", author: "Herman Melville", description: "The epic tale of captain Ahab's obsessive pursuit of the giant white whale, exploring madness and fate." },
    { title: "To Kill a Mockingbird", author: "Harper Lee", description: "Classic story exploring childhood innocence, racial injustice, and moral courage in the deep South." },
    { title: "1984", author: "George Orwell", description: "The landmark dystopian novel about totalitarian surveillance, doublethink, and individual resistance." },
    { title: "Pride and Prejudice", author: "Jane Austen", description: "A brilliant commentary on late 18th-century relationships, social standing, and individual growth." },
    { title: "The Catcher in the Rye", author: "J.D. Salinger", description: "An iconic novel detailing teenage alienation, identity, and loss of innocence." },
    { title: "The Hobbit", author: "J.R.R. Tolkien", description: "The enchanting fantasy prelude to the Lord of the Rings, charting Bilbo's journey across Middle-Earth." },
    { title: "Brave New World", author: "Aldous Huxley", description: "Vision of a futuristic techno-society where individuals are genetically bred, drugged, and pacified." },
    { title: "Crime and Punishment", author: "Fyodor Dostoevsky", description: "The landmark psychological investigation of morality, guilt, redemption, and a student's double homicide." },
    { title: "The Odyssey", author: "Homer", description: "The foundational epic poem detailing Odysseus's decade-long sail back home from the Trojan War." },
    { title: "Jane Eyre", author: "Charlotte Brontë", description: "A passionate gothic novel detailing the journey of an orphan girl fighting for self-respect and love." },
    { title: "Wuthering Heights", author: "Emily Brontë", description: "A dark tale of intense love and revenge set against the wild, bleak Yorkshire moors." },
    { title: "Frankenstein", author: "Mary Shelley", description: "The landmark gothic science fiction novel examining the moral responsibilities of scientific discovery." }
  ],
  "cat-7": [
    { title: "A Brief History of Time", author: "Stephen Hawking", description: "Explore the origin of the universe, cosmic black holes, relativity, and quantum gravity in plain language." },
    { title: "Cosmos", author: "Carl Sagan", description: "A majestic journey through space and time, tracing scientific discoveries and humanity's cosmological place." },
    { title: "The Selfish Gene", author: "Richard Dawkins", description: "Landmark biological thesis detailing gene-centric evolution, evolutionary strategy, and organic code." },
    { title: "The Elegant Universe", author: "Brian Greene", description: "Superstring theory, multidimensional space-space, and the ultimate quest for a physics Theory of Everything." },
    { title: "Silent Spring", author: "Rachel Carson", description: "The courageous environmental science work that catalyzed the global movement against chemical pesticide runoffs." },
    { title: "The Double Helix", author: "James D. Watson", description: "An exciting personal chronicle describing Watson and Crick's scientific discovery of DNA's double helix." },
    { title: "What is Life?", author: "Erwin Schrödinger", description: "The pioneering physics exploration of cell thermodynamics and the genetic molecule's physical structure." },
    { title: "Sapiens: A Brief History", author: "Yuval Noah Harari", description: "Chronicles the evolution of Homo Sapiens, cognitive revolutions, agriculture, and future cyborg systems." },
    { title: "Astrophysics for People in a Hurry", author: "Neil deGrasse Tyson", description: "A humorous and compact guide simplifying complex cosmic physics, stars, dark matter, and light spectra." },
    { title: "Unweaving the Rainbow", author: "Richard Dawkins", description: "Argues that deep scientific understanding enhances, rather than ruins, the poetic beauty of evolution." },
    { title: "The Origin of Species", author: "Charles Darwin", description: "The historical foundation of evolutionary biology defining natural selection and struggle for life." },
    { title: "The Vital Question", author: "Nick Lane", description: "Explores why life is the way it is and how energy and bio-membranes triggered complex cellular design." },
    { title: "The Emperor of All Maladies", author: "Siddhartha Mukherjee", description: "A magnificent biography of cancer, charting its history, biology, and the persistent combat to defeat it." }
  ],
  "cat-8": [
    { title: "Meditations", author: "Marcus Aurelius", description: "The private journal of Roman emperor outlining classic Stoic directives on virtue, duty, and death." },
    { title: "Beyond Good and Evil", author: "Friedrich Nietzsche", description: "Examines the prejudices of philosophers and proposes a vitalist philosophy of will and master values." },
    { title: "The Republic", author: "Plato", description: "Socrates and disciples construct the ideal just state, exploring the allegory of the cave and rule of philosopher kings." },
    { title: "Thus Spoke Zarathustra", author: "Friedrich Nietzsche", description: "A philosophical prose-poem introducing the Overman, eternal recurrence, and the death of traditional gods." },
    { title: "Being and Time", author: "Martin Heidegger", description: "A foundational text of existential phenomenology examining the deep meaning of human existence and time." },
    { title: "The Critique of Pure Reason", author: "Immanuel Kant", description: "Investigates the limits and scope of human understanding, space, time, and synthetic a priori knowledge." },
    { title: "The Social Contract", author: "Jean-Jacques Rousseau", description: "Presents the theory of popular sovereignty and the general will to ensure civic liberty and solidarity." },
    { title: "The Myth of Sisyphus", author: "Albert Camus", description: "Introduces the philosophy of the absurd, urging humanity to rebel against void meaning with passionate lives." },
    { title: "Candide", author: "Voltaire", description: "A brilliant satirical novel mocking naive Optimism, philosophical larping, and societal hypocrisies." },
    { title: "Zen and the Art of Motorcycle Maintenance", author: "Robert M. Pirsig", description: "An inquiry into the core meaning of Quality and technology, bridging rationalism with Eastern zen practices." },
    { title: "Anarchy, State, and Utopia", author: "Robert Nozick", description: "A libertarian classical argument for a minimal state dedicated only to protecting properties and contracts." },
    { title: "Leviathan", author: "Thomas Hobbes", description: "The classic social contract thesis detailing the absolute sovereign rule needed to avoid state of war of all against all." },
    { title: "The Ethics", author: "Baruch Spinoza", description: "The landmark geometric exposition of pantheistic god, nature, human bondage, and rational freedom." }
  ]
};

// ==========================================
// 4. GENERATORS FOR DEMO SEEDS & STATS
// ==========================================

export const generateFullDemoData = (): DatabaseSchema => {
  const salt = bcrypt.genSaltSync(10);
  const passwordAdmin = bcrypt.hashSync("admin123", salt);
  const passwordLib = bcrypt.hashSync("librarian123", salt);
  const passwordStudent = bcrypt.hashSync("student123", salt);

  const categories: Category[] = [
    { id: "cat-1", category_name: "Computer Science" },
    { id: "cat-2", category_name: "Artificial Intelligence" },
    { id: "cat-3", category_name: "Data Science" },
    { id: "cat-4", category_name: "Mathematics" },
    { id: "cat-5", category_name: "Business" },
    { id: "cat-6", category_name: "Literature" },
    { id: "cat-7", category_name: "Science" },
    { id: "cat-8", category_name: "Philosophy" },
  ];

  const books: Book[] = [];
  let bookIndex = 1;
  const imageMap: { [key: string]: string } = {
    "cat-1": "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=400&q=80",
    "cat-2": "https://images.unsplash.com/photo-1629654297299-c8506221ca97?w=400&q=80",
    "cat-3": "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&q=80",
    "cat-4": "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=400&q=80",
    "cat-5": "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&q=80",
    "cat-6": "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&q=80",
    "cat-7": "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=400&q=80",
    "cat-8": "https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?w=400&q=80"
  };

  for (const cat of categories) {
    const seeds = BOOK_SEEDS[cat.id] || [];
    const countToTake = ["cat-1", "cat-2", "cat-3", "cat-4"].includes(cat.id) ? 12 : 13;
    for (let i = 0; i < countToTake && i < seeds.length; i++) {
      const s = seeds[i];
      const floor = String(Math.floor(bookIndex / 25) + 1);
      const row = String.fromCharCode(65 + Math.floor((bookIndex % 25) / 5));
      const shelf = String((bookIndex % 5) + 1).padStart(2, "0");
      books.push({
        id: `book-${bookIndex}`,
        title: s.title,
        author: s.author,
        category_id: cat.id,
        quantity: 3 + (bookIndex % 6),
        image: imageMap[cat.id] || "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&q=80",
        description: s.description,
        created_at: new Date(Date.now() - (105 - bookIndex) * 24 * 3600 * 1000).toISOString(),
        floor,
        row,
        shelf,
        position_code: `F${floor}-${row}-${shelf}`
      });
      bookIndex++;
    }
  }

  const FIRST_NAMES = ["Oliver", "Emma", "William", "Olivia", "James", "Sophia", "Benjamin", "Isabella", "Lucas", "Mia", "Henry", "Charlotte", "Alexander", "Amelia", "Mason", "Harper", "Michael", "Evelyn", "Ethan", "Abigail", "Daniel", "Emily", "Jacob", "Elizabeth", "Logan", "Sofia", "Jackson", "Avery", "Levi", "Ella", "Sebastian", "Madison", "Mateo", "Scarlett", "Jack", "Victoria", "Owen", "Aria", "Theodore", "Grace", "Aiden", "Chloe", "Samuel", "Camila", "Joseph", "Penelope", "John", "Riley", "David", "Layla"];
  const LAST_NAMES = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson", "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker", "Young", "Allen", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill", "Flores", "Green", "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell", "Mitchell", "Carter", "Roberts"];

  const users: User[] = [];

  // Default accounts requested by User
  users.push({
    id: "usr-admin",
    full_name: "Principal Administrator",
    email: "admin@library.com",
    password: passwordAdmin,
    role: "admin",
    created_at: new Date(Date.now() - 45 * 24 * 3600 * 1000).toISOString(),
    status: "active"
  });

  users.push({
    id: "usr-librarian",
    full_name: "Sarah Librarian",
    email: "librarian@library.com",
    password: passwordLib,
    role: "librarian",
    created_at: new Date(Date.now() - 44 * 24 * 3600 * 1000).toISOString(),
    status: "active"
  });

  users.push({
    id: "usr-lib2",
    full_name: "Michael Floor Manager",
    email: "librarian2@library.com",
    password: passwordLib,
    role: "librarian",
    created_at: new Date(Date.now() - 40 * 24 * 3600 * 1000).toISOString(),
    status: "active"
  });

  users.push({
    id: "usr-student",
    full_name: "Alex Student",
    email: "student@library.com",
    password: passwordStudent,
    role: "user",
    created_at: new Date(Date.now() - 35 * 24 * 3600 * 1000).toISOString(),
    status: "active"
  });

  // Generate 49 members dynamically
  for (let i = 1; i <= 49; i++) {
    const fn = FIRST_NAMES[i % FIRST_NAMES.length];
    const ln = LAST_NAMES[i % LAST_NAMES.length];
    const fullName = `${fn} ${ln}`;
    const email = `${fn.toLowerCase()}.${ln.toLowerCase()}@library.com`;
    users.push({
      id: `usr-member-${i}`,
      full_name: fullName,
      email,
      password: passwordStudent,
      role: "user",
      created_at: new Date(Date.now() - (35 - (i % 25)) * 24 * 3600 * 1000).toISOString(),
      status: "active"
    });
  }

  const borrow_requests: BorrowRequest[] = [];
  const TODAY = new Date("2026-05-29T12:00:00Z");
  const members = users.filter(u => u.role === "user");

  let txnIndex = 1;

  // 30 Returned (on time)
  for (let i = 0; i < 30; i++) {
    const u = members[i % members.length];
    const b = books[(i * 3) % books.length];
    const daysAgo = 32 + (i % 12);
    const borrowDate = new Date(TODAY.getTime() - daysAgo * 24 * 3600 * 1000);
    const dueDate = new Date(borrowDate.getTime() + 14 * 24 * 3600 * 1000);
    const returnDate = new Date(borrowDate.getTime() + (8 + (i % 5)) * 24 * 3600 * 1000);

    borrow_requests.push({
      id: `txn-${txnIndex}`,
      user_id: u.id,
      book_id: b.id,
      borrow_date: borrowDate.toISOString().split("T")[0],
      return_date: dueDate.toISOString().split("T")[0],
      due_date: dueDate.toISOString().split("T")[0],
      actual_return_date: returnDate.toISOString().split("T")[0],
      overdue_days: 0,
      fine_amount: 0,
      fine_status: "none",
      status: "returned",
      created_at: borrowDate.toISOString()
    });
    txnIndex++;
  }

  // 25 Borrowed (ongoing)
  for (let i = 0; i < 25; i++) {
    const u = members[(i + 4) % members.length];
    const b = books[((i + 2) * 4) % books.length];
    const daysAgo = 2 + (i % 8);
    const borrowDate = new Date(TODAY.getTime() - daysAgo * 24 * 3600 * 1000);
    const dueDate = new Date(borrowDate.getTime() + 14 * 24 * 3600 * 1000);

    borrow_requests.push({
      id: `txn-${txnIndex}`,
      user_id: u.id,
      book_id: b.id,
      borrow_date: borrowDate.toISOString().split("T")[0],
      return_date: dueDate.toISOString().split("T")[0],
      due_date: dueDate.toISOString().split("T")[0],
      overdue_days: 0,
      fine_amount: 0,
      fine_status: "none",
      status: "borrowed",
      created_at: borrowDate.toISOString()
    });
    txnIndex++;
  }

  // 15 Overdue (over limit)
  for (let i = 0; i < 15; i++) {
    const u = members[(i + 15) % members.length];
    const b = books[((i + 5) * 3) % books.length];
    const daysAgo = 18 + i;
    const borrowDate = new Date(TODAY.getTime() - daysAgo * 24 * 3600 * 1000);
    const dueDate = new Date(borrowDate.getTime() + 14 * 24 * 3600 * 1000);

    const diffTime = TODAY.getTime() - dueDate.getTime();
    const overdueDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    const fineAmount = overdueDays * 2.00;

    borrow_requests.push({
      id: `txn-${txnIndex}`,
      user_id: u.id,
      book_id: b.id,
      borrow_date: borrowDate.toISOString().split("T")[0],
      return_date: dueDate.toISOString().split("T")[0],
      due_date: dueDate.toISOString().split("T")[0],
      overdue_days: overdueDays,
      fine_amount: fineAmount,
      fine_status: "unpaid",
      status: "overdue",
      created_at: borrowDate.toISOString()
    });
    txnIndex++;
  }

  // 10 Fined
  const fineCycle: Array<"unpaid" | "paid" | "waived"> = ["unpaid", "unpaid", "unpaid", "paid", "paid", "paid", "paid", "waived", "waived", "waived"];
  for (let i = 0; i < 10; i++) {
    const u = members[(i + 28) % members.length];
    const b = books[((i + 12) * 5) % books.length];
    const daysAgo = 28 + i;
    const borrowDate = new Date(TODAY.getTime() - daysAgo * 24 * 3600 * 1000);
    const dueDate = new Date(borrowDate.getTime() + 14 * 24 * 3600 * 1000);

    const lateDays = 4 + (i % 6);
    const returnDate = new Date(dueDate.getTime() + lateDays * 24 * 3600 * 1000);
    const fineAmount = lateDays * 2.00;

    borrow_requests.push({
      id: `txn-${txnIndex}`,
      user_id: u.id,
      book_id: b.id,
      borrow_date: borrowDate.toISOString().split("T")[0],
      return_date: dueDate.toISOString().split("T")[0],
      due_date: dueDate.toISOString().split("T")[0],
      actual_return_date: returnDate.toISOString().split("T")[0],
      overdue_days: lateDays,
      fine_amount: fineAmount,
      fine_status: fineCycle[i],
      status: "returned",
      created_at: borrowDate.toISOString()
    });
    txnIndex++;
  }

  const announcements: Announcement[] = [
    { id: "ann-1", title: "New Semester Operational Hours Guide", content: "To support all library members during peak studies, our desk counters are open 24/7 starting now until midterm examinations.", created_at: new Date(TODAY.getTime() - 25 * 24 * 3600 * 1000).toISOString() },
    { id: "ann-2", title: "Subscribed Frontiers & Spring Link Databases", content: "Librarians successfully finalized proxy setup for major digital publishers. Browse publications in our digital research portal instantly.", created_at: new Date(TODAY.getTime() - 22 * 24 * 3600 * 1000).toISOString() },
    { id: "ann-3", title: "Smart Library Annual Charity Book Drive Initiative", content: "Donate your gently used textbooks or academic assets directly at level 1 reception to receive membership score credits.", created_at: new Date(TODAY.getTime() - 19 * 24 * 3600 * 1000).toISOString() },
    { id: "ann-4", title: "Advanced Robotics and Artificial Intelligence Workshop", content: "We are hosting an interactive session explaining drone hardware modules and deep reinforcement learning on level 2 study wing.", created_at: new Date(TODAY.getTime() - 16 * 24 * 3600 * 1000).toISOString() },
    { id: "ann-5", title: "New Online Study Cabin Reservation Controls", content: "Members can book private study rooms and quiet review cabins through our system dashboard for up to 4 contiguous hours.", created_at: new Date(TODAY.getTime() - 13 * 24 * 3600 * 1000).toISOString() },
    { id: "ann-6", title: "Upgrade Completed: High-Speed Level 3 Wi-Fi Routers", content: "Modernized bandwidth backbones are running securely. Log in with your standard email credentials for unlimited access.", created_at: new Date(TODAY.getTime() - 10 * 24 * 3600 * 1000).toISOString() },
    { id: "ann-7", title: "Rare Manuscripts and Ancient Books Colloquium", content: "View museum-grade philosophical materials dating back to the late 17th century on our secure exhibition stands.", created_at: new Date(TODAY.getTime() - 7 * 24 * 3600 * 1000).toISOString() },
    { id: "ann-8", title: "Writer-in-Residence Strategy Workshops", content: "Meet renowned science editors for one-on-one reviews and strategy planning for your publications.", created_at: new Date(TODAY.getTime() - 5 * 24 * 3600 * 1000).toISOString() },
    { id: "ann-9", title: "SQL and Database Design Literacy Bootcamp", content: "Librarians will host an introduction covering relational tables, schemas, normalization, and JSON backups.", created_at: new Date(TODAY.getTime() - 3 * 24 * 3600 * 1000).toISOString() },
    { id: "ann-10", title: "Machine Learning and Neural Networks Book Club", content: "Discussing our latest AI arrival and comparing its predictions with deep human logic.", created_at: new Date(TODAY.getTime() - 1 * 24 * 3600 * 1000).toISOString() }
  ];

  const notifications: Notification[] = [];
  const NOTIF_TEMPLATES = [
    "Your borrow request has been successfully approved.",
    "Notification reminder: You have an outstanding late fee calculated on your profile.",
    "Bridges finalized: A library announcement has been published.",
    "Fine payment check-in: Received cash against loan overdue fees.",
    "Welcome to the smart library! Check out study cabins and research titles.",
    "Your loan extension request has been approved automatically.",
    "Book availability flag: Selected reading resource has been checked in.",
    "Librarian checked in a physical volume. Your record was safely closed.",
    "Reminder: Level 3 Study Rooms reservations are running live.",
    "Please drop by level 1 counter to verify outstanding invoices and check-ins."
  ];

  for (let i = 1; i <= 100; i++) {
    const mem = members[i % members.length];
    const crDate = new Date(TODAY.getTime() - (i % 25) * 24 * 3600 * 1000);
    notifications.push({
      id: `not-${i}`,
      user_id: mem.id,
      message: NOTIF_TEMPLATES[i % NOTIF_TEMPLATES.length],
      is_read: i % 4 === 0,
      created_at: crDate.toISOString()
    });
  }

  const activity_logs = generateMissingActivityLogs(users);

  const system_settings: SystemSetting[] = [
    { key: "library_name", value: "Smart Library System" },
    { key: "max_borrow_days", value: "14" },
    { key: "fine_per_day", value: "2.00" },
    { key: "enable_ai_assistant", value: "true" },
    { key: "currency", value: "$" },
    { key: "grace_period", value: "0" }
  ];

  const initialSchema: DatabaseSchema = {
    users,
    books,
    categories,
    borrow_requests,
    favorites: [],
    notifications,
    announcements,
    system_settings,
    activity_logs,
  };

  initialSchema.analytics = generateMissingAnalytics(initialSchema);
  return initialSchema;
};

const generateMissingActivityLogs = (users: User[]): any[] => {
  const activity_logs = [];
  const members = users.filter(u => u.role === "user");
  const admin = users.find(u => u.role === "admin") || users[0];
  const libs = users.filter(u => u.role === "librarian");

  const ADMIN_FEEDS = [
    { action: "imported books", details: "Uploaded catalog index of 100 comprehensive books" },
    { action: "created librarian", details: "Commissioned Michael Floor Manager as library staff" },
    { action: "updated fine settings", details: "Overnight rule updated: Fine rate set to $2.00/day" }
  ];
  const LIBRARIAN_FEEDS = [
    { action: "borrowed books", details: "Disbursed physical copy checkout to active student reader" },
    { action: "returned books", details: "Checked back physical resource copy to library catalog index" }
  ];
  const USER_FEEDS = [
    { action: "searched books", details: "Queried book categories for database and programming materials" },
    { action: "updated profile", details: "Amended emergency contact email details inside settings" }
  ];

  for (let i = 1; i <= 500; i++) {
    const actTime = new Date(Date.now() - (i % 30) * 24 * 3600 * 1000);
    const marker = i % 100;
    if (marker < 15 && admin) {
      const feed = ADMIN_FEEDS[i % ADMIN_FEEDS.length];
      activity_logs.push({
        id: `act-legacy-${i}`,
        user_id: admin.id,
        user_name: admin.full_name,
        user_email: admin.email,
        user_role: "admin",
        action: feed.action,
        details: feed.details,
        created_at: actTime.toISOString()
      });
    } else if (marker < 50 && libs.length > 0) {
      const lib = libs[i % libs.length];
      const feed = LIBRARIAN_FEEDS[i % LIBRARIAN_FEEDS.length];
      activity_logs.push({
        id: `act-legacy-${i}`,
        user_id: lib.id,
        user_name: lib.full_name,
        user_email: lib.email,
        user_role: "librarian",
        action: feed.action,
        details: feed.details,
        created_at: actTime.toISOString()
      });
    } else if (members.length > 0) {
      const mem = members[i % members.length];
      const feed = USER_FEEDS[i % USER_FEEDS.length];
      activity_logs.push({
        id: `act-legacy-${i}`,
        user_id: mem.id,
        user_name: mem.full_name,
        user_email: mem.email,
        user_role: "user",
        action: feed.action,
        details: feed.details,
        created_at: actTime.toISOString()
      });
    }
  }
  return activity_logs;
};

const generateMissingAnalytics = (dbData: DatabaseSchema): any => {
  const members = dbData.users.filter(u => u.role === "user");
  const libs = dbData.users.filter(u => u.role === "librarian");

  const ongoingCount = dbData.borrow_requests ? dbData.borrow_requests.filter(r => r.status === "borrowed").length : 25;
  const overdueCount = dbData.borrow_requests ? dbData.borrow_requests.filter(r => r.status === "overdue").length : 15;
  const returnedCount = dbData.borrow_requests ? dbData.borrow_requests.filter(r => r.status === "returned").length : 40;

  return {
    weekly_borrow_trends: [
      { week: "Week 1", "Borrows Count": 42, "Returns Count": 35, "Overdues Current": 4 },
      { week: "Week 2", "Borrows Count": 58, "Returns Count": 48, "Overdues Current": 5 },
      { week: "Week 3", "Borrows Count": 65, "Returns Count": 54, "Overdues Current": 8 },
      { week: "Week 4", "Borrows Count": 72, "Returns Count": 61, "Overdues Current": 12 },
      { week: "Week 5", "Borrows Count": 80, "Returns Count": 68, "Overdues Current": 15 },
      { week: "Current Week", "Borrows Count": ongoingCount + returnedCount, "Returns Count": returnedCount, "Overdues Current": overdueCount }
    ],
    monthly_borrow_trends: [
      { month: "Dec", "Borrows Count": 120, "Returns Count": 105, "Overdues Current": 12 },
      { month: "Jan", "Borrows Count": 145, "Returns Count": 130, "Overdues Current": 14 },
      { month: "Feb", "Borrows Count": 160, "Returns Count": 142, "Overdues Current": 18 },
      { month: "Mar", "Borrows Count": 185, "Returns Count": 170, "Overdues Current": 10 },
      { month: "Apr", "Borrows Count": 210, "Returns Count": 195, "Overdues Current": 8 },
      { month: "May", "Borrows Count": ongoingCount + returnedCount + overdueCount + 10, "Returns Count": returnedCount, "Overdues Current": overdueCount }
    ],
    fine_collection_trends: [
      { month: "Dec", collected: 154.00, outstanding: 45.00 },
      { month: "Jan", collected: 210.50, outstanding: 60.00 },
      { month: "Feb", collected: 236.00, outstanding: 84.50 },
      { month: "Mar", collected: 195.00, outstanding: 30.00 },
      { month: "Apr", collected: 140.00, outstanding: 24.00 },
      { month: "May", collected: 320.00, outstanding: 120.00 }
    ],
    category_popularity: [
      { name: "Computer Science", value: 35 },
      { name: "Artificial Intelligence", value: 25 },
      { name: "Data Science", value: 18 },
      { name: "Mathematics", value: 10 },
      { name: "Science", value: 5 },
      { name: "Other", value: 7 }
    ],
    most_active_members: members.slice(0, 5).map((m, idx) => ({
      name: m.full_name,
      email: m.email,
      borrows: 15 + idx,
      returns: 12 + idx
    })),
    most_active_librarians: libs.map((l, idx) => ({
      name: l.full_name,
      email: l.email,
      disbursements: 50 + idx * 10,
      returns_checked_in: 40 + idx * 15
    }))
  };
};

// ==========================================
// 5. ASYNC BACKGROUND SYNC QUEUE
// ==========================================

let isSyncing = false;
let pendingSync: DatabaseSchema | null = null;

async function processSyncQueue() {
  if (isSyncing) return;
  if (!pendingSync) return;

  isSyncing = true;
  const dataToSync = pendingSync;
  pendingSync = null;

  try {
    const prisma = getPrisma();

    // 1. SystemSettings
    if (dataToSync.system_settings) {
      for (const setting of dataToSync.system_settings) {
        await prisma.systemSetting.upsert({
          where: { key: setting.key },
          update: { value: setting.value },
          create: { key: setting.key, value: setting.value }
        });
      }
    }

    // 2. Categories
    if (dataToSync.categories) {
      const dbCats = await prisma.category.findMany();
      const memoryCatIds = new Set(dataToSync.categories.map(c => c.id));
      const catsToDelete = dbCats.filter(c => !memoryCatIds.has(c.id));
      if (catsToDelete.length > 0) {
        await prisma.category.deleteMany({
          where: { id: { in: catsToDelete.map(c => c.id) } }
        });
      }

      for (const cat of dataToSync.categories) {
        await prisma.category.upsert({
          where: { id: cat.id },
          update: { category_name: cat.category_name },
          create: { id: cat.id, category_name: cat.category_name }
        });
      }
    }

    // 3. Books
    if (dataToSync.books) {
      const dbBooks = await prisma.book.findMany();
      const memoryBookIds = new Set(dataToSync.books.map(b => b.id));
      const booksToDelete = dbBooks.filter(b => !memoryBookIds.has(b.id));
      if (booksToDelete.length > 0) {
        await prisma.book.deleteMany({
          where: { id: { in: booksToDelete.map(b => b.id) } }
        });
      }

      for (const book of dataToSync.books) {
        await prisma.book.upsert({
          where: { id: book.id },
          update: {
            title: book.title,
            author: book.author,
            category_id: book.category_id,
            quantity: book.quantity,
            image: book.image,
            description: book.description,
            floor: book.floor,
            row: book.row,
            shelf: book.shelf,
            position_code: book.position_code,
          },
          create: {
            id: book.id,
            title: book.title,
            author: book.author,
            category_id: book.category_id,
            quantity: book.quantity,
            image: book.image,
            description: book.description,
            floor: book.floor,
            row: book.row,
            shelf: book.shelf,
            position_code: book.position_code,
            created_at: new Date(book.created_at)
          }
        });
      }
    }

    // 4. Users
    if (dataToSync.users) {
      const dbUsers = await prisma.user.findMany();
      const memoryUserIds = new Set(dataToSync.users.map(u => u.id));
      const usersToDelete = dbUsers.filter(u => !memoryUserIds.has(u.id));
      if (usersToDelete.length > 0) {
        await prisma.user.deleteMany({
          where: { id: { in: usersToDelete.map(u => u.id) } }
        });
      }

      for (const user of dataToSync.users) {
        await prisma.user.upsert({
          where: { id: user.id },
          update: {
            full_name: user.full_name,
            email: user.email,
            password: user.password || "",
            role: user.role,
            status: user.status || "active"
          },
          create: {
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            password: user.password || "",
            role: user.role,
            status: user.status || "active",
            created_at: new Date(user.created_at)
          }
        });
      }
    }

    // 5. BorrowRequests
    if (dataToSync.borrow_requests) {
      const dbBorrows = await prisma.borrowRequest.findMany();
      const memoryBorrowIds = new Set(dataToSync.borrow_requests.map(r => r.id));
      const borrowsToDelete = dbBorrows.filter(r => !memoryBorrowIds.has(r.id));
      if (borrowsToDelete.length > 0) {
        await prisma.borrowRequest.deleteMany({
          where: { id: { in: borrowsToDelete.map(r => r.id) } }
        });
      }

      for (const r of dataToSync.borrow_requests) {
        await prisma.borrowRequest.upsert({
          where: { id: r.id },
          update: {
            user_id: r.user_id,
            book_id: r.book_id,
            borrow_date: r.borrow_date,
            return_date: r.return_date,
            due_date: r.due_date,
            actual_return_date: r.actual_return_date,
            overdue_days: r.overdue_days || 0,
            fine_amount: r.fine_amount || 0,
            fine_status: r.fine_status || "none",
            status: r.status
          },
          create: {
            id: r.id,
            user_id: r.user_id,
            book_id: r.book_id,
            borrow_date: r.borrow_date,
            return_date: r.return_date,
            due_date: r.due_date,
            actual_return_date: r.actual_return_date,
            overdue_days: r.overdue_days || 0,
            fine_amount: r.fine_amount || 0,
            fine_status: r.fine_status || "none",
            status: r.status,
            created_at: r.created_at ? new Date(r.created_at) : new Date()
          }
        });
      }
    }

    // 6. Favorites
    if (dataToSync.favorites) {
      const dbFavs = await prisma.favorite.findMany();
      const memoryFavIds = new Set(dataToSync.favorites.map(f => f.id));
      const favsToDelete = dbFavs.filter(f => !memoryFavIds.has(f.id));
      if (favsToDelete.length > 0) {
        await prisma.favorite.deleteMany({
          where: { id: { in: favsToDelete.map(f => f.id) } }
        });
      }

      for (const f of dataToSync.favorites) {
        await prisma.favorite.upsert({
          where: { id: f.id },
          update: {
            user_id: f.user_id,
            book_id: f.book_id
          },
          create: {
            id: f.id,
            user_id: f.user_id,
            book_id: f.book_id
          }
        });
      }
    }

    // 7. Notifications
    if (dataToSync.notifications) {
      const dbNotifs = await prisma.notification.findMany();
      const memoryNotifIds = new Set(dataToSync.notifications.map(n => n.id));
      const notifsToDelete = dbNotifs.filter(n => !memoryNotifIds.has(n.id));
      if (notifsToDelete.length > 0) {
        await prisma.notification.deleteMany({
          where: { id: { in: notifsToDelete.map(n => n.id) } }
        });
      }

      for (const n of dataToSync.notifications) {
        await prisma.notification.upsert({
          where: { id: n.id },
          update: {
            user_id: n.user_id,
            message: n.message,
            is_read: n.is_read
          },
          create: {
            id: n.id,
            user_id: n.user_id,
            message: n.message,
            is_read: n.is_read,
            created_at: new Date(n.created_at)
          }
        });
      }
    }

    // 8. Announcements
    if (dataToSync.announcements) {
      const dbAnns = await prisma.announcement.findMany();
      const memoryAnnIds = new Set(dataToSync.announcements.map(a => a.id));
      const annsToDelete = dbAnns.filter(a => !memoryAnnIds.has(a.id));
      if (annsToDelete.length > 0) {
        await prisma.announcement.deleteMany({
          where: { id: { in: annsToDelete.map(a => a.id) } }
        });
      }

      for (const a of dataToSync.announcements) {
        await prisma.announcement.upsert({
          where: { id: a.id },
          update: {
            title: a.title,
            content: a.content
          },
          create: {
            id: a.id,
            title: a.title,
            content: a.content,
            created_at: new Date(a.created_at)
          }
        });
      }
    }

    // 9. ActivityLogs (Appends Only)
    if (dataToSync.activity_logs) {
      const dbLogs = await prisma.activityLog.findMany();
      const dbLogIds = new Set(dbLogs.map(l => l.id));
      const newLogs = dataToSync.activity_logs.filter(l => !dbLogIds.has(l.id));
      
      for (const log of newLogs) {
        await prisma.activityLog.create({
          data: {
            id: log.id,
            user_id: log.user_id,
            user_name: log.user_name,
            user_email: log.user_email,
            user_role: log.user_role,
            action: log.action,
            details: log.details,
            created_at: new Date(log.created_at)
          }
        });
      }
    }

    console.log("[Database] Prisma PostgreSQL replication complete.");
  } catch (e) {
    console.error("[Database] Prisma background replication failure:", e);
  } finally {
    isSyncing = false;
    setTimeout(processSyncQueue, 100);
  }
}

// ==========================================
// 6. DATABASE WORKFLOW EXPORTS (MAIN LAYER)
// ==========================================

export class Database {
  private static initPromise: Promise<void> | null = null;
  private static cache: DatabaseSchema = {
    users: [],
    books: [],
    categories: [],
    borrow_requests: [],
    favorites: [],
    notifications: [],
    announcements: [],
    system_settings: [],
    activity_logs: [],
    analytics: null
  };

  public static async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const dbUrl = process.env.DATABASE_URL;
        if (!dbUrl) {
          console.warn("[Database] DATABASE_URL is not set. Operating in resilient in-memory offline fallback mode.");
          this.cache = generateFullDemoData();
          return;
        }

        const prisma = getPrisma();

        // Check if our tables exist and already hold records
        let userCount = 0;
        let dbConnectionOk = false;
        try {
          userCount = await prisma.user.count();
          dbConnectionOk = true;
        } catch (dbErr) {
          console.warn("[Database] Supabase Postgres tables are not constructed yet or connection failed. Falling back to in-memory demo data.");
          this.cache = generateFullDemoData();
          return;
        }

        const dbDir = path.join(process.cwd(), "server", "data");
        const dbFile = path.join(dbDir, "db.json");
        const localJsonExists = fs.existsSync(dbFile);

        // IMPORTANT FIX: Always seed if users table is empty.
        // This handles fresh deploys, re-deploys where DB was wiped, or first-time Supabase setup.
        if (userCount === 0) {
          console.log("[Database] No users found in database. Seeding initial data...");
          let seedData: DatabaseSchema;

          if (localJsonExists) {
            console.log("[Database] Found local db.json. Migrating filesystem data to Supabase...");
            try {
              const raw = fs.readFileSync(dbFile, "utf8");
              const parsed = JSON.parse(raw) as DatabaseSchema;
              // Validate the parsed data has users before using it
              if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
                seedData = parsed;
                console.log(`[Database] Loaded ${parsed.users.length} users from local db.json for migration.`);
              } else {
                console.warn("[Database] Local db.json has no users. Using default demo seed instead.");
                seedData = generateFullDemoData();
              }
            } catch (err) {
              console.error("[Database] Corrupt db.json, reverting to default seeds.");
              seedData = generateFullDemoData();
            }
          } else {
            console.log("[Database] Applying fresh default seed data...");
            seedData = generateFullDemoData();
          }

          await this.seedToPrisma(seedData);
          console.log("[Database] Seed complete.");

          // Archive db.json after successful migration
          if (localJsonExists) {
            try {
              const backupFile = path.join(dbDir, "db.json.migrated");
              fs.renameSync(dbFile, backupFile);
              console.log("[Database] Renamed db.json to db.json.migrated after successful migration.");
            } catch (fError) {
              console.error("[Database] Failed to rename JSON database file:", fError);
            }
          }
        } else {
          console.log(`[Database] Found ${userCount} existing users in database. Loading records...`);

          // Clean up legacy db.json if it still exists
          if (localJsonExists) {
            try {
              fs.renameSync(dbFile, path.join(dbDir, "db.json.migrated"));
              console.log("[Database] Cleaned up legacy db.json.");
            } catch (e) {}
          }
        }

        // Load all data from Prisma into in-memory cache
        await this.loadFromPrisma();

      } catch (err) {
        console.error("[Database] Failed to bootstrap database:", err);
        // IMPORTANT: Fall back to demo data so the app is always usable
        console.warn("[Database] Falling back to in-memory demo data due to error.");
        this.cache = generateFullDemoData();
      }
    })();

    return this.initPromise;
  }

  private static async seedToPrisma(data: DatabaseSchema): Promise<void> {
    const prisma = getPrisma();

    // 1. System Settings
    if (data.system_settings) {
      for (const s of data.system_settings) {
        await prisma.systemSetting.upsert({
          where: { key: s.key },
          update: { value: s.value },
          create: { key: s.key, value: s.value }
        });
      }
    }

    // 2. Categories
    if (data.categories) {
      for (const c of data.categories) {
        await prisma.category.upsert({
          where: { id: c.id },
          update: { category_name: c.category_name },
          create: { id: c.id, category_name: c.category_name }
        });
      }
    }

    // 3. Books
    if (data.books) {
      for (const b of data.books) {
        await prisma.book.upsert({
          where: { id: b.id },
          update: {
            title: b.title,
            author: b.author,
            category_id: b.category_id,
            quantity: b.quantity,
            image: b.image,
            description: b.description,
            floor: b.floor || "",
            row: b.row || "",
            shelf: b.shelf || "",
            position_code: b.position_code || ""
          },
          create: {
            id: b.id,
            title: b.title,
            author: b.author,
            category_id: b.category_id,
            quantity: b.quantity,
            image: b.image,
            description: b.description,
            floor: b.floor || "",
            row: b.row || "",
            shelf: b.shelf || "",
            position_code: b.position_code || "",
            created_at: new Date(b.created_at)
          }
        });
      }
    }

    // 4. Users
    if (data.users) {
      for (const u of data.users) {
        await prisma.user.upsert({
          where: { id: u.id },
          update: {
            full_name: u.full_name,
            email: u.email,
            password: u.password || "",
            role: u.role,
            status: u.status || "active"
          },
          create: {
            id: u.id,
            full_name: u.full_name,
            email: u.email,
            password: u.password || "",
            role: u.role,
            status: u.status || "active",
            created_at: new Date(u.created_at)
          }
        });
      }
    }

    // 5. BorrowRequests
    if (data.borrow_requests) {
      for (const r of data.borrow_requests) {
        await prisma.borrowRequest.upsert({
          where: { id: r.id },
          update: {
            user_id: r.user_id,
            book_id: r.book_id,
            borrow_date: r.borrow_date,
            return_date: r.return_date,
            due_date: r.due_date || "",
            actual_return_date: r.actual_return_date || "",
            overdue_days: r.overdue_days || 0,
            fine_amount: r.fine_amount || 0,
            fine_status: r.fine_status || "none",
            status: r.status
          },
          create: {
            id: r.id,
            user_id: r.user_id,
            book_id: r.book_id,
            borrow_date: r.borrow_date,
            return_date: r.return_date,
            due_date: r.due_date || "",
            actual_return_date: r.actual_return_date || "",
            overdue_days: r.overdue_days || 0,
            fine_amount: r.fine_amount || 0,
            fine_status: r.fine_status || "none",
            status: r.status,
            created_at: r.created_at ? new Date(r.created_at) : new Date()
          }
        });
      }
    }

    // 6. Favorites
    if (data.favorites) {
      for (const f of data.favorites) {
        await prisma.favorite.upsert({
          where: { id: f.id },
          update: {
            user_id: f.user_id,
            book_id: f.book_id
          },
          create: {
            id: f.id,
            user_id: f.user_id,
            book_id: f.book_id
          }
        });
      }
    }

    // 7. Notifications
    if (data.notifications) {
      for (const n of data.notifications) {
        await prisma.notification.upsert({
          where: { id: n.id },
          update: {
            user_id: n.user_id,
            message: n.message,
            is_read: n.is_read
          },
          create: {
            id: n.id,
            user_id: n.user_id,
            message: n.message,
            is_read: n.is_read,
            created_at: new Date(n.created_at)
          }
        });
      }
    }

    // 8. Announcements
    if (data.announcements) {
      for (const a of data.announcements) {
        await prisma.announcement.upsert({
          where: { id: a.id },
          update: {
            title: a.title,
            content: a.content
          },
          create: {
            id: a.id,
            title: a.title,
            content: a.content,
            created_at: new Date(a.created_at)
          }
        });
      }
    }

    // 9. ActivityLogs
    if (data.activity_logs) {
      for (const log of data.activity_logs) {
        await prisma.activityLog.upsert({
          where: { id: log.id },
          update: {
            user_id: log.user_id,
            user_name: log.user_name,
            user_email: log.user_email,
            user_role: log.user_role,
            action: log.action,
            details: log.details
          },
          create: {
            id: log.id,
            user_id: log.user_id,
            user_name: log.user_name,
            user_email: log.user_email,
            user_role: log.user_role,
            action: log.action,
            details: log.details,
            created_at: new Date(log.created_at)
          }
        });
      }
    }
  }

  public static async loadFromPrisma(): Promise<void> {
    try {
      const prisma = getPrisma();
      const [users, books, categories, borrows, favs, notifs, anns, settings, logs] = await Promise.all([
        prisma.user.findMany(),
        prisma.book.findMany(),
        prisma.category.findMany(),
        prisma.borrowRequest.findMany(),
        prisma.favorite.findMany(),
        prisma.notification.findMany(),
        prisma.announcement.findMany(),
        prisma.systemSetting.findMany(),
        prisma.activityLog.findMany({
          orderBy: { created_at: "desc" }
        })
      ]);

      this.cache = {
        users: users.map(u => ({
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          password: u.password,
          role: u.role as any,
          created_at: u.created_at.toISOString(),
          status: u.status as any
        })),
        books: books.map(b => ({
          id: b.id,
          title: b.title,
          author: b.author,
          category_id: b.category_id,
          quantity: b.quantity,
          image: b.image,
          description: b.description,
          created_at: b.created_at.toISOString(),
          floor: b.floor || "",
          row: b.row || "",
          shelf: b.shelf || "",
          position_code: b.position_code || ""
        })),
        categories: categories.map(c => ({
          id: c.id,
          category_name: c.category_name
        })),
        borrow_requests: borrows.map(r => ({
          id: r.id,
          user_id: r.user_id,
          book_id: r.book_id,
          borrow_date: r.borrow_date,
          return_date: r.return_date,
          due_date: r.due_date || "",
          actual_return_date: r.actual_return_date || "",
          overdue_days: r.overdue_days,
          fine_amount: r.fine_amount,
          fine_status: r.fine_status as any,
          status: r.status as any,
          created_at: r.created_at.toISOString()
        })),
        favorites: favs.map(f => ({
          id: f.id,
          user_id: f.user_id,
          book_id: f.book_id
        })),
        notifications: notifs.map(n => ({
          id: n.id,
          user_id: n.user_id,
          message: n.message,
          is_read: n.is_read,
          created_at: n.created_at.toISOString()
        })),
        announcements: anns.map(a => ({
          id: a.id,
          title: a.title,
          content: a.content,
          created_at: a.created_at.toISOString()
        })),
        system_settings: settings.map(s => ({
          key: s.key,
          value: s.value
        })),
        activity_logs: logs.map(l => ({
          id: l.id,
          user_id: l.user_id,
          user_name: l.user_name,
          user_email: l.user_email,
          user_role: l.user_role,
          action: l.action,
          details: l.details,
          created_at: l.created_at.toISOString()
        })),
        analytics: null
      };

      this.cache.analytics = generateMissingAnalytics(this.cache);
      console.log(`[Database Cache] Refreshed successfully. Fetched ${this.cache.books.length} publications.`);
    } catch (err) {
      console.error("[Database] Prisma read pool error:", err);
    }
  }

  public static read(): DatabaseSchema {
    return this.cache;
  }

  public static write(schema: DatabaseSchema): void {
    // Update internal synchronous copy
    this.cache = schema;
    
    // Set for non-blocking task replication
    pendingSync = schema;
    processSyncQueue();
  }

  public static getSQLDump(): string {
    const data = this.read();
    let sql = `-- SMART LIBRARY MANAGEMENT SYSTEM SQL DUMP\n`;
    sql += `-- Generated on ${new Date().toISOString()}\n\n`;
    return sql;
  }
}
