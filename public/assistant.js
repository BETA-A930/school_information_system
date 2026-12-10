(() => {
  const panel = document.querySelector("#assistant");
  const launch = document.querySelector("#assistantLaunch");
  const close = document.querySelector("#assistantClose");
  const chat = document.querySelector("#chat");
  const form = document.querySelector("#chatForm");
  const input = document.querySelector("#question");
  if (!panel || !launch || !chat || !form || !input) return;

  const destinations = [
    { name: "Overview", terms: ["home", "dashboard", "overview"] },
    { name: "My classes", terms: ["class", "classes", "course", "courses", "subject"] },
    { name: "Assignments", terms: ["assignment", "assignments", "homework", "due", "task"] },
    { name: "Attendance", terms: ["attendance", "absent", "absence", "present"] },
    { name: "Grades", terms: ["grade", "grades", "gpa", "marks", "results", "score"] },
    { name: "Schedule", terms: ["schedule", "timetable", "calendar", "exam", "exams", "when"] },
    { name: "Directory", terms: ["directory", "teacher", "teachers", "staff", "contact"] },
    { name: "Resources", terms: ["resource", "resources", "library", "support", "help"] },
  ];

  function addMessage(text, kind) {
    const message = document.createElement("div");
    message.className = `message${kind === "user" ? " user" : ""}`;
    message.textContent = text;
    chat.append(message);
    chat.scrollTop = chat.scrollHeight;
  }

  function goTo(section) {
    const button = [...document.querySelectorAll("[data-section]")].find((item) => item.dataset.section === section);
    if (!button) return false;
    button.click();
    button.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return true;
  }

  function answer(rawQuestion) {
    const question = rawQuestion.toLowerCase();
    if (/\b(hi|hello|hey|good morning|good afternoon)\b/.test(question)) {
      return "Hello! Ask me where to find grades, assignments, classes, attendance, your schedule, or school resources.";
    }
    if (/\b(password|passcode|log ?in|sign ?in|account locked)\b/.test(question)) {
      return "For password resets or sign-in trouble, contact your school administrator using the official support channel. Please don't send passwords or verification codes here.";
    }
    if (/\b(gpa|grade|grades|marks|results|score)\b/.test(question)) {
      goTo("Grades");
      return "I selected Grades in the navigation. Open that section to view your grades. I can't see or retrieve individual student records in this guide.";
    }
    if (/\b(assignment|assignments|homework|due date|due dates)\b/.test(question)) {
      goTo("Assignments");
      return "I selected Assignments. Open that section to check your coursework and due dates.";
    }
    if (/\b(attendance|absent|absence|present)\b/.test(question)) {
      goTo("Attendance");
      return "I selected Attendance. Open that section for attendance information.";
    }
    if (/\b(class|classes|course|courses|subject)\b/.test(question)) {
      goTo("My classes");
      return "I selected My classes. Open that section to find your courses.";
    }
    if (/\b(schedule|timetable|calendar|exam|exams)\b/.test(question)) {
      goTo("Schedule");
      return "I selected Schedule. Check that section for your timetable and exam dates.";
    }
    if (/\b(teacher|teachers|staff|directory|contact)\b/.test(question)) {
      goTo("Directory");
      return "I selected Directory. Open it to look for school staff and contact information.";
    }
    if (/\b(resource|resources|library|support|help)\b/.test(question)) {
      goTo("Resources");
      return "I selected Resources. For account or records problems, contact your school administrator.";
    }
    if (/\b(notice|notices|announcement|announcements|news)\b/.test(question)) {
      document.querySelector("#school-notices")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return "School notices are on the dashboard. I scrolled to that section; use the search box at the top to filter notices.";
    }
    return "I can help navigate to My classes, Assignments, Attendance, Grades, Schedule, Directory, or Resources. Try asking ‘Where are my grades?’ For questions about school policies or personal records, check with your school office.";
  }

  function submit(text) {
    const question = text.trim();
    if (!question) return;
    addMessage(question, "user");
    addMessage(answer(question), "assistant");
  }

  launch.addEventListener("click", () => {
    const open = panel.classList.toggle("open");
    launch.setAttribute("aria-expanded", String(open));
    if (open) input.focus();
  });
  close.addEventListener("click", () => {
    panel.classList.remove("open");
    launch.setAttribute("aria-expanded", "false");
    launch.focus();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submit(input.value);
    input.value = "";
    input.focus();
  });
  document.querySelectorAll(".suggestions button").forEach((button) => {
    button.addEventListener("click", () => submit(button.textContent));
  });
  document.querySelectorAll("nav button, .quick button, .heading [data-section]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-section]").forEach((item) => item.classList.toggle("active", item === button));
    });
  });
  const noticeSearch = document.querySelector("#noticeSearch");
  noticeSearch?.addEventListener("input", () => {
    const query = noticeSearch.value.trim().toLowerCase();
    document.querySelectorAll(".notice").forEach((notice) => {
      notice.hidden = query && !`${notice.dataset.search} ${notice.textContent}`.toLowerCase().includes(query);
    });
  });
})();
