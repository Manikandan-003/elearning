// Adds demo instructors, students, courses, lessons, enrollments and progress.
// Safe to run more than once: anything that already exists is skipped.
// Every demo account uses the password: password123
require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const INSTRUCTORS = [
  ['Demo Instructor', 'instructor@demo.com'],
  ['Dr. Priya Raman', 'priya.raman@learnhub.com'],
  ['Marcus Lee', 'marcus.lee@learnhub.com'],
  ['Sofia Alvarez', 'sofia.alvarez@learnhub.com']
];

const STUDENTS = [
  ['Demo Student', 'student@demo.com'],
  ['Aarav Patel', 'aarav.patel@mail.com'],
  ['Emily Johnson', 'emily.johnson@mail.com'],
  ['Liam Chen', 'liam.chen@mail.com'],
  ['Fatima Khan', 'fatima.khan@mail.com'],
  ['Noah Williams', 'noah.williams@mail.com'],
  ['Sara Ahmed', 'sara.ahmed@mail.com'],
  ['Daniel Garcia', 'daniel.garcia@mail.com'],
  ['Olivia Brown', 'olivia.brown@mail.com']
];

// [instructor email, title, description, [[lesson title, lesson text], ...]]
const COURSES = [
  ['instructor@demo.com', 'Intro to Web Development',
   'Learn the basics of HTML, CSS and JavaScript from scratch.', [
    ['What is HTML?', 'HTML is the language that gives a web page its structure.'],
    ['Styling with CSS', 'CSS controls colours, fonts and layout.'],
    ['Adding behaviour with JavaScript', 'JavaScript makes pages interactive.']
  ]],
  ['instructor@demo.com', 'JavaScript Essentials',
   'Variables, functions, arrays and the DOM: everything you need to start building interactive pages.', [
    ['Variables and data types', 'Use let and const to store numbers, text and true/false values. JavaScript figures out the type for you, but it pays to know the difference between a string, a number and a boolean.'],
    ['Functions', 'A function is a reusable block of code. You give it inputs (parameters) and it can give back a result with return. Arrow functions are a shorter way to write them.'],
    ['Arrays and loops', 'Arrays hold lists of values. Use for...of, map and filter to go through them and build new lists without repeating yourself.'],
    ['Working with the DOM', 'The DOM is the browser\'s live model of your page. With document.querySelector you can find an element, change its text, and react when a user clicks it.'],
    ['Fetching data from a server', 'The fetch function asks a server for data and returns a promise. Use async and await to wait for the answer and then show it on the page.']
  ]],
  ['priya.raman@learnhub.com', 'Python for Beginners',
   'Start programming with Python: simple syntax, real examples, and small projects you can finish in an evening.', [
    ['Installing Python and running your first program', 'Download Python from python.org, open a terminal and run python --version. Then create hello.py containing print("Hello, world!") and run it.'],
    ['Variables, numbers and strings', 'Python variables need no type declaration. Practise with arithmetic, f-strings for formatting text, and the input function to ask the user a question.'],
    ['Making decisions with if statements', 'Use if, elif and else to run different code depending on a condition. Indentation is how Python knows which lines belong together.'],
    ['Lists, dictionaries and loops', 'Lists keep ordered items and dictionaries keep key and value pairs. A for loop lets you process every item without writing the same line again and again.'],
    ['Writing your own functions', 'Wrap code in def to make it reusable. Good functions do one job, have a clear name, and return a value instead of printing it.']
  ]],
  ['priya.raman@learnhub.com', 'Data Analysis with SQL',
   'Ask questions of real data using SELECT, JOIN and GROUP BY. No prior database experience needed.', [
    ['What is a database?', 'A relational database stores information in tables made of rows and columns. SQL is the language you use to ask the database questions.'],
    ['Reading data with SELECT', 'SELECT chooses columns, FROM chooses the table and WHERE filters rows. Add ORDER BY to sort and LIMIT to keep only the first few results.'],
    ['Summarising with GROUP BY', 'COUNT, SUM, AVG, MIN and MAX turn many rows into one number. GROUP BY lets you get one summary per category, such as sales per month.'],
    ['Combining tables with JOIN', 'A JOIN connects rows from two tables that share a value, for example customers and their orders. INNER JOIN keeps matches only, LEFT JOIN keeps every row from the first table.'],
    ['Cleaning and presenting results', 'Use aliases, CASE expressions and date functions to make results readable, then export them to a spreadsheet or chart.']
  ]],
  ['priya.raman@learnhub.com', 'Introduction to Data Science',
   'A friendly tour of how data becomes decisions: collecting, cleaning, exploring and communicating.', [
    ['The data science workflow', 'Most projects follow the same loop: ask a question, collect data, clean it, explore it, build a model or chart, and share what you learned.'],
    ['Cleaning messy data', 'Real data has missing values, duplicates and typos. Spend time here, because every later step depends on it.'],
    ['Exploring with charts', 'Histograms show how values are spread, scatter plots show relationships and bar charts compare groups. Always label your axes.'],
    ['Telling the story', 'A good analysis ends with a clear message. Lead with the answer, show one or two supporting charts, and say what you would do next.']
  ]],
  ['marcus.lee@learnhub.com', 'Digital Marketing Essentials',
   'Understand the channels, metrics and habits behind successful online marketing campaigns.', [
    ['How online marketing works', 'Customers meet your brand through search, social media, email and ads. Each channel has a different cost and a different kind of audience.'],
    ['Know your audience', 'Describe your ideal customer in detail: who they are, what they need and where they spend time online. Everything else is built on this.'],
    ['Search and content marketing', 'People search when they have a problem. Helpful articles and videos that answer those problems bring visitors to you for free over time.'],
    ['Email and social media', 'Email reaches people who already know you; social media helps new people discover you. Keep a regular schedule and a consistent voice.'],
    ['Measuring what matters', 'Track reach, clicks, sign-ups and sales. Compare campaigns, keep what works and stop what does not.']
  ]],
  ['marcus.lee@learnhub.com', 'Graphic Design Basics',
   'Layout, colour and typography principles that make anything you design look professional.', [
    ['The building blocks of design', 'Line, shape, colour, texture and space are the raw materials of every design. Good designers choose them on purpose.'],
    ['Colour theory', 'The colour wheel helps you pick palettes that work together. Start with one main colour, add a partner and keep the rest neutral.'],
    ['Typography', 'Pick one font for headings and one for body text. Size, weight and spacing guide the eye and decide what gets read first.'],
    ['Layout and alignment', 'Use a grid, leave generous white space and align related items. A clean layout is often the difference between amateur and professional.']
  ]],
  ['sofia.alvarez@learnhub.com', 'Public Speaking with Confidence',
   'Overcome nerves, structure your message and deliver talks people remember.', [
    ['Understanding speaking anxiety', 'Nerves are normal and can be turned into energy. Slow breathing and good preparation lower anxiety more than anything else.'],
    ['Structuring your talk', 'Open with a hook, make no more than three main points and close with a clear call to action. People remember beginnings and endings best.'],
    ['Voice and body language', 'Vary your pace and volume, pause on purpose, stand steady and use open gestures. Practise out loud, not just in your head.'],
    ['Handling questions', 'Listen to the whole question, repeat it, answer briefly and honestly. It is fine to say you will find out and follow up.']
  ]],
  ['sofia.alvarez@learnhub.com', 'Project Management Fundamentals',
   'Plan, run and finish projects on time with simple, proven tools and habits.', [
    ['What is a project?', 'A project has a start, an end and a specific goal. This is what separates it from everyday ongoing work.'],
    ['Defining scope and goals', 'Write down what is in and what is out. Clear goals and a shared definition of "done" prevent most arguments later.'],
    ['Planning tasks and timelines', 'Break the work into small tasks, estimate each one and put them in order. A simple Gantt chart or task board is enough for most teams.'],
    ['Managing risks and communication', 'List what could go wrong, decide how you would respond and keep everyone informed with short regular updates.'],
    ['Closing and learning', 'Finish properly: confirm the goal was met, thank the team and write down what went well and what to improve next time.']
  ]]
];

