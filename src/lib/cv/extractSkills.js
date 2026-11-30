const SKILL_GROUPS = [
  ["JavaScript", ["javascript", "js"]],
  ["TypeScript", ["typescript", "ts"]],
  ["Python", ["python"]],
  ["Java", ["java"]],
  ["C", ["c programming"]],
  ["C++", ["c++", "cpp"]],
  ["C#", ["c#", "c sharp"]],
  ["Go", ["golang", "go language"]],
  ["Rust", ["rust"]],
  ["PHP", ["php"]],
  ["Ruby", ["ruby"]],
  ["HTML", ["html", "html5"]],
  ["CSS", ["css", "css3"]],
  ["React", ["react", "react.js", "reactjs"]],
  ["Next.js", ["next.js", "nextjs"]],
  ["Node.js", ["node.js", "nodejs", "node js"]],
  ["Express.js", ["express.js", "expressjs", "express js"]],
  ["Angular", ["angular"]],
  ["Vue.js", ["vue.js", "vuejs"]],
  ["Tailwind CSS", ["tailwind css", "tailwind"]],
  ["Bootstrap", ["bootstrap"]],
  ["REST APIs", ["rest api", "rest apis", "restful api", "restful apis"]],
  ["GraphQL", ["graphql"]],
  ["MongoDB", ["mongodb", "mongo db"]],
  ["MySQL", ["mysql"]],
  ["PostgreSQL", ["postgresql", "postgres"]],
  ["Redis", ["redis"]],
  ["Firebase", ["firebase"]],
  ["SQL", ["sql"]],
  ["Docker", ["docker"]],
  ["Kubernetes", ["kubernetes", "k8s"]],
  ["Jenkins", ["jenkins"]],
  ["Git", ["git"]],
  ["GitHub", ["github"]],
  ["GitLab", ["gitlab"]],
  ["Linux", ["linux"]],
  ["AWS", ["aws", "amazon web services"]],
  ["Microsoft Azure", ["microsoft azure", "azure"]],
  ["Google Cloud", ["google cloud", "gcp"]],
  ["CI/CD", ["ci/cd", "continuous integration", "continuous delivery"]],
  ["Terraform", ["terraform"]],
  ["Ansible", ["ansible"]],
  ["Nginx", ["nginx"]],
  ["Machine Learning", ["machine learning", "ml"]],
  ["Deep Learning", ["deep learning"]],
  ["Artificial Intelligence", ["artificial intelligence", " ai "]],
  ["Data Analysis", ["data analysis", "data analytics"]],
  ["Pandas", ["pandas"]],
  ["NumPy", ["numpy"]],
  ["TensorFlow", ["tensorflow"]],
  ["PyTorch", ["pytorch"]],
  ["Scikit-learn", ["scikit-learn", "sklearn"]],
  ["OpenCV", ["opencv"]],
  ["Communication", ["communication skills", "good communication", "communication"]],
  ["Leadership", ["leadership skills", "leadership"]],
  ["Teamwork", ["teamwork", "team work", "collaboration"]],
  ["Problem Solving", ["problem solving", "problem-solving"]],
  ["Critical Thinking", ["critical thinking"]],
  ["Time Management", ["time management"]],
  ["Adaptability", ["adaptability", "adaptable"]],
  ["Project Management", ["project management"]],
  ["Agile", ["agile"]],
  ["Scrum", ["scrum"]],
  ["Public Speaking", ["public speaking", "presentation skills"]],
  ["Research", ["research skills", "research"]],
  ["Creativity", ["creativity", "creative thinking"]],
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsTerm(text, term) {
  const normalizedTerm = term.trim().toLowerCase();
  if (!normalizedTerm) return false;

  const pattern = escapeRegExp(normalizedTerm)
    .replace(/\s+/g, "\\s+")
    .replace(/\\ /g, "\\s+");

  return new RegExp(`(^|[^a-z0-9])${pattern}($|[^a-z0-9])`, "i").test(text);
}

export function extractSkillsFromText(rawText) {
  const text = String(rawText || "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .toLowerCase();

  if (!text.trim()) return [];

  const skills = [];

  for (const [canonical, terms] of SKILL_GROUPS) {
    if (terms.some((term) => containsTerm(text, term))) {
      skills.push(canonical);
    }
  }

  return [...new Set(skills)].slice(0, 50);
}

export async function extractCVContent(buffer, extension) {
  let text = "";

  if (extension === "pdf") {
    const pdfModule = await import("pdf-parse");
    const pdfParse = pdfModule.default || pdfModule;
    const result = await pdfParse(buffer);
    text = result.text || "";
  } else if (extension === "docx") {
    const mammothModule = await import("mammoth");
    const mammoth = mammothModule.default || mammothModule;
    const result = await mammoth.extractRawText({ buffer });
    text = result.value || "";
  } else if (extension === "doc") {
    const extractorModule = await import("word-extractor");
    const WordExtractor = extractorModule.default || extractorModule;
    const extractor = new WordExtractor();
    const document = await extractor.extract(buffer);
    text = document.getBody() || "";
  } else {
    throw new Error("Unsupported CV format.");
  }

  return {
    text,
    skills: extractSkillsFromText(text),
  };
}
