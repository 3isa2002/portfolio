/**
 * Personal info — the one file to edit for name, links, hero lines, about text and skills.
 * From Mohamed's CVs (2026-11-09). The phone number is deliberately not on the site; it is in
 * the CV PDFs only.
 */

export type SkillGroup = {
  id: "hardware" | "ai" | "tools";
  /** Accent color of the cluster: hardware = cyan, AI = violet, tools = neutral. */
  accent: "cyan" | "violet" | "neutral";
  items: string[];
};

export const site = {
  name: "Mohamed Eissa",
  /** Used in <title> and the footer. */
  shortName: "Mohamed Eissa",
  location: "Cairo, Egypt",
  url: "https://mohamed-eissa.pages.dev",
  roles: ["AI Engineer — QLoRA, Agents & vLLM", "Embedded & IoT"],

  /** Typed-and-deleted loop in the hero. */
  heroLines: [
    "AI Engineer",
    "QLoRA & Multi-Agent RAG",
    "LLMs on real devices",
    "I build things that think.",
  ],

  about: [
    "I'm a Computer Science graduate (FUE, 2024) in Cairo building production Generative AI systems in Python—from 4-bit QLoRA fine-tuning and stateful LangGraph RAG to vLLM GPU serving and embedded devices.",
    "Sanad QLoRA fine-tuned Qwen2.5-7B on Egyptian Arabic support (28.89% -> 93.33% held-out strict pass, live on Hugging Face); Sanad v3 runs LangGraph, Qdrant, vLLM (142.2 tok/s on L4) and Kubernetes.",
    "Wanas, my ESP32-S3 companion robot, holds spoken Egyptian Arabic conversations over WebSockets, and I ship production full-stack client platforms end to end.",
  ],

  email: "essamohmed8@gmail.com",
  links: {
    github: "https://github.com/3isa2002",
    linkedin: "https://www.linkedin.com/in/mohamed-eissa-952b77214",
    /** Full wa.me link. Left empty on purpose: no phone number on the site. */
    whatsapp: "",
  },

  /** PDFs live in public/cv/. Short share links /cv/ai and /cv/embedded redirect here. */
  cv: {
    ai: "/cv/mohamed-eissa-ai.pdf",
    embedded: "/cv/mohamed-eissa-embedded.pdf",
  },

  /** From the CVs (SPEC §5.4). Names must match project `stack` values to link up in the graph. */
  skills: [
    {
      id: "hardware",
      accent: "cyan",
      items: [
        "C/C++",
        "ESP32-S3",
        "Arduino",
        "Sensors",
        "SPI",
        "I2S",
        "Wi-Fi",
        "MQTT",
        "Networking",
      ],
    },
    {
      id: "ai",
      accent: "violet",
      items: [
        "Python",
        "PyTorch",
        "QLoRA",
        "Hugging Face",
        "LangGraph",
        "Qdrant",
        "vLLM",
        "RAG",
        "Ollama",
        "FastAPI",
        "RAGAS",
        "Langfuse",
        "Gemini API",
        "OpenAI API",
        "OpenCV",
        "Tesseract OCR",
        "n8n",
      ],
    },
    {
      id: "tools",
      accent: "neutral",
      items: [
        "Java",
        "Kotlin",
        "TypeScript",
        "React",
        "Next.js",
        "Flutter",
        "PHP",
        "Shopify",
        "Supabase",
        "PostgreSQL",
        "MySQL",
        "Docker",
        "Kubernetes",
        "pytest",
        "Git",
        "Linux",
      ],
    },
  ] satisfies SkillGroup[],
} as const;

export type Site = typeof site;