// YouTube video per course, keyed by lesson position. Found via YouTube search.
const VIDEOS = {
  'Intro to Web Development': { 1: '916GWv2Qs08', 2: 'mU6anWqZJcc', 3: 'PkZNo7MFNFg' },
  'JavaScript Essentials': { 1: 'PkZNo7MFNFg', 4: 'zJSY8tbf_ys' },
  'Python for Beginners': { 1: '_uQrJ0TkZlc', 2: 'kqtD5dpn9C8', 4: 'rfscVS0vtbw' },
  'Data Analysis with SQL': { 1: 'HXV3zeQKqGY', 2: '7S_tz1z_5bA' },
  'Introduction to Data Science': { 1: 'ua-CiDNNj30', 3: 'S4wbksLVIVI' },
  'Digital Marketing Essentials': { 1: 'G6DmDqYLWL8', 3: 'mLe7qWYwRU4' },
  'Graphic Design Basics': { 1: 'srbrw4HRo6o', 4: 'bGJX9qT9hmk' },
  'Public Speaking with Confidence': { 1: 'Ns_z4wEtdRM', 3: 'eIho2S0ZahI' },
  'Project Management Fundamentals': { 1: 'OyrKGopOGpQ', 3: 'FIEl7S3GwDQ' }
};

// [student email, course title, number of lessons completed]
const ENROLLMENTS = [
  ['student@demo.com', 'Intro to Web Development', 1],
  ['student@demo.com', 'Python for Beginners', 3],
  ['aarav.patel@mail.com', 'Intro to Web Development', 3],
  ['aarav.patel@mail.com', 'JavaScript Essentials', 4],
  ['aarav.patel@mail.com', 'Data Analysis with SQL', 1],
  ['emily.johnson@mail.com', 'Python for Beginners', 5],
  ['emily.johnson@mail.com', 'Introduction to Data Science', 2],
  ['emily.johnson@mail.com', 'Public Speaking with Confidence', 4],
  ['liam.chen@mail.com', 'JavaScript Essentials', 2],
  ['liam.chen@mail.com', 'Intro to Web Development', 2],
  ['liam.chen@mail.com', 'Graphic Design Basics', 0],
  ['fatima.khan@mail.com', 'Digital Marketing Essentials', 5],
  ['fatima.khan@mail.com', 'Graphic Design Basics', 3],
  ['fatima.khan@mail.com', 'Project Management Fundamentals', 1],
  ['noah.williams@mail.com', 'Data Analysis with SQL', 4],
  ['noah.williams@mail.com', 'Python for Beginners', 2],
  ['noah.williams@mail.com', 'Introduction to Data Science', 4],
  ['sara.ahmed@mail.com', 'Project Management Fundamentals', 5],
  ['sara.ahmed@mail.com', 'Public Speaking with Confidence', 1],
  ['sara.ahmed@mail.com', 'Digital Marketing Essentials', 2],
  ['daniel.garcia@mail.com', 'JavaScript Essentials', 5],
  ['daniel.garcia@mail.com', 'Python for Beginners', 1],
  ['olivia.brown@mail.com', 'Graphic Design Basics', 4],
  ['olivia.brown@mail.com', 'Intro to Web Development', 1],
  ['olivia.brown@mail.com', 'Digital Marketing Essentials', 3]
];

