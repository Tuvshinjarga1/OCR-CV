import Groq from "groq-sdk";
import type { Candidate } from "./types";

const SYSTEM_PROMPT = `You extract structured information from CV/resume text. Return ONLY valid minified JSON, no markdown, no commentary.`;

const USER_TEMPLATE = (text: string) => `Extract structured JSON from this CV text. Return only valid JSON matching the schema. If a field is missing, use null. Calculate total_experience_years from work history dates.

Schema:
{
  "personal": {"full_name": string|null, "phone": string|null, "email": string|null, "address": string|null, "linkedin": string|null, "github": string|null},
  "education": [{"degree": string|null, "university": string|null, "graduation_year": number|null, "gpa": string|null, "field_of_study": string|null}],
  "experience": [{"company": string|null, "position": string|null, "start_date": "YYYY-MM"|null, "end_date": "YYYY-MM"|"present"|null, "duration_years": number|null, "responsibilities": string[]}],
  "skills": {"technical": string[], "soft": string[], "languages": string[]},
  "total_experience_years": number|null,
  "certifications": [{"name": string|null, "issuer": string|null, "date": string|null}],
  "summary": string|null
}

CV TEXT:
"""
${text.slice(0, 12000)}
"""`;

export type ExtractedFields = Pick<
  Candidate,
  "personal" | "education" | "experience" | "skills" | "total_experience_years" | "certifications" | "summary"
>;

const EMPTY: ExtractedFields = {
  personal: { full_name: null, phone: null, email: null, address: null, linkedin: null, github: null },
  education: [],
  experience: [],
  skills: { technical: [], soft: [], languages: [] },
  total_experience_years: null,
  certifications: [],
  summary: null,
};

function safeJson(s: string): unknown {
  // Strip code fences if present
  const cleaned = s
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  // Find first { and last } to be tolerant
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const slice = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;
  return JSON.parse(slice);
}

export async function extractFromCV(text: string): Promise<ExtractedFields> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return fallbackExtract(text);
  }
  try {
    const groq = new Groq({ apiKey });
    const completion = await groq.chat.completions.create({
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: USER_TEMPLATE(text) },
      ],
    });
    const content = completion.choices[0]?.message?.content || "{}";
    const parsed = safeJson(content) as Partial<ExtractedFields>;
    return normalize(parsed);
  } catch (err) {
    console.error("Groq extraction failed:", err);
    return fallbackExtract(text);
  }
}

function normalize(raw: Partial<ExtractedFields>): ExtractedFields {
  return {
    personal: { ...EMPTY.personal, ...(raw.personal || {}) },
    education: Array.isArray(raw.education) ? raw.education : [],
    experience: Array.isArray(raw.experience) ? raw.experience : [],
    skills: {
      technical: raw.skills?.technical ?? [],
      soft: raw.skills?.soft ?? [],
      languages: raw.skills?.languages ?? [],
    },
    total_experience_years:
      typeof raw.total_experience_years === "number" ? raw.total_experience_years : null,
    certifications: Array.isArray(raw.certifications) ? raw.certifications : [],
    summary: raw.summary ?? null,
  };
}

// Minimal regex fallback so the app still works without a Groq key.
function fallbackExtract(text: string): ExtractedFields {
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? null;
  const phone = text.match(/(\+?\d[\d\s().-]{7,}\d)/)?.[0]?.trim() ?? null;
  const linkedin = text.match(/https?:\/\/(?:www\.)?linkedin\.com\/[^\s)]+/i)?.[0] ?? null;
  const github = text.match(/https?:\/\/(?:www\.)?github\.com\/[^\s)]+/i)?.[0] ?? null;
  const firstLine = text.trim().split(/\n/).map((l) => l.trim()).find((l) => l.length > 1) || null;
  return {
    ...EMPTY,
    personal: {
      full_name: firstLine,
      phone,
      email,
      address: null,
      linkedin,
      github,
    },
    summary: text.slice(0, 240),
  };
}
