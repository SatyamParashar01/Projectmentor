import "./home.css";
import Lenis from "lenis";
import { HERO_HTML, REST_HTML } from "./homeHtml";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Briefcase,
  CalendarCheck,
  Armchair,
  Bookmark,
  CalendarDays,
  Handshake,
  Check,
  ChevronDown,
  GraduationCap,
  Clock,
  Compass,
  Layers3,
  Lightbulb,
  Linkedin,
  LoaderCircle,
  MapPin,
  Menu,
  MessageSquareQuote,
  Search,
  Send,
  Star,
  Timer,
  Users,
  X,
} from "lucide-react";

type JsonRecord = Record<string, unknown>;

type Feedback = { id: string; author: string; text: string; rating: number; date: string; project: string };

type Mentor = {
  id: string;
  name: string;
  photo: string;
  designation: string;
  company: string;
  qualification: string;
  experience: string;
  location: string;
  linkedin: string;
  mode: string;
  bio: string;
  expertise: string[];
  helpAreas: string[];
  verified: boolean;
  feedback: Feedback[];
  raw: JsonRecord;
};

type Project = {
  id: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  mode: string;
  image: string;
  startDate: string;
  fee: string;
  seats: string;
  duration: string;
  weeklyCommitment: string;
  deadline: string;
  mentorId: string;
  mentorName: string;
  mentorVerified: boolean;
  highlights: string[];
  skills: string[];
  eligibility: string[];
  curriculum: string[];
  theory: number;
  handsOn: number;
  raw: JsonRecord;
};

type TabName = "Overview" | "What you'll learn" | "Eligibility" | "Weekly Curriculum";

const PROJECTS_ENDPOINT = "/api/v1/public/mentor-mentee/projects";
const MENTORS_ENDPOINT = "/api/v1/mentors/public";
const HERO_SLIDES = [
  { badge: "Verified Mentors", title: "Build a real project with a mentor in 12 weeks.", body: "A focused program for students who want to explore a serious question, learn through doing, and complete a meaningful project with individual mentor guidance.", image: "hero-1.jpg", flip: false, facts: ["12 weeks", "Weekly mentor guidance", "Real-world projects"], secondary: true },
  { badge: "Verified Profiles", title: "Great minds deserve great mentors.", body: "Connect with curious young learners, guide real world projects, and help students turn their ideas into meaningful achievements.", image: "hero-2.jpg", flip: true, facts: ["Empowering student inquiry, design, and innovation worldwide."], secondary: false },
];

const record = (value: unknown): JsonRecord =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};

const firstValue = (source: JsonRecord, keys: string[]): unknown => {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
};

const text = (value: unknown, fallback = ""): string => {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return fallback;
};

const strings = (value: unknown): string[] => {
  if (typeof value === "string") return value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item : text(firstValue(record(item), ["title", "name", "label", "text"]))))
    .filter(Boolean);
};

const findArray = (payload: unknown): JsonRecord[] => {
  if (Array.isArray(payload)) return payload.map(record);
  const source = record(payload);
  for (const key of ["data", "results", "projects", "mentors", "items", "content"]) {
    const value = source[key];
    if (Array.isArray(value)) return value.map(record);
    if (value && typeof value === "object") {
      const nested = findArray(value);
      if (nested.length > 0) return nested;
    }
  }
  return [];
};

const formatDate = (value: unknown): string => {
  if (!value) return "";
  const raw = String(value);
  if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(raw)) return raw;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return text(value);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
};

const unique = (items: string[]): string[] => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// Maps one record from GET /api/v1/mentors/public. Nothing is invented: a field the API does not send stays empty.
const normalizeFeedback = (value: unknown): Feedback[] => {
  if (!Array.isArray(value)) return [];
  return value.map((item, index) => {
    const source = record(item);
    const rating = Number(firstValue(source, ["rating", "stars", "score"]));
    return {
      id: text(firstValue(source, ["id", "_id", "feedbackId"]), `feedback-${index}`),
      author: text(firstValue(source, ["studentName", "name", "author", "reviewer", "createdBy", "userName"])),
      text: text(firstValue(source, ["comment", "feedback", "message", "review", "text", "description"])),
      rating: Number.isFinite(rating) ? Math.min(Math.max(Math.round(rating), 0), 5) : 0,
      date: formatDate(firstValue(source, ["createdAt", "date", "submittedAt", "createdOn"])),
      project: text(firstValue(source, ["projectTitle", "projectName", "project"])),
    };
  }).filter((entry) => entry.text);
};

const normalizeMentor = (source: JsonRecord, index: number): Mentor => {
  const qualification = text(firstValue(source, ["qualification", "designation", "jobTitle", "role", "position"]));
  return {
    id: text(firstValue(source, ["mentorProfileId", "id", "_id", "mentorId", "userId"]), `mentor-${index}`),
    name: text(firstValue(source, ["name", "fullName", "mentorName", "displayName"])),
    linkedin: normalizeLinkedIn(text(firstValue(source, ["linkedinUrl", "linkedInUrl", "linkedin_url", "linkedinProfileUrl", "linkedinProfile", "linkedInProfile", "linkedin", "linkedIn"]))),
    mode: normalizeMode(text(firstValue(source, ["mentoringMode", "mentorshipMode", "sessionMode", "availabilityMode", "mode", "availability"]))),
    photo: text(firstValue(source, ["profileImageUrl", "profilePhoto", "profilePicture", "photoUrl", "avatar", "imageUrl", "profileImage"])),
    designation: qualification,
    company: text(firstValue(source, ["company", "organization", "organisation", "companyName"])),
    qualification,
    experience: text(firstValue(source, ["experience", "yearsOfExperience"])),
    location: [text(source.city), text(source.state)].filter(Boolean).join(", "),
    bio: text(firstValue(source, ["aboutUs", "bio", "about", "description", "summary"])),
    expertise: unique([...strings(firstValue(source, ["skillsExpertise", "expertise", "skills", "specializations", "areasOfExpertise"])), ...strings(source.interests)]),
    helpAreas: unique(strings(source.studentHelpAreas)),
    verified: firstValue(source, ["verified", "isVerified", "isApproved"]) === true,
    feedback: normalizeFeedback(firstValue(source, ["feedbacks", "feedback", "reviews", "testimonials", "studentFeedback", "studentFeedbacks"])),
    raw: source,
  };
};

const normalizeProject = (source: JsonRecord, index: number): Project => {
  const mentorValue = firstValue(source, ["mentor", "assignedMentor", "projectMentor", "mentorDetails"]);
  const mentorObject = record(mentorValue);
  const image = text(firstValue(source, ["thumbnail", "thumbnailUrl", "banner", "bannerImage", "image", "imageUrl", "coverImage", "coverImageUrl"]));
  const category = text(firstValue(source, ["category", "categoryName", "projectCategory", "domain"]));
  const mode = text(firstValue(source, ["mode", "learningMode", "deliveryMode", "programMode"]));
  const highlights = strings(firstValue(source, ["highlights", "keyHighlights", "learningHighlights", "features"]));
  const skills = strings(firstValue(source, ["skills", "learningOutcomes", "outcomes", "whatYouWillLearn"]));
  const eligibility = strings(firstValue(source, ["eligibility", "prerequisites", "requirements", "whoCanApply"]));
  const curriculum = strings(firstValue(source, ["curriculum", "weeklyCurriculum", "schedule", "syllabus"]));
  const theory = Number(firstValue(source, ["theoryPercentage", "theoryPercent", "theory"])) || 0;
  const handsOn = Number(firstValue(source, ["handsOnPercentage", "practicalPercentage", "handsOn"])) || 0;
  return {
    id: text(firstValue(source, ["id", "_id", "projectId", "slug"]), `project-${index}`),
    title: text(firstValue(source, ["title", "name", "projectName"])),
    summary: text(firstValue(source, ["shortDescription", "summary", "tagline", "subtitle", "description"]), ""),
    description: text(firstValue(source, ["description", "longDescription", "about", "details", "overview"]), ""),
    category,
    mode: text(firstValue(source, ["mode", "learningMode", "deliveryMode", "programMode", "formatLabel"])) || mode,
    image,
    startDate: formatDate(firstValue(source, ["batchStartDate", "startDate", "batchStart", "cohortStartDate", "batchStartsLabel"])),
    fee: text(firstValue(source, ["fee", "price", "amount", "startingFee", "programFee", "feeInr"]), "0"),
    seats: text(firstValue(source, ["seatsLeft", "availableSeats", "remainingSeats", "seatsAvailable"]), ""),
    duration: text(firstValue(source, ["duration", "programDuration", "durationWeeks", "weeks", "durationLabel"]), ""),
    weeklyCommitment: text(firstValue(source, ["weeklyCommitment", "hoursPerWeek", "weeklyHours", "commitment", "commitmentLabel"]), ""),
    deadline: formatDate(firstValue(source, ["applicationDeadline", "deadline", "lastDateToApply", "applyByLabel"])),
    mentorId: text(firstValue(source, ["mentorId", "mentor_id", "createdByMentorProfileId"]) ?? firstValue(mentorObject, ["id", "_id", "mentorId", "mentorProfileId", "userId"])),
    mentorName: text(firstValue(mentorObject, ["fullName", "name", "displayName"]) ?? firstValue(source, ["mentorName", "mentor_name"])),
    mentorVerified: firstValue(source, ["mentorVerified"]) === true,
    highlights,
    skills,
    eligibility,
    curriculum,
    theory: Math.min(Math.max(theory, 0), 100),
    handsOn: Math.min(Math.max(handsOn, 0), 100),
    raw: source,
  };
};