async function seed(conn) {
  const hash = await bcrypt.hash('password123', 10);
  const userId = {};
  const courseId = {};
  const added = { users: 0, courses: 0, lessons: 0, enrollments: 0, progress: 0 };

  for (const [list, role] of [[INSTRUCTORS, 'instructor'], [STUDENTS, 'student']]) {
    for (const [name, email] of list) {
      const [rows] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
      if (rows.length) { userId[email] = rows[0].id; continue; }
      const [r] = await conn.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)', [name, email, hash, role]);
      userId[email] = r.insertId;
      added.users++;
    }
  }

  for (const [email, title, description, lessons] of COURSES) {
    const [rows] = await conn.query('SELECT id FROM courses WHERE title = ? AND instructor_id = ?', [title, userId[email]]);
    if (rows.length) { courseId[title] = rows[0].id; continue; }
    const [r] = await conn.query(
      'INSERT INTO courses (instructor_id, title, description) VALUES (?,?,?)', [userId[email], title, description]);
    courseId[title] = r.insertId;
    added.courses++;
    for (let i = 0; i < lessons.length; i++) {
      await conn.query(
        'INSERT INTO lessons (course_id, title, content, position) VALUES (?,?,?,?)',
        [r.insertId, lessons[i][0], lessons[i][1], i + 1]);
      added.lessons++;
    }
  }

  for (const [title, byPosition] of Object.entries(VIDEOS)) {
    for (const [position, ytId] of Object.entries(byPosition)) {
      await conn.query(
        `UPDATE lessons SET video_url = ? WHERE course_id = ? AND position = ?
         AND (video_url IS NULL OR video_url = '')`,
        [`https://www.youtube.com/watch?v=${ytId}`, courseId[title], position]);
    }
  }

  for (const [email, title, done] of ENROLLMENTS) {
    const [en] = await conn.query(
      'INSERT IGNORE INTO enrollments (student_id, course_id) VALUES (?,?)', [userId[email], courseId[title]]);
    added.enrollments += en.affectedRows;
    const [lessons] = await conn.query(
      'SELECT id FROM lessons WHERE course_id = ? ORDER BY position, id LIMIT ?', [courseId[title], done]);
    for (const l of lessons) {
      const [p] = await conn.query(
        'INSERT IGNORE INTO lesson_progress (student_id, lesson_id) VALUES (?,?)', [userId[email], l.id]);
      added.progress += p.affectedRows;
    }
  }
  return added;
}

module.exports = seed;

if (require.main === module) {
  (async () => {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'elearning'
    });
    const added = await seed(conn);
    console.log('Seed data added:', added);
    console.log('All demo accounts use the password: password123');
    await conn.end();
  })().catch(e => { console.error('Seeding failed:', e.message); process.exit(1); });
}
