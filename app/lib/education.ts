import type { Education } from "~/lib/db/profile.server"

// Choices for adding a school: what kind of education it was, the degree it
// gave, and common fields of study. They only help fill in the form: a school
// stores the degree as the text printed on the resume ("B.S. in Computer
// Science"), so anything can still be typed by hand.

export type EducationKind = "university" | "community" | "graduate" | "high-school" | "bootcamp" | "trade" | "online"

/** A degree to pick. `printed` is how the resume writes it; `field` says whether a field of study follows. */
export type DegreeOption = { value: string; label: string; printed: string; field: "required" | "optional" | "none" }

const degree = (printed: string, label: string, field: DegreeOption["field"] = "required"): DegreeOption => ({
  value: printed,
  label,
  printed,
  field,
})

export const EDUCATION_KINDS: {
  value: EducationKind
  label: string
  schoolPlaceholder: string
  degrees: DegreeOption[]
}[] = [
  {
    value: "university",
    label: "College or university",
    schoolPlaceholder: "University of Texas at Austin",
    degrees: [
      degree("B.S.", "Bachelor of Science (B.S.)"),
      degree("B.A.", "Bachelor of Arts (B.A.)"),
      degree("B.F.A.", "Bachelor of Fine Arts (B.F.A.)"),
      degree("B.B.A.", "Bachelor of Business Administration (B.B.A.)", "optional"),
      degree("B.Eng.", "Bachelor of Engineering (B.Eng.)"),
      degree("B.Arch.", "Bachelor of Architecture (B.Arch.)", "none"),
      degree("B.S.N.", "Bachelor of Science in Nursing (B.S.N.)", "none"),
    ],
  },
  {
    value: "community",
    label: "Community college",
    schoolPlaceholder: "Austin Community College",
    degrees: [
      degree("A.A.", "Associate of Arts (A.A.)"),
      degree("A.S.", "Associate of Science (A.S.)"),
      degree("A.A.S.", "Associate of Applied Science (A.A.S.)"),
      degree("Certificate", "Certificate"),
    ],
  },
  {
    value: "graduate",
    label: "Graduate school",
    schoolPlaceholder: "Stanford University",
    degrees: [
      degree("M.S.", "Master of Science (M.S.)"),
      degree("M.A.", "Master of Arts (M.A.)"),
      degree("MBA", "Master of Business Administration (MBA)", "optional"),
      degree("M.Eng.", "Master of Engineering (M.Eng.)"),
      degree("M.F.A.", "Master of Fine Arts (M.F.A.)"),
      degree("M.P.H.", "Master of Public Health (M.P.H.)", "none"),
      degree("M.Ed.", "Master of Education (M.Ed.)", "optional"),
      degree("Ph.D.", "Doctor of Philosophy (Ph.D.)"),
      degree("J.D.", "Juris Doctor (J.D.)", "none"),
      degree("M.D.", "Doctor of Medicine (M.D.)", "none"),
      degree("Ed.D.", "Doctor of Education (Ed.D.)", "optional"),
    ],
  },
  {
    value: "high-school",
    label: "High school",
    schoolPlaceholder: "Lincoln High School",
    degrees: [degree("High School Diploma", "High school diploma", "none"), degree("GED", "GED", "none")],
  },
  {
    value: "bootcamp",
    label: "Bootcamp",
    schoolPlaceholder: "General Assembly",
    degrees: [degree("Certificate", "Certificate"), degree("Program", "Program (no certificate)")],
  },
  {
    value: "trade",
    label: "Trade or vocational school",
    schoolPlaceholder: "Lincoln Tech",
    degrees: [
      degree("Certificate", "Certificate"),
      degree("Diploma", "Diploma"),
      degree("Apprenticeship", "Apprenticeship"),
      degree("License", "License"),
    ],
  },
  {
    value: "online",
    label: "Online program or certificate",
    schoolPlaceholder: "Coursera",
    degrees: [degree("Professional Certificate", "Professional certificate"), degree("Certificate", "Certificate")],
  },
]

/** The "Other" degree: typed in full by hand. */
export const OTHER_DEGREE = "other"

/** Common fields of study, suggested as the field is typed. */
export const FIELDS_OF_STUDY = [
  "Accounting",
  "Architecture",
  "Biology",
  "Business Administration",
  "Chemistry",
  "Civil Engineering",
  "Communications",
  "Computer Engineering",
  "Computer Science",
  "Cybersecurity",
  "Data Science",
  "Economics",
  "Education",
  "Electrical Engineering",
  "English",
  "Finance",
  "Full-Stack Web Development",
  "Graphic Design",
  "History",
  "Human Resources",
  "Information Systems",
  "Information Technology",
  "Journalism",
  "Marketing",
  "Mathematics",
  "Mechanical Engineering",
  "Nursing",
  "Philosophy",
  "Physics",
  "Political Science",
  "Psychology",
  "Public Health",
  "Sociology",
  "Software Engineering",
  "Statistics",
  "UX Design",
]

/**
 * The degree as the resume prints it: "B.S. in Computer Science",
 * "Certificate in UX Design", "Full-Stack Web Development Program", "MBA".
 */
export function printDegree(option: DegreeOption, field: string): string {
  const f = field.trim()
  if (!f || option.field === "none") return option.printed
  if (option.printed === "Program") return `${f} Program`
  return `${option.printed} in ${f}`
}

/**
 * The extra lines a school prints under its name on the resume:
 * "Minor in Mathematics · GPA 3.8/4.0 · Magna cum laude", then
 * "Relevant coursework: Algorithms, Databases". Empty when it has none.
 */
export function educationDetails(ed: Education): string[] {
  const first = [ed.minor && `Minor in ${ed.minor}`, ed.gpa && `GPA ${ed.gpa}`, ed.honors].filter(Boolean).join(" · ")
  const coursework = ed.coursework?.length ? `Relevant coursework: ${ed.coursework.join(", ")}` : ""
  return [first, coursework].filter(Boolean)
}