const API_ORIGIN = "https://api.k12hunar.com";
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const REQUEST_TIMEOUT_MS = 8000;
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

// The Vercel proxy (/api/v1 -> api.k12hunar.com) often answers 502 or stalls, so the API is called directly first.
// If the browser blocks that (CORS, e.g. on localhost) or it fails, the proxy is used as the backup, then direct once more.
// Real 4xx answers (e.g. 404) are not retried.
const fetchCollection = async (endpoint: string): Promise<JsonRecord[]> => {
  const attempts = [`${API_ORIGIN}${endpoint}`, endpoint, `${API_ORIGIN}${endpoint}`];
  let lastError: Error = new Error("Unable to reach the server.");
  for (let index = 0; index < attempts.length; index += 1) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let retry = true;
    try {
      const response = await fetch(attempts[index], { headers: { Accept: "application/json" }, signal: controller.signal });
      if (response.ok) return findArray(await response.json());
      lastError = new Error(`Request failed (${response.status})`);
      retry = RETRYABLE_STATUS.has(response.status);
    } catch (error) {
      lastError = controller.signal.aborted ? new Error("Request timed out") : error instanceof Error ? error : lastError;
    } finally {
      window.clearTimeout(timer);
    }
    if (!retry) break;
    if (index < attempts.length - 1) await wait(400 * (index + 1));
  }
  throw lastError;
};

const compactFee = (value: string): string => {
  if (value === "0") return "Contact for fee";
  const numeric = Number(value.replace(/[^\d.]/g, ""));
  return Number.isNaN(numeric) || !numeric ? value : `₹${new Intl.NumberFormat("en-IN").format(numeric)}`;
};

function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mentorError, setMentorError] = useState("");
  const [mentorLoading, setMentorLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [slide, setSlide] = useState(0);
  const [slidePaused] = useState(false);
  const [level, setLevel] = useState("");
  const [levelOpen, setLevelOpen] = useState(false);
  const homeRef = useRef<HTMLDivElement>(null);
  const [activeCategory, setActiveCategory] = useState("All projects");
  const [activeView, setActiveView] = useState<"projects" | "mentors">("projects");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedMentor, setSelectedMentor] = useState<Mentor | null>(null);
  const [activeTab, setActiveTab] = useState<TabName>("Overview");
  const [dialog, setDialog] = useState<"apply" | "support" | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError("");
    setMentorError("");
    const [projectResult, mentorResult] = await Promise.allSettled([
      fetchCollection(PROJECTS_ENDPOINT),
      fetchCollection(MENTORS_ENDPOINT),
    ]);
    if (projectResult.status === "fulfilled") {
      setProjects(projectResult.value.map(normalizeProject));
    } else {
      setProjects([]);
      setError(projectResult.reason instanceof Error ? projectResult.reason.message : "Unable to load projects.");
    }
    if (mentorResult.status === "fulfilled") {
      setMentors(mentorResult.value.map(normalizeMentor));
    } else {
      setMentors([]);
      setMentorError(mentorResult.reason instanceof Error ? mentorResult.reason.message : "Unable to load mentor profiles.");
    }
    setLoading(false);
  };

  const loadMentors = async () => {
    setMentorLoading(true);
    setMentorError("");
    try {
      setMentors((await fetchCollection(MENTORS_ENDPOINT)).map(normalizeMentor));
    } catch (reason) {
      setMentors([]);
      setMentorError(reason instanceof Error ? reason.message : "Unable to load mentor profiles.");
    } finally {
      setMentorLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    document.body.style.overflow = dialog ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [dialog]);

  useEffect(() => {
    if (selectedMentor) window.scrollTo({ top: 0 });
  }, [selectedMentor]);

  useEffect(() => {
    if (slidePaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % HERO_SLIDES.length), 7000);
    return () => window.clearInterval(timer);
  }, [slidePaused]);

  const seatTotal = useMemo(() => projects.reduce((sum, project) => sum + (parseInt(project.seats, 10) || 0), 0), [projects]);
  const projectCategories = useMemo(() => Array.from(new Set(projects.map((project) => project.category).filter(Boolean))), [projects]);

  const onHomeClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const dot = target.closest<HTMLElement>('[role="tab"][aria-label^="Show slide"]');
    if (dot) { setSlide(Number(dot.getAttribute("aria-label")?.replace(/\D/g, "")) - 1); return; }
    const button = target.closest("button");
    const faqAnswer = button?.nextElementSibling;
    if (button && faqAnswer?.hasAttribute("data-faq-answer")) {
      const open = faqAnswer.hasAttribute("hidden");
      if (open) faqAnswer.removeAttribute("hidden"); else faqAnswer.setAttribute("hidden", "");
      button.setAttribute("aria-expanded", String(open));
      button.parentElement?.classList.toggle("kx-open", open);
      const icon = button.querySelector("svg");
      if (icon) icon.innerHTML = open ? '<path d="M5 12h14"></path>' : '<path d="M5 12h14"></path><path d="M12 5v14"></path>';
      return;
    }
    if (!button || !homeRef.current?.contains(button) || button.closest("#open-projects")) return;
    const label = (button.textContent || "").trim();
    if (/^Explore open projects|^Apply to a project|^Explore more/.test(label)) jumpTo("open-projects");
    else if (/^How the program works/.test(label)) jumpTo("strong-project");
    else if (/^Find a Mentor/.test(label)) { setSelectedMentor(null); setSelectedProject(null); setActiveView("mentors"); window.scrollTo({ top: 0 }); void loadMentors(); }
  };

  useEffect(() => {
    const root = homeRef.current;
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.classList.add("kx-js");
    const targets = root.querySelectorAll(".kx-rv");
    const io = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add("kx-in"); io.unobserve(entry.target); } }), { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
    targets.forEach((node) => io.observe(node));
    const hero = root.querySelector<HTMLElement>(".kx-hero");
    const move = (event: PointerEvent) => {
      if (!hero || reduce) return;
      hero.style.setProperty("--mx", String(event.clientX / window.innerWidth - 0.5));
      hero.style.setProperty("--my", String(event.clientY / window.innerHeight - 0.5));
    };
    window.addEventListener("pointermove", move, { passive: true });
    const lenis = reduce ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, autoRaf: true });
    const parallax = Array.from(root.querySelectorAll<HTMLElement>("[data-speed]"));
    const fillWords = Array.from(root.querySelectorAll<HTMLElement>(".kx-fw"));
    const pin = root.querySelector<HTMLElement>("[data-pin]");
    const steps = Array.from(root.querySelectorAll<HTMLElement>(".kx-step"));
    const stepList = root.querySelector<HTMLElement>(".kx-steps");
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    const tick = () => {
      const vh = window.innerHeight;
      if (!reduce) parallax.forEach((el) => {
        const r = el.parentElement?.getBoundingClientRect();
        if (!r) return;
        el.style.translate = `0 ${(r.top + r.height / 2 - vh / 2) * Number(el.dataset.speed)}px`;
      });
      if (pin) {
        const r = pin.getBoundingClientRect();
        const p = clamp(-r.top / Math.max(1, r.height - vh) * 1.05);
        const lit = Math.round(p * fillWords.length);
        fillWords.forEach((w, i) => w.classList.toggle("kx-on", i < lit));
        pin.style.setProperty("--p", String(p));
      }
      if (stepList) {
        const r = stepList.getBoundingClientRect();
        stepList.style.setProperty("--fill", String(clamp((vh * 0.55 - r.top) / Math.max(1, r.height))));
        steps.forEach((el) => { const b = el.getBoundingClientRect(); el.classList.toggle("kx-now", b.top < vh * 0.62); });
      }
    };
    tick();
    window.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", tick);
    return () => { io.disconnect(); lenis?.destroy(); window.removeEventListener("scroll", tick); window.removeEventListener("resize", tick); window.removeEventListener("pointermove", move); };
  }, [loading, activeView]);

  useEffect(() => {
    const root = homeRef.current;
    if (!root) return;
    const slides = Array.from(root.querySelectorAll<HTMLElement>(".kx-slide"));
    slides.forEach((node, index) => {
      node.classList.toggle("is-active", index === slide);
      node.setAttribute("aria-hidden", String(index !== slide));
    });
    const dots = root.querySelector<HTMLElement>(".kx-dots");
    const activeSlide = slides[slide];
    if (dots && activeSlide && dots.parentElement !== activeSlide) activeSlide.append(dots);
    root.querySelectorAll('[role="tab"][aria-label^="Show slide"]').forEach((node, index) => {
      node.setAttribute("aria-selected", String(index === slide));
      node.className = index === slide ? "kx-dot kx-dot-on" : "kx-dot";
    });
  }, [slide, activeView, loading]);

  const visibleProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((project) => {
      const normalizeCategory = (value: string) => value.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]/g, "").replace(/and/g, "");
      const matchesCategory =
        activeCategory === "All projects" ||
        normalizeCategory(project.category).includes(normalizeCategory(activeCategory)) ||
        (activeCategory === "Technology" && /tech|code|digital/i.test(project.category));
      const matchesSearch =
        !query ||
        `${project.title} ${project.summary} ${project.category} ${project.mentorName}`.toLowerCase().includes(query);
      const matchesLevel = !level || text(firstValue(project.raw, ["level", "difficulty", "difficultyLevel", "experienceLevel"])).toLowerCase() === level.toLowerCase();
      return matchesCategory && matchesSearch && matchesLevel;
    });
  }, [projects, search, activeCategory, level]);

  const matchMentor = (project: Project): Mentor | undefined =>
    mentors.find((mentor) => mentor.id === project.mentorId) ??
    mentors.find((mentor) => mentor.name.toLowerCase() === project.mentorName.toLowerCase());

  const openProject = (project: Project) => {
    setSelectedProject(project);
    setActiveTab("Overview");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openMentor = (project: Project) => {
    const mentor = matchMentor(project);
    if (mentor) setSelectedMentor(mentor);
  };

  // Browser history: every screen has its own hash URL (#/, #/mentors, #/projects/<id>,
  // #/mentors/<id>), so the Back and Forward buttons move between screens instead of leaving the site.
  const routeHash = () =>
    selectedMentor ? `#/mentors/${encodeURIComponent(selectedMentor.id)}`
    : selectedProject ? `#/projects/${encodeURIComponent(selectedProject.id)}`
    : activeView === "mentors" ? "#/mentors" : "#/";

  const applyRoute = (hash: string) => {
    const [section, id] = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map((part) => { try { return decodeURIComponent(part); } catch { return part; } });
    setDialog(null);
    setMobileMenuOpen(false);
    if (section === "mentors") {
      setActiveView("mentors");
      setSelectedMentor(id ? mentors.find((mentor) => mentor.id === id) ?? null : null);
      if (!id) setSelectedProject(null);
    } else if (section === "projects" && id) {
      setActiveView("projects");
      setSelectedMentor(null);
      setSelectedProject(projects.find((project) => project.id === id) ?? null);
      setActiveTab("Overview");
    } else {
      setActiveView("projects");
      setSelectedMentor(null);
      setSelectedProject(null);
    }
    window.scrollTo({ top: 0 });
  };

  const [routeReady, setRouteReady] = useState(false);
  const firstSync = useRef(true);

  // Open the screen named in the address bar once the data it needs has loaded.
  useEffect(() => {
    if (loading || routeReady) return;
    applyRoute(window.location.hash);
    setRouteReady(true);
  }, [loading, routeReady]);

  // Back and Forward buttons.
  useEffect(() => {
    const onPop = () => applyRoute(window.location.hash);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [projects, mentors]);

  // Add a history entry whenever the visible screen changes.
  useEffect(() => {
    if (!routeReady) return;
    const next = routeHash();
    const current = window.location.hash;
    const same = current === next || (next === "#/" && (current === "" || current === "#"));
    if (!same) {
      if (firstSync.current) window.history.replaceState(null, "", next);
      else window.history.pushState(null, "", next);
    }
    firstSync.current = false;
  }, [routeReady, activeView, selectedProject, selectedMentor]);

  const tabs: TabName[] = ["Overview"];
  if (selectedProject?.skills.length) tabs.push("What you'll learn");
  if (selectedProject?.eligibility.length) tabs.push("Eligibility");
  if (selectedProject?.curriculum.length) tabs.push("Weekly Curriculum");

  return (
    <div className={"app-shell"}>
      <header className="topbar">
        <div className="nav-inner">
          <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setSelectedMentor(null); setSelectedProject(null); setActiveView("projects"); }}>
            <span className="brand-mark"><Layers3 size={20} strokeWidth={2.25} /></span>
            <span className="brand-name">k12<span>hunar</span></span>
          </a>
          <nav className={`main-nav ${mobileMenuOpen ? "nav-open" : ""}`} aria-label="Main navigation">
            <button className={`nav-link ${activeView === "projects" ? "nav-link-active" : ""}`} onClick={() => { setSelectedMentor(null); setSelectedProject(null); setActiveView("projects"); setMobileMenuOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Project</button>
            <button className={`nav-link ${activeView === "mentors" ? "nav-link-active" : ""}`} onClick={() => { setSelectedMentor(null); setSelectedProject(null); setActiveView("mentors"); setMobileMenuOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); void loadMentors(); }}>Mentor</button>
            <button className="nav-link" onClick={() => { setDialog("support"); setMobileMenuOpen(false); }}>Scholarship</button>
          </nav>
          <div className="nav-actions">
            <button className="nav-help" onClick={() => setDialog("support")}>Talk to our team</button>
            <button className="profile-button" aria-label="Open account menu"><span>KH</span><ChevronDown size={14} /></button>
          </div>
          <button className="mobile-menu" aria-label="Toggle navigation" onClick={() => setMobileMenuOpen((open) => !open)}>
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      <main>
        {selectedMentor ? (
          <MentorProfilePage
            mentor={selectedMentor}
            projects={projectsOf(selectedMentor, projects)}
            verified={isMentorVerified(selectedMentor, projects)}
            others={mentors.filter((mentor) => mentor.id !== selectedMentor.id).slice(0, 5)}
            onBack={() => setSelectedMentor(null)}
            onMentor={setSelectedMentor}
            onProject={(project) => { setSelectedMentor(null); openProject(project); }}
            onRequest={() => setDialog("support")}
          />
        ) : selectedProject ? (
          <ProjectDetails
            project={selectedProject}
            mentor={matchMentor(selectedProject)}
            activeTab={activeTab}
            tabs={tabs}
            onTab={setActiveTab}
            onBack={() => setSelectedProject(null)}
            onMentor={() => openMentor(selectedProject)}
            onApply={() => setDialog("apply")}
            onSupport={() => setDialog("support")}
          />
        ) : activeView === "mentors" ? (
          <MentorDirectory
            mentors={mentors}
            projects={projects}
            loading={mentorLoading}
            error={mentorError}
            onRetry={() => void loadMentors()}
            onOpen={setSelectedMentor}
          />
        ) : (
          <div className="k12home mentor-mentee-page" ref={homeRef} onClick={onHomeClick}>
            <div dangerouslySetInnerHTML={{ __html: HERO_HTML }} />
            <div className="kx-orbit-project-data" hidden aria-hidden="true">
              {projects.slice(0, 3).map((project) => (
                <div
                  key={project.id}
                  data-orbit-project
                  data-image={project.image}
                  data-title={project.title}
                  data-category={project.category}
                  data-level={text(firstValue(project.raw, ["level", "difficulty", "difficultyLevel", "experienceLevel"]))}
                />
              ))}
            </div>
            {!loading && !error && projects.length > 0 && (
              <div className="hm-stats" aria-label="Program at a glance">
                <div><b>{projects.length}</b><span>Open {projects.length === 1 ? "project" : "projects"}</span></div>
                {mentors.length > 0 && <div><b>{mentors.length}</b><span>Mentors</span></div>}
                {seatTotal > 0 && <div><b>{seatTotal}</b><span>Seats available</span></div>}
              </div>
            )}
            <section id="open-projects" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
              <div className="text-center mb-10 reveal in">
                <div className="inline-block border border-gray-400 px-5 py-1 rounded-full text-xs font-medium text-gray-700 mb-4">Verified Mentors</div>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-gray-950 mb-3">Learn by building with people who’ve done it.</h2>
                <p className="text-gray-600 max-w-2xl mx-auto text-sm sm:text-base">Discover experienced mentors, explore real projects, and join a team after your mentor approves your request.</p>
              </div>
              <div className="max-w-3xl mx-auto mb-12 reveal reveal-d1 in">
                <form className="bg-white rounded-full border border-gray-200 shadow-md p-1.5 sm:p-2 flex items-center gap-2" role="search" onSubmit={(event) => { event.preventDefault(); jumpTo("hm-results"); }}>
                  <div className="flex-1 flex items-center pl-4 gap-2">
                    <Search className="w-4 h-4 text-gray-400" />
                    <input type="text" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search mentors, skills, subjects or project topics..." aria-label="Search projects" className="w-full text-sm text-gray-800 placeholder-gray-400 outline-none bg-transparent" />
                  </div>
                  <div className="h-6 w-[1px] bg-gray-200 hidden sm:block" />
                  <div className="relative">
                    <button type="button" aria-haspopup="listbox" aria-expanded={levelOpen} onClick={() => setLevelOpen((open) => !open)} className="flex items-center gap-2 px-3 py-1.5 text-xs sm:text-sm text-gray-700 hover:text-gray-950 rounded-full hover:bg-gray-50 font-medium">
                      <GraduationCap className="w-4 h-4 text-gray-400" /><span>{level || "All student levels"}</span><ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                    </button>
                    {levelOpen && (
                      <div role="listbox" className="absolute right-0 mt-2 w-48 bg-white border border-gray-100 rounded-2xl shadow-xl py-2 z-20">
                        {["All student levels", "Beginner", "Intermediate", "Advanced"].map((item) => (
                          <button key={item} type="button" role="option" aria-selected={(level || "All student levels") === item} onClick={() => { setLevel(item === "All student levels" ? "" : item); setLevelOpen(false); }} className="w-full text-left px-4 py-2 text-xs sm:text-sm text-gray-700 hover:bg-emerald-50 hover:text-[#0A4A38] transition-colors">{item}</button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button type="submit" className="bg-[#0A4A38] hover:bg-[#083D2E] text-white px-6 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all shadow-sm">Search</button>
                </form>
              </div>
              <div id="hm-results" className="border-b border-gray-200 mb-8 flex items-center gap-8 reveal reveal-d2 in">
                <button className="pb-3 text-lg font-semibold transition-all relative text-[#0A4A38]"><span>Open projects</span><span className="mm-tab-underline absolute bottom-0 left-0 right-0 h-0.5 bg-[#0A4A38] rounded-full is-active" /></button>
                <button className="pb-3 text-lg font-semibold transition-all relative text-gray-500 hover:text-gray-800" onClick={() => { setSelectedMentor(null); setSelectedProject(null); setActiveView("mentors"); window.scrollTo({ top: 0 }); void loadMentors(); }}><span>Mentors</span><span className="mm-tab-underline absolute bottom-0 left-0 right-0 h-0.5 bg-[#0A4A38] rounded-full " /></button>
              </div>
              {projectCategories.length > 1 && (
                <div className="hm-chips" role="group" aria-label="Filter by category">
                  {["All projects", ...projectCategories].map((category) => (
                    <button key={category} type="button" className={activeCategory === category ? "hm-chip hm-chip-on" : "hm-chip"} onClick={() => setActiveCategory(category)}>{category}</button>
                  ))}
                </div>
              )}

              {mentorError && !error && (
                <div className="data-notice" role="status">
                  Mentor profiles couldn't load ({mentorError}). Project information is still available.
                  <button onClick={() => void loadData()}>Retry</button>
                </div>
              )}

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12" aria-label="Loading projects">
                  {Array.from({ length: 3 }, (_, index) => <div key={index} className="min-h-[460px] animate-pulse rounded-[20px] bg-gray-200" />)}
                </div>
              ) : error ? (
                <div className="mb-12 rounded-2xl border border-gray-200 p-10 text-center">
                  <h3 className="text-lg font-semibold text-gray-900">Projects couldn't load</h3>
                  <p className="mt-2 text-sm text-gray-600">{error} Check your connection and try again.</p>
                  <button className="mt-4 rounded-full bg-[#0A4A38] px-6 py-2.5 text-sm font-semibold text-white" onClick={() => void loadData()}>Retry</button>
                </div>
              ) : visibleProjects.length === 0 ? (
                <div className="mb-12 rounded-2xl border border-gray-200 p-10 text-center">
                  <h3 className="text-lg font-semibold text-gray-900">No projects found</h3>
                  <p className="mt-2 text-sm text-gray-600">Try a different search or level to discover more.</p>
                  <button className="mt-4 rounded-full border border-[#0A4A38] px-6 py-2.5 text-sm font-semibold text-[#0A4A38]" onClick={() => { setSearch(""); setLevel(""); setActiveCategory("All projects"); }}>Clear filters</button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                  {visibleProjects.map((project) => <HomeProjectCard key={project.id} project={project} onOpen={() => openProject(project)} />)}
                </div>
              )}
              <div className="text-center reveal in">
                <button className="border border-[#0A4A38] text-[#0A4A38] hover:bg-[#0A4A38] hover:text-white px-8 py-3 rounded-full text-sm font-semibold transition-all inline-flex items-center gap-2" onClick={() => { setSearch(""); setLevel(""); setActiveCategory("All projects"); jumpTo("open-projects"); }}><span>Explore more</span><ArrowRight size={16} /></button>
              </div>
            </section>
            <div dangerouslySetInnerHTML={{ __html: REST_HTML }} />
          </div>
        )}
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#" onClick={(event) => { event.preventDefault(); setSelectedProject(null); setActiveView("projects"); }}>
          <span className="brand-mark"><Layers3 size={18} /></span><span className="brand-name">k12<span>hunar</span></span>
        </a>
        <span>Mentors. Projects. Career growth.</span>
        <span>© {new Date().getFullYear()} K12 Hunar</span>
      </footer>

      {dialog && (
        <ActionDialog
          mode={dialog}
          project={selectedProject}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function HomeProjectCard({ project, onOpen }: { project: Project; onOpen: () => void }) {
  const [saved, setSaved] = useState(false);
  const level = text(firstValue(project.raw, ["level", "difficulty", "difficultyLevel", "experienceLevel"]));
  const stat = (Icon: typeof Clock, label: string, value: string) => value ? (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-white/80" strokeWidth={1.75} />
      <div><p className="text-[11px] text-white/65">{label}</p><p className="text-[13px] font-semibold text-white">{value}</p></div>
    </div>
  ) : null;
  return (
    <div className="home-project-card-cell">
      <article className="mm-card mm-project-card group relative flex min-h-[460px] flex-col overflow-hidden rounded-[20px] text-white" style={project.image ? undefined : { background: "#0d1215" }}>
        {project.image && <img alt="" aria-hidden="true" decoding="async" loading="lazy" className="mm-project-cover absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]" src={project.image} />}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/55 to-black/88" aria-hidden="true" />
        <button type="button" aria-label={saved ? "Unsave project" : "Save project"} aria-pressed={saved} onClick={() => setSaved((value) => !value)} className={`absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-lg border border-white/40 bg-black/25 text-white backdrop-blur-sm hover:bg-black/40 ${saved ? "is-saved" : ""}`}>
          <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
        </button>
        <div className="relative z-10 flex flex-1 flex-col px-5 pb-5 pt-5 sm:px-6 sm:pb-6 sm:pt-6">
          <div className="mb-5 flex items-start justify-between gap-3 pr-12">
            {project.mode ? <span className="rounded-full border border-white/75 px-3.5 py-[5px] text-[11px] font-medium leading-none text-white">{project.mode}</span> : <span />}
            {level && <span className="shrink-0 rounded-full border bg-transparent px-3.5 py-[5px] text-[11px] font-semibold leading-none border-[#38bdf8] text-[#38bdf8]">{level}</span>}
          </div>
          <div className="mb-5">
            {project.category && <p className="mb-2 text-[13px] font-semibold text-white">{project.category}</p>}
            <h3 className="text-[22px] font-bold leading-[1.25] tracking-tight text-white sm:text-[24px]">{project.title}</h3>
            {project.mentorName && (
              <div className="mm-mentor-line mt-2.5 flex items-center gap-1.5 text-[13px] text-white/90">
                <span>Mentored by <strong className="font-semibold text-white">{project.mentorName}</strong></span>
                {project.mentorVerified && <BadgeCheck className="h-4 w-4 shrink-0 text-white" />}
              </div>
            )}
          </div>
          <div className="mm-stats-panel mt-auto grid grid-cols-2 overflow-hidden rounded-[14px] border border-white/35">
            <div className="space-y-4 border-r border-white/25 p-3.5 sm:p-4">{stat(Clock, "Duration", project.duration)}{stat(CalendarDays, "Apply by", project.deadline)}</div>
            <div className="space-y-4 p-3.5 sm:p-4">{stat(Handshake, "Commitment", project.weeklyCommitment)}{stat(Armchair, "Available", project.seats ? `${project.seats} seats` : "")}</div>
          </div>
          <div className="my-4 h-px w-full bg-white/30" aria-hidden="true" />
          <button type="button" onClick={onOpen} className="mm-card-cta flex w-full items-center justify-center gap-1.5 rounded-full border py-3 text-[13px] font-semibold transition-colors border-white/70 bg-transparent text-white hover:bg-white hover:text-[#0f1a1c]"><span>View &amp; apply</span><ArrowRight className="mm-card-arrow h-3.5 w-3.5" /></button>
        </div>
      </article>
    </div>
  );
}

const projectsOf = (mentor: Mentor, projects: Project[]) =>
  projects.filter((project) => project.mentorId === mentor.id || (mentor.name && project.mentorName.toLowerCase() === mentor.name.toLowerCase()));
// The mentors endpoint has no verified flag; the projects endpoint does (mentorVerified), so use that.
const isMentorVerified = (mentor: Mentor, projects: Project[]) => mentor.verified || projectsOf(mentor, projects).some((project) => project.mentorVerified);

function normalizeLinkedIn(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase();
    if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return "";
    url.protocol = "https:";
    return url.toString();
  } catch {
    return "";
  }
}

function normalizeMode(value: string) {
  const lower = value.toLowerCase();
  const online = /online|virtual|remote/.test(lower);
  const offline = /offline|in[- ]?person|on[- ]?site/.test(lower);
  if (online && offline) return "Online and offline";
  if (online) return "Online";
  if (offline) return "Offline";
  return "";
}

function LinkedInLink({ href, name, label, className }: { href: string; name: string; label?: string; className?: string }) {
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${name} on LinkedIn`} title="LinkedIn profile" onClick={(event) => event.stopPropagation()}>
      <Linkedin size={label ? 17 : 19} />{label}
    </a>
  );
}

function jumpTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
}

function GooeySearch({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const expanded = open || value.length > 0;
  const toggle = () => {
    if (expanded && value) { onChange(""); inputRef.current?.focus(); return; }
    const next = !open;
    setOpen(next);
    if (next) window.setTimeout(() => inputRef.current?.focus(), 120);
  };
  return (
    <div className={`gs${expanded ? " is-open" : ""}`} role="search">
      <svg className="gs-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id="gs-goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div className="gs-goo" aria-hidden="true"><span className="gs-pill" /><span className="gs-drop" /><span className="gs-blob" /></div>
      <input ref={inputRef} className="gs-input" value={value} onChange={(event) => onChange(event.target.value)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={(event) => { if (event.key === "Escape") { onChange(""); setOpen(false); inputRef.current?.blur(); } }} placeholder="Search mentors" aria-label="Search mentors" tabIndex={expanded ? 0 : -1} />
      <button type="button" className="gs-btn" onMouseDown={(event) => event.preventDefault()} onClick={toggle} aria-label={expanded && value ? "Clear search" : "Search mentors"}>{expanded && value ? <X size={17} /> : <Search size={18} />}</button>
    </div>
  );
}

function PhotoImg({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  const [position, setPosition] = useState("50% 25%");
  useEffect(() => {
    setFailed(false);
    setPosition("50% 25%");
  }, [src]);
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
  // Keep every photo centred sideways and keep faces in frame: the taller the photo,
  // the more the crop leans towards the top, where faces usually are.
  const handleLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
    if (!width || !height) return;
    const ratio = width / height;
    setPosition(ratio < 0.8 ? "50% 15%" : ratio < 1.1 ? "50% 25%" : ratio < 1.5 ? "50% 35%" : "50% 40%");
  };
  return src && !failed
    ? <img src={src} alt="" loading="lazy" decoding="async" style={{ objectPosition: position }} onLoad={handleLoad} onError={() => setFailed(true)} />
    : <span aria-hidden="true">{initials}</span>;
}

const COVER_TONES = ["#065f46", "#0b5563", "#1f5a45", "#33524a"];
function coverTone(id: string | number) {
  const text = String(id);
  let sum = 0;
  for (let i = 0; i < text.length; i += 1) sum += text.charCodeAt(i);
  return COVER_TONES[sum % COVER_TONES.length];
}

function MentorDirectory({
  mentors,
  projects,
  loading,
  error,
  onRetry,
  onOpen,
}: {
  mentors: Mentor[];
  projects: Project[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onOpen: (mentor: Mentor) => void;
}) {
  const [search, setSearch] = useState("");
  const visibleMentors = mentors.filter((mentor) =>
    `${mentor.name} ${mentor.designation} ${mentor.company} ${mentor.bio} ${mentor.expertise.join(" ")}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  return (
    <section className="mentor-directory">
      <div className="mentor-directory-wrap">
        <div className="mentor-directory-heading">
          <div>
            <h1>Mentors</h1>
            <p>See what each mentor teaches and which projects they lead.</p>
          </div>
        </div>

        <div className="mentor-directory-toolbar">
          <p className="directory-count">{loading ? "Loading mentors" : `${visibleMentors.length} ${visibleMentors.length === 1 ? "mentor" : "mentors"}`}</p>
          <GooeySearch value={search} onChange={setSearch} />
        </div>

        {loading ? (
          <div className="mentor-directory-grid" aria-label="Loading mentors">
            {Array.from({ length: 6 }, (_, index) => <div className="mentor-skeleton" key={index}><div className="mentor-skeleton-cover shimmer" /><div className="mentor-skeleton-body"><i className="shimmer" /><i className="shimmer" /><i className="shimmer" /></div></div>)}
          </div>
        ) : error ? (
          <div className="empty-state error-state">
            <div className="empty-icon"><Users size={23} /></div>
            <h3>Mentor profiles couldn't load</h3>
            <p>{error} Check your connection and try again.</p>
            <button className="button-primary" onClick={onRetry}><LoaderCircle size={16} /> Retry</button>
          </div>
        ) : visibleMentors.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Search size={23} /></div>
            <h3>{mentors.length ? "No mentors match that search" : "No mentor profiles available"}</h3>
            <p>{mentors.length ? "Try another name, skill, or area of expertise." : "Please check back soon for mentor profiles."}</p>
          </div>
        ) : (
          <div className="mentor-directory-grid">
            {visibleMentors.map((mentor) => {
              const verified = isMentorVerified(mentor, projects);
              return (
                <article className="vc" key={mentor.id} style={{ "--cv": coverTone(mentor.id) } as React.CSSProperties} onClick={() => onOpen(mentor)}>
                  <div className="vc-photo"><PhotoImg src={mentor.photo} name={mentor.name} /></div>
                  <div className="vc-main">
                    <h2>{mentor.name}{verified && <BadgeCheck size={19} aria-label="Verified mentor" />}</h2>
                    {mentor.qualification && <p className="vc-qual">{mentor.qualification}</p>}
                    {mentor.experience && <p className="vc-desc"><Briefcase size={16} /><span>{mentor.experience}</span></p>}
                    {mentor.expertise.length > 0 && (
                      <ul className="vc-tags">
                        {mentor.expertise.slice(0, 2).map((skill) => <li key={skill}>{skill}</li>)}
                        {mentor.expertise.length > 2 && <li className="vc-more">+{mentor.expertise.length - 2}</li>}
                      </ul>
                    )}
                    {(mentor.location || mentor.mode) && (
                      <div className="vc-meta">
                        {mentor.location && <span><MapPin size={15} />{mentor.location}</span>}
                        {mentor.mode && <span className={`vc-mode${mentor.mode === "Offline" ? " is-offline" : ""}`}><i />{mentor.mode}</span>}
                      </div>
                    )}
                    <div className="vc-foot">
                      {mentor.linkedin && <LinkedInLink className="vc-li" href={mentor.linkedin} name={mentor.name} />}
                      <button className="vc-view" aria-label={`View ${mentor.name}'s profile`}>View profile <ArrowRight size={16} /></button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}


function ProjectDetails({
  project,
  mentor,
  activeTab,
  tabs,
  onTab,
  onBack,
  onMentor,
  onApply,
  onSupport,
}: {
  project: Project;
  mentor?: Mentor;
  activeTab: TabName;
  tabs: TabName[];
  onTab: (tab: TabName) => void;
  onBack: () => void;
  onMentor: () => void;
  onApply: () => void;
  onSupport: () => void;
}) {
  const duration = project.duration ? (/^\d+$/.test(project.duration) ? `${project.duration} weeks` : project.duration) : "";
  const durationWeeks = duration.match(/^(\d+)\s*weeks?/i)?.[1];
  const level = text(firstValue(project.raw, ["level", "difficulty", "difficultyLevel", "experienceLevel"]));
  const [factsOpen, setFactsOpen] = useState(false);
  const facts: { icon: typeof Clock; label: string; value: string }[] = [
    duration ? { icon: Clock, label: "Duration", value: duration } : null,
    project.startDate ? { icon: CalendarDays, label: "Batch starts", value: project.startDate } : null,
    project.deadline ? { icon: CalendarCheck, label: "Apply by", value: project.deadline } : null,
    project.weeklyCommitment ? { icon: Timer, label: "Weekly commitment", value: project.weeklyCommitment } : null,
  ].filter((fact): fact is { icon: typeof Clock; label: string; value: string } => Boolean(fact));
  return (
    <section className="details-page">
      <div className="details-wrap">
        <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to projects</button>
        <div className="detail-intro">
          <div className={`detail-intro-main detail-banner${project.image ? " has-image" : ""}`} style={project.image ? { backgroundImage: `url("${project.image}")` } : undefined}>
            <div className="detail-badges">
              {project.mode && <span className="detail-mode-badge">{project.mode}</span>}
              {project.category && <span className="detail-category-badge">{project.category}</span>}
              {level && <span>{level}</span>}
            </div>
            <h1 className="detail-title">{project.title}</h1>
            {project.summary && <p className="detail-subtitle">{project.summary}</p>}
          </div>
          <aside className="detail-mentor">
            <span className="detail-mentor-label">Mentored by</span>
            <button className="detail-mentor-name" onClick={onMentor} disabled={!mentor}>
              <Avatar name={mentor?.name || project.mentorName} photo={mentor?.photo} size="large" />
              <strong>{mentor?.name || project.mentorName}</strong>
              {project.mentorVerified && <BadgeCheck size={17} />}
            </button>
            {(mentor?.designation || mentor?.company) && (
              <div className="detail-mentor-facts">
                {mentor.designation && <span>{mentor.designation}</span>}
                {mentor.company && <span>{mentor.company}</span>}
              </div>
            )}
            {mentor?.bio && (
              <p className="detail-mentor-bio bio-expanded">{mentor.bio}</p>
            )}
            {mentor?.expertise.length ? (
              <div className="detail-expertise-tags">
                {mentor.expertise.slice(0, 6).map((tag) => <span key={tag}>{tag}</span>)}
              </div>
            ) : null}
          </aside>
        </div>
        <div className="detail-info-bar">
          <div className="detail-duration">
            <strong>{durationWeeks ?? duration}</strong>
            {durationWeeks && <span>weeks</span>}
          </div>
          {(project.startDate || project.weeklyCommitment) && (
            <div className="detail-info-item">
              {project.startDate && <small>Batch starts</small>}
              {project.startDate && <strong>{project.startDate}</strong>}
              {project.weeklyCommitment && <span>{project.weeklyCommitment}</span>}
            </div>
          )}
          <div className="detail-info-item">
            <small>Fee starting from</small>
            <strong>{compactFee(project.fee)}</strong>
            {project.deadline && <span>Apply by {project.deadline}</span>}
          </div>
        </div>
        <div className="details-layout">
          <div className="details-main">
            <div className="detail-tabs" role="tablist" aria-label="Project information">
              {tabs.map((tab) => <button key={tab} role="tab" aria-selected={activeTab === tab} className={`detail-tab ${activeTab === tab ? "tab-active" : ""}`} onClick={() => onTab(tab)}>{tab}</button>)}
            </div>
            <div className="tab-content" role="tabpanel">
              {activeTab === "Overview" && <OverviewContent project={project} />}
              {activeTab === "What you'll learn" && <OutcomeContent skills={project.skills} />}
              {activeTab === "Eligibility" && <EligibilityContent items={project.eligibility} onSupport={onSupport} />}
              {activeTab === "Weekly Curriculum" && <CurriculumContent items={project.curriculum} />}
            </div>
          </div>
        </div>
      </div>
      <div className={`float-apply is-visible${factsOpen ? " is-open" : ""}`}>
        <div className="fa-price">
          <small>Fee starting from</small>
          <strong>{compactFee(project.fee)}</strong>
          {project.seats && <span className="seats-pill"><i />{project.seats} seats left</span>}
        </div>
        {facts.length > 0 && (
          <ul className="fa-facts" id="fa-facts">
            {facts.map((fact) => <li key={fact.label}><fact.icon size={18} strokeWidth={1.8} /><span><small>{fact.label}</small><b title={fact.value}>{fact.value}</b></span></li>)}
          </ul>
        )}
        <div className="fa-actions">
          {facts.length > 0 && <button className="fa-toggle" aria-expanded={factsOpen} aria-controls="fa-facts" onClick={() => setFactsOpen((open) => !open)}>Details <ChevronDown size={16} /></button>}
          <button className="cta-button" onClick={onApply}><span>Apply now</span><ArrowRight size={18} strokeWidth={2.4} /></button>
        </div>
      </div>
    </section>
  );
}

type OverviewBlock =
  | { type: "h"; text: string }
  | { type: "p"; text: string }
  | { type: "list"; items: string[] }
  | { type: "steps"; items: { n: string; title: string; text: string }[] };
type WeekItem = { week: string; title: string; text: string };
type SideCard = { title: string; items: string[] };

const WEEK_LINE = /^[•\-\s]*Week\s*(\d+)\s*[—–:-]\s*(.+)$/i;
const PLAN_HEADING = /^\d+[\s-]*week\s+(project\s+)?(plan|curriculum|roadmap|schedule)\s*:?$/i;
const STEP_LINE = /^(\d+)[.)]\s+(.+)$/;
const isHeadingLine = (line: string) => !WEEK_LINE.test(line) && ((line.length <= 70 && /[?:]$/.test(line)) || /^(tools|software|materials|resources|skills|requirements|deliverables)\b[^.!?:]{0,34}$/i.test(line));
const isShortItem = (line: string) => line.length <= 80 && !/[.!?:]$/.test(line) && !STEP_LINE.test(line) && !WEEK_LINE.test(line);

function parseOverview(raw: string) {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const blocks: OverviewBlock[] = [];
  const weeks: WeekItem[] = [];
  const sideCards: SideCard[] = [];
  let note = "";
  let shortRun: string[] = [];
  const flushRun = () => {
    if (shortRun.length >= 2) blocks.push({ type: "list", items: shortRun });
    else shortRun.forEach((text) => blocks.push({ type: "p", text }));
    shortRun = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const weekMatch = line.match(WEEK_LINE);
    if (PLAN_HEADING.test(line)) { flushRun(); continue; }
    if (weekMatch) {
      flushRun();
      const [, weekNo, rest] = weekMatch;
      const colon = rest.indexOf(":");
      if (colon > 0) { weeks.push({ week: weekNo, title: rest.slice(0, colon).trim(), text: rest.slice(colon + 1).trim() }); continue; }
      const next = lines[i + 1];
      const hasText = next !== undefined && !WEEK_LINE.test(next) && !PLAN_HEADING.test(next) && !/^important\s+note/i.test(next);
      weeks.push({ week: weekNo, title: rest.trim(), text: hasText ? next : "" });
      if (hasText) i++;
      continue;
    }
    const noteMatch = line.match(/^important\s+note\s*:?\s*(.*)$/i);
    if (noteMatch) {
      flushRun();
      const parts = noteMatch[1] ? [noteMatch[1]] : [];
      while (i + 1 < lines.length && !WEEK_LINE.test(lines[i + 1]) && !isHeadingLine(lines[i + 1])) parts.push(lines[++i]);
      note = parts.join(" ");
      continue;
    }
    const stepMatch = line.match(STEP_LINE);
    if (stepMatch) {
      flushRun();
      const text = i + 1 < lines.length && !STEP_LINE.test(lines[i + 1]) && !WEEK_LINE.test(lines[i + 1]) && !isHeadingLine(lines[i + 1]) ? lines[++i] : "";
      const last = blocks[blocks.length - 1];
      const item = { n: stepMatch[1], title: stepMatch[2], text };
      if (last && last.type === "steps") last.items.push(item); else blocks.push({ type: "steps", items: [item] });
      continue;
    }
    if (isHeadingLine(line)) {
      flushRun();
      const title = line.replace(/:$/, "");
      const items: string[] = [];
      let k = i + 1;
      while (k < lines.length && !isHeadingLine(lines[k]) && !PLAN_HEADING.test(lines[k]) && !STEP_LINE.test(lines[k]) && !WEEK_LINE.test(lines[k]) && !/^important\s+note/i.test(lines[k]) && lines[k].length <= 100 && !/\.\s+\S/.test(lines[k])) items.push(lines[k++]);
      const looksLikeList = /build|create|make|tool|software|include|get|receive|need|learn|skill|deliver/i.test(title) || items.every((item) => !/[.!]$/.test(item));
      if (items.length >= 2 && looksLikeList) { sideCards.push({ title, items }); i = k - 1; continue; }
      blocks.push({ type: "h", text: title });
      continue;
    }
    if (isShortItem(line)) { shortRun.push(line); continue; }
    flushRun();
    blocks.push({ type: "p", text: line });
  }
  flushRun();
  return { blocks, weeks, note, sideCards };
}

function SectionHead({ title, note }: { title: string; note?: string }) {
  return <header className="pro-head"><h3>{title}</h3>{note && <span>{note}</span>}</header>;
}

function CheckList({ items, columns = 1 }: { items: string[]; columns?: 1 | 2 }) {
  return (
    <ul className={`pro-list${columns === 2 ? " pro-list-2" : ""}`}>
      {items.map((item, index) => <li key={`${index}-${item}`}><span className="pro-check"><Check size={12} strokeWidth={3} /></span><span>{item}</span></li>)}
    </ul>
  );
}

function PlanList({ weeks }: { weeks: WeekItem[] }) {
  return (
    <ol className="pro-plan">
      {weeks.map((item) => <li key={item.week}><span className="pro-plan-week">Week {item.week}</span><div><strong>{item.title}</strong>{item.text && <p>{item.text}</p>}</div></li>)}
    </ol>
  );
}

function OverviewContent({ project }: { project: Project }) {
  const { blocks, weeks, note, sideCards } = parseOverview(project.description);
  const planWeeks = project.duration.match(/^(\d+)/)?.[1] ?? String(weeks.length);
  const hasMix = project.theory + project.handsOn > 0;
  const hasAside = hasMix || sideCards.length > 0 || project.highlights.length > 0 || Boolean(note);
  return (
    <div className={`pro-overview${hasAside ? "" : " pro-single"}`}>
      <div className="pro-main">
        {blocks.length > 0 && (
          <section className="pro-section">
            <SectionHead title="About this project" />
            {blocks.map((block, index) => {
              if (block.type === "h") return <h4 key={index} className="pro-sub">{block.text}</h4>;
              if (block.type === "p") return <p key={index} className={index === 0 ? "pro-lead" : "pro-text"}>{block.text}</p>;
              if (block.type === "list") return <CheckList key={index} items={block.items} />;
              return (
                <ol key={index} className="pro-steps">
                  {block.items.map((item) => <li key={item.n}><span className="pro-step-n">{item.n}</span><div><strong>{item.title}</strong>{item.text && <p>{item.text}</p>}</div></li>)}
                </ol>
              );
            })}
          </section>
        )}
        {weeks.length > 0 && (
          <section className="pro-section">
            <SectionHead title={`${planWeeks}-Week Project Plan`} />
            <PlanList weeks={weeks} />
          </section>
        )}
      </div>
      {hasAside && (
        <aside className="pro-panel">
          {hasMix && (
            <section className="pro-panel-section">
              <h4>Theory and hands-on</h4>
              <div className="pro-mix" role="img" aria-label={`${project.theory}% theory, ${project.handsOn}% hands-on`}><span style={{ width: `${project.theory}%` }} /><i style={{ width: `${project.handsOn}%` }} /></div>
              <div className="pro-mix-legend"><span><i className="dot-theory" />{project.theory}% Theory</span><span><i className="dot-hands" />{project.handsOn}% Hands-on</span></div>
            </section>
          )}
          {sideCards.map((card) => /tool|software/i.test(card.title) ? (
            <section className="pro-panel-section" key={card.title}>
              <h4>{card.title}</h4>
              <dl className="pro-tools">
                {card.items.map((item) => {
                  const [name, ...rest] = item.split(/\s+[:–—-]\s+|:\s+/);
                  return <div key={item}><dt>{name}</dt>{rest.length > 0 && <dd>{rest.join(" – ")}</dd>}</div>;
                })}
              </dl>
            </section>
          ) : (
            <section className="pro-panel-section" key={card.title}>
              <h4>{card.title}</h4>
              <CheckList items={card.items} />
            </section>
          ))}
          {project.highlights.length > 0 && (
            <section className="pro-panel-section">
              <h4>Highlights</h4>
              <CheckList items={project.highlights} />
            </section>
          )}
          {note && (
            <section className="pro-panel-section pro-note">
              <h4>Important Note</h4>
              <p>{note}</p>
            </section>
          )}
        </aside>
      )}
    </div>
  );
}

function OutcomeContent({ skills }: { skills: string[] }) {
  return (
    <div className="pro-page">
      <SectionHead title="By the end, you'll be able to…" note={`${skills.length} outcomes`} />
      <CheckList items={skills} columns={2} />
    </div>
  );
}

function EligibilityContent({ items, onSupport }: { items: string[]; onSupport: () => void }) {
  return (
    <div className="pro-page">
      <SectionHead title="Who this is for" />
      <CheckList items={items} />
      <div className="pro-help"><BookOpen size={18} /><span>Not sure if this is right for you? <button onClick={onSupport}>Talk to our team</button> and we'll help you figure it out.</span></div>
    </div>
  );
}

function CurriculumContent({ items }: { items: string[] }) {
  return (
    <div className="pro-page">
      <SectionHead title="A week-by-week journey" />
      <PlanList weeks={items.map((item, index) => ({ week: String(index + 1), title: item, text: "" }))} />
    </div>
  );
}

function Avatar({ name, photo, size = "small" }: { name: string; photo?: string; size?: "small" | "large" }) {
  return <span className={`avatar avatar-${size}`}><PhotoImg src={photo} name={name} /></span>;
}

function MentorProfilePage({ mentor, projects, verified, others, onBack, onMentor, onProject, onRequest }: { mentor: Mentor; projects: Project[]; verified: boolean; others: Mentor[]; onBack: () => void; onMentor: (mentor: Mentor) => void; onProject: (project: Project) => void; onRequest: () => void }) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") onBack(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onBack]);

  // Every value below comes straight from the mentors / projects API. Short values sit in the side column, long ones get a row.
  const headline = mentor.qualification;
  const rated = mentor.feedback.filter((entry) => entry.rating > 0);
  const average = rated.length ? rated.reduce((sum, entry) => sum + entry.rating, 0) / rated.length : 0;
  const skills = mentor.expertise;

  return (
    <section className="mpf">
      <div className="mpf-wrap">
        <button className="mpf-back" onClick={onBack}><ArrowLeft size={16} /> Back to mentors</button>

        <div className="pf-grid" style={{ "--cv": coverTone(mentor.id) } as React.CSSProperties}>
          <aside className="pf-card pf-snap">
            <div className="pf-photo"><PhotoImg src={mentor.photo} name={mentor.name} /></div>
            <div className="pf-card-body">
              <h1 className="pf-card-name">{mentor.name}{verified && <BadgeCheck size={22} aria-label="Verified mentor" />}</h1>
              {headline && <p className="pf-card-role">{headline}</p>}
              {(mentor.mode || mentor.linkedin) && (
                <div className="pf-badges">
                  {mentor.mode && <span className={`vc-mode${mentor.mode === "Offline" ? " is-offline" : ""}`}><i />{mentor.mode}</span>}
                  {mentor.linkedin && <LinkedInLink className="pf-li" href={mentor.linkedin} name={mentor.name} label="LinkedIn profile" />}
                </div>
              )}
              {rated.length > 0 && <dl className="pf-snap-facts">
                {rated.length > 0 && <div><dt>Student rating</dt><dd>{average.toFixed(1)} / 5 ({rated.length})</dd></div>}
              </dl>}
              <button className="pf-cta" onClick={onRequest}>Request mentorship</button>
              {projects.length > 0 && <button type="button" className="pf-cta-alt" onClick={() => jumpTo("pf-projects")}>Projects led by {mentor.name.split(/\s+/)[0]}</button>}
            </div>
          </aside>
          <div className="pf-main">
            <header className="pf-intro">
              <dl className="pf-stats">
                {mentor.location && <div><span className="pf-stat-icon"><MapPin size={18} /></span><dt>Based in</dt><dd>{mentor.location}</dd></div>}
                {projects.length > 0 && <button type="button" className="pf-stat-btn" onClick={() => jumpTo("pf-projects")}><span className="pf-stat-icon"><Layers3 size={18} /></span><dt>Projects led</dt><dd>{projects.length}</dd></button>}
                {skills.length > 0 && <div><span className="pf-stat-icon"><Lightbulb size={18} /></span><dt>Expertise</dt><dd>{skills.length} {skills.length === 1 ? "topic" : "topics"}</dd></div>}
              </dl>
            </header>

            {[mentor.bio, mentor.experience, skills.length > 0, mentor.helpAreas.length > 0, projects.length > 0].filter(Boolean).length >= 3 && <nav className="pf-nav" aria-label="Profile sections">
              {mentor.bio && <button type="button" onClick={() => jumpTo("pf-about")}>About</button>}
              {mentor.experience && <button type="button" onClick={() => jumpTo("pf-experience")}>Experience</button>}
              {skills.length > 0 && <button type="button" onClick={() => jumpTo("pf-expertise")}>Expertise</button>}
              {mentor.helpAreas.length > 0 && <button type="button" onClick={() => jumpTo("pf-help")}>How {mentor.name.split(/\s+/)[0]} can help</button>}
              {mentor.feedback.length > 0 && <button type="button" onClick={() => jumpTo("pf-feedback")}>Feedback</button>}
              {projects.length > 0 && <button type="button" onClick={() => jumpTo("pf-projects")}>Projects</button>}
            </nav>}

            {mentor.bio && (
              <section className="pf-section" id="pf-about">
                <h2><span className="pf-sec-icon"><BookOpen size={18} /></span>About {mentor.name.split(/\s+/)[0]}</h2>
                <p className="pf-about">{mentor.bio}</p>
              </section>
            )}

            {mentor.experience && (
              <section className="pf-section" id="pf-experience">
                <h2><span className="pf-sec-icon"><Clock size={18} /></span>Experience</h2>
                <ol className="pf-timeline">
                  <li><span className="pf-dot" /><small>Professional experience</small><p>{mentor.experience}</p></li>
                  {mentor.qualification && mentor.qualification !== headline && <li><span className="pf-dot" /><small>Education and qualification</small><p>{mentor.qualification}</p></li>}
                </ol>
              </section>
            )}

            {skills.length > 0 && (
              <section className="pf-section" id="pf-expertise">
                <h2><span className="pf-sec-icon"><Compass size={18} /></span>Ask {mentor.name.split(/\s+/)[0]} about</h2>
                <ul className="pf-topics">{skills.map((skill) => <li key={skill}><Check size={16} />{skill}</li>)}</ul>
              </section>
            )}

            {mentor.helpAreas.length > 0 && (
              <section className="pf-section" id="pf-help">
                <h2><span className="pf-sec-icon"><Users size={18} /></span>How {mentor.name.split(/\s+/)[0]} can help you</h2>
                <ul className="pf-topics">{mentor.helpAreas.map((area) => <li key={area}><Check size={16} />{area}</li>)}</ul>
              </section>
            )}

            <section className="pf-section pf-feedback" id="pf-feedback">
              <h2><span className="pf-sec-icon"><MessageSquareQuote size={18} /></span>Student feedback</h2>
              {mentor.feedback.length > 0 ? (
                <>
                  {rated.length > 0 && (
                    <div className="fb-summary">
                      <strong>{average.toFixed(1)}</strong>
                      <span className="fb-stars" aria-label={`${average.toFixed(1)} out of 5`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} className={n <= Math.round(average) ? "on" : ""} />)}</span>
                      <small>{rated.length} {rated.length === 1 ? "rating" : "ratings"}</small>
                    </div>
                  )}
                  <ul className="fb-list">
                    {mentor.feedback.map((entry) => (
                      <li key={entry.id} className="fb-item">
                        <p>{entry.text}</p>
                        <footer>
                          <span className="fb-avatar">{entry.author ? entry.author.charAt(0).toUpperCase() : "S"}</span>
                          <span><strong>{entry.author || "Student"}</strong>{(entry.project || entry.date) && <small>{[entry.project, entry.date].filter(Boolean).join(" · ")}</small>}</span>
                          {entry.rating > 0 && <span className="fb-stars sm" aria-label={`${entry.rating} out of 5`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={13} className={n <= entry.rating ? "on" : ""} />)}</span>}
                        </footer>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <div className="fb-empty">
                  <MessageSquareQuote size={22} />
                  <p><strong>No feedback yet</strong><span>What students say about {mentor.name.split(/\s+/)[0]} after joining a project will show up here.</span></p>
                </div>
              )}
            </section>

            {projects.length > 0 && (
              <section className="pf-section" id="pf-projects">
                <h2><span className="pf-sec-icon"><Layers3 size={18} /></span>Projects led by {mentor.name.split(/\s+/)[0]}</h2>
                <ul className="pf-projects">
                  {projects.map((project) => (
                    <li key={project.id}>
                      <button onClick={() => onProject(project)}>
                        <span className="pf-project-img">{project.image ? <img src={project.image} alt="" loading="lazy" /> : <Layers3 size={28} />}</span>
                        <span className="pf-project-body">
                          {project.category && <small>{project.category}</small>}
                          <strong>{project.title}</strong>
                          <span className="pf-project-meta">
                            {project.duration && <span>{project.duration}</span>}
                            <span>{compactFee(project.fee)}</span>
                            {project.seats && <span className="mpf-seats"><i />{project.seats} seats left</span>}
                          </span>
                        </span>
                        <ArrowRight size={18} className="pf-project-go" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

        </div>

        {others.length > 0 && (
          <section className="mpf-more">
            <h2>More mentors</h2>
            <ul>
              {others.slice(0, 3).map((other) => (
                <li key={other.id}>
                  <button onClick={() => onMentor(other)}>
                    <span className="mpf-mini"><PhotoImg src={other.photo} name={other.name} /></span>
                    <span className="mpf-mini-body"><strong>{other.name}</strong>{other.qualification && <span>{other.qualification}</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="mpf-sticky"><button className="mpf-cta" onClick={onRequest}>Request mentorship</button></div>
    </section>
  );
}

function ActionDialog({ mode, project, onClose }: { mode: "apply" | "support"; project: Project | null; onClose: () => void }) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="action-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="dialog-close" aria-label="Close" onClick={onClose}><X size={18} /></button>
        <span className="dialog-icon">{mode === "apply" ? <Send size={20} /> : <Users size={20} />}</span>
        <h2 id="dialog-title">{mode === "apply" ? "Apply to this project" : "Talk to our team"}</h2>
        <p>{mode === "apply" ? `You're applying to ${project?.title ?? "this project"}. Our team will help you with the next steps and answer any questions.` : "Tell us what you want to know and our learner support team will point you in the right direction."}</p>
        <div className="dialog-contact">Connect with the K12 Hunar team for the next steps <ArrowUpRight size={15} /></div>
        <button className="dialog-done" onClick={onClose}>Got it <Check size={16} /></button>
      </section>
    </div>
  );
}

export default App;
